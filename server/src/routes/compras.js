import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// GET /api/compras — listar órdenes de compra
router.get('/', (req, res) => {
    try {
        const db = getDb();
        const { estado, proveedor_id } = req.query;
        let sql = `
      SELECT oc.*, p.nombre as proveedor_nombre
      FROM ordenes_compra oc
      JOIN proveedores p ON oc.proveedor_id = p.id WHERE 1=1
    `;
        const params = [];
        if (estado) { sql += ' AND oc.estado = ?'; params.push(estado); }
        if (proveedor_id) { sql += ' AND oc.proveedor_id = ?'; params.push(proveedor_id); }
        sql += ' ORDER BY oc.created_at DESC';
        res.json(db.prepare(sql).all(...params));
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// GET /api/compras/:id — detalle con líneas
router.get('/:id', (req, res) => {
    try {
        const db = getDb();
        const orden = db.prepare(`
      SELECT oc.*, p.nombre as proveedor_nombre
      FROM ordenes_compra oc JOIN proveedores p ON oc.proveedor_id = p.id
      WHERE oc.id = ?
    `).get(req.params.id);
        if (!orden) return res.status(404).json({ error: 'Orden no encontrada' });

        const lineas = db.prepare(`
      SELECT ocl.*, pr.clave as producto_clave, pr.descripcion as producto_nombre
      FROM orden_compra_lineas ocl
      JOIN productos pr ON ocl.producto_id = pr.id
      WHERE ocl.orden_id = ? AND ocl.estado = 'activo' ORDER BY ocl.id
    `).all(req.params.id);

        res.json({ ...orden, lineas });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// POST /api/compras — crear orden con líneas
router.post('/', (req, res) => {
    try {
        const db = getDb();
        const { proveedor_id, fecha_entrega, notas, lineas } = req.body;
        if (!proveedor_id) return res.status(400).json({ error: 'proveedor_id requerido' });

        const trx = db.transaction(() => {
            const folio = 'OC-' + Date.now().toString(36).toUpperCase();
            const result = db.prepare(`
        INSERT INTO ordenes_compra (folio, proveedor_id, fecha_entrega, notas)
        VALUES (?, ?, ?, ?)
      `).run(folio, proveedor_id, fecha_entrega || null, notas || null);

            const ordenId = result.lastInsertRowid;
            let subtotal = 0;

            if (lineas && lineas.length) {
                const stmt = db.prepare(`
          INSERT INTO orden_compra_lineas (orden_id, producto_id, cantidad, precio_unitario, importe)
          VALUES (?, ?, ?, ?, ?)
        `);
                for (const l of lineas) {
                    const importe = (l.cantidad || 1) * l.precio_unitario;
                    stmt.run(ordenId, l.producto_id, l.cantidad || 1, l.precio_unitario, importe);
                    subtotal += importe;
                }
            }

            const iva = Math.round(subtotal * 0.16 * 100) / 100;
            db.prepare('UPDATE ordenes_compra SET subtotal = ?, iva = ?, total = ? WHERE id = ?')
                .run(subtotal, iva, subtotal + iva, ordenId);

            return { id: ordenId, folio };
        });

        const r = trx();
        res.json({ ok: true, ...r });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /api/compras/:id/recibir — recibir orden + entrada a inventario
router.put('/:id/recibir', (req, res) => {
    try {
        const db = getDb();
        const { almacen_id } = req.body;
        const almacen = almacen_id || 1; // default almacén 1

        const trx = db.transaction(() => {
            const orden = db.prepare('SELECT * FROM ordenes_compra WHERE id = ?').get(req.params.id);
            if (!orden) throw new Error('Orden no encontrada');
            if (orden.estado !== 'pendiente' && orden.estado !== 'aprobada') {
                throw new Error('Solo se pueden recibir órdenes pendientes o aprobadas');
            }

            const lineas = db.prepare(
                "SELECT * FROM orden_compra_lineas WHERE orden_id = ? AND estado = 'activo'"
            ).all(req.params.id);

            // Registrar entrada de inventario por cada línea
            const movStmt = db.prepare(`
        INSERT INTO movimientos_inventario (producto_id, almacen_id, tipo, cantidad, costo_unitario, referencia)
        VALUES (?, ?, 'entrada_compra', ?, ?, ?)
      `);
            const exCheck = db.prepare('SELECT id, cantidad FROM existencias WHERE producto_id = ? AND almacen_id = ?');
            const exUpdate = db.prepare('UPDATE existencias SET cantidad = cantidad + ? WHERE id = ?');
            const exInsert = db.prepare('INSERT INTO existencias (producto_id, almacen_id, cantidad) VALUES (?, ?, ?)');
            const lineUpdate = db.prepare('UPDATE orden_compra_lineas SET cantidad_recibida = ? WHERE id = ?');

            for (const l of lineas) {
                movStmt.run(l.producto_id, almacen, l.cantidad, l.precio_unitario, `OC-${orden.folio}`);
                const ex = exCheck.get(l.producto_id, almacen);
                if (ex) { exUpdate.run(l.cantidad, ex.id); }
                else { exInsert.run(l.producto_id, almacen, l.cantidad); }
                lineUpdate.run(l.cantidad, l.id);
            }

            db.prepare("UPDATE ordenes_compra SET estado = 'recibida' WHERE id = ?").run(req.params.id);

            // Crear CxP automáticamente
            db.prepare('INSERT INTO cuentas_pagar (proveedor_id, num_documento, importe, saldo) VALUES (?, ?, ?, ?)')
                .run(orden.proveedor_id, orden.folio, orden.total, orden.total);
        });

        trx();
        res.json({ ok: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUT /api/compras/:id/cancelar
router.put('/:id/cancelar', (req, res) => {
    try {
        const db = getDb();
        db.prepare("UPDATE ordenes_compra SET estado = 'cancelada' WHERE id = ?").run(req.params.id);
        res.json({ ok: true });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

export default router;
