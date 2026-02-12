import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// GET /api/qr/:token — validate QR → mesa info
router.get('/:token', (req, res) => {
    const db = getDb();
    const qr = db.prepare(`
    SELECT qm.*, m.numero, m.zona_id, m.estado as mesa_estado, m.capacidad, z.nombre as zona_nombre
    FROM qr_mesas qm 
    JOIN mesas m ON qm.mesa_id = m.id
    LEFT JOIN zonas z ON m.zona_id = z.id
    WHERE qm.token = ? AND qm.activo = 1
  `).get(req.params.token);
    if (!qr) return res.status(404).json({ error: 'QR no válido' });
    res.json(qr);
});

// GET /api/qr/:token/menu — menu digital with modifiers
router.get('/:token/menu', (req, res) => {
    const db = getDb();
    const qr = db.prepare('SELECT * FROM qr_mesas WHERE token = ? AND activo = 1').get(req.params.token);
    if (!qr) return res.status(404).json({ error: 'QR no válido' });

    const { grupo_id } = req.query;
    const grupos = db.prepare('SELECT * FROM grupos ORDER BY nombre').all();

    let sql = "SELECT p.*, g.nombre as grupo_nombre FROM productos p LEFT JOIN grupos g ON p.grupo_id = g.id WHERE p.activo = 1 AND p.tipo = 'terminado'";
    const params = [];
    if (grupo_id) { sql += ' AND p.grupo_id = ?'; params.push(grupo_id); }
    sql += ' ORDER BY g.nombre, p.descripcion';
    const productos = db.prepare(sql).all(...params);

    // Attach modifiers to each product
    const productosConMods = productos.map(p => {
        const mods = db.prepare('SELECT * FROM modificadores_producto WHERE producto_id = ? AND activo = 1').all(p.id);
        return { ...p, modificadores: mods };
    });

    res.json({ mesa: qr, grupos, productos: productosConMods });
});

// POST /api/qr/:token/orden — crear orden desde QR
router.post('/:token/orden', (req, res) => {
    const db = getDb();
    const qr = db.prepare('SELECT * FROM qr_mesas WHERE token = ? AND activo = 1').get(req.params.token);
    if (!qr) return res.status(404).json({ error: 'QR no válido' });

    const { items, cliente_nombre, notas } = req.body;
    if (!items?.length) return res.status(400).json({ error: 'items requeridos' });

    const trx = db.transaction(() => {
        let subtotal = 0;
        const itemsCalc = items.map(it => {
            const prod = db.prepare('SELECT * FROM productos WHERE id = ?').get(it.producto_id);
            if (!prod) throw new Error('Producto no encontrado');
            let precio = prod.precio_venta;
            // Add modifier costs
            let modCost = 0;
            if (it.modificadores?.length) {
                for (const modId of it.modificadores) {
                    const mod = db.prepare('SELECT costo_extra FROM modificadores_producto WHERE id = ?').get(modId);
                    if (mod) modCost += mod.costo_extra;
                }
            }
            precio += modCost;
            const importe = precio * (it.cantidad || 1);
            subtotal += importe;
            return { ...it, precio_unitario: precio, importe };
        });

        const iva = subtotal * 0.16;
        const total = subtotal + iva;

        const result = db.prepare(`
      INSERT INTO ordenes_digitales (tipo, mesa_id, cliente_nombre, subtotal, iva, total, notas, tiempo_estimado)
      VALUES ('qr_mesa', ?, ?, ?, ?, ?, ?, 15)
    `).run(qr.mesa_id, cliente_nombre || null, subtotal, iva, total, notas || null);

        const ordenId = result.lastInsertRowid;

        for (const it of itemsCalc) {
            const modNames = [];
            if (it.modificadores?.length) {
                for (const modId of it.modificadores) {
                    const mod = db.prepare('SELECT nombre FROM modificadores_producto WHERE id = ?').get(modId);
                    if (mod) modNames.push(mod.nombre);
                }
            }
            db.prepare(`
        INSERT INTO ordenes_digitales_items (orden_id, producto_id, cantidad, precio_unitario, importe, modificadores_json, notas)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `).run(ordenId, it.producto_id, it.cantidad || 1, it.precio_unitario, it.importe, JSON.stringify(modNames), it.notas || null);
        }

        // KDS entry
        const mesa = db.prepare('SELECT numero FROM mesas WHERE id = ?').get(qr.mesa_id);
        db.prepare(`
      INSERT INTO cocina_queue (tipo_origen, orden_digital_id, mesa_numero, items_json, tiempo_estimado)
      VALUES ('digital', ?, ?, ?, 15)
    `).run(ordenId, mesa?.numero, JSON.stringify(itemsCalc.map(i => ({
            producto_id: i.producto_id, cantidad: i.cantidad, modificadores: i.modificadores || [], notas: i.notas
        }))));

        db.prepare(`INSERT INTO notificaciones (destinatario_tipo, titulo, mensaje, tipo) VALUES ('cocina', ?, ?, 'alerta')`)
            .run(`📱 Orden QR — Mesa ${mesa?.numero}`, `${itemsCalc.length} items`);
        db.prepare(`INSERT INTO notificaciones (destinatario_tipo, titulo, mensaje, tipo) VALUES ('mesero', ?, ?, 'info')`)
            .run(`📱 Nuevo pedido QR — Mesa ${mesa?.numero}`, `Cliente pidió ${itemsCalc.length} items desde la app`);

        return { id: ordenId, total, items_count: itemsCalc.length };
    });

    const result = trx();
    res.json({ ok: true, ...result });
});

// GET /api/qr/:token/cuenta — ver consumos actuales de la mesa
router.get('/:token/cuenta', (req, res) => {
    const db = getDb();
    const qr = db.prepare('SELECT * FROM qr_mesas WHERE token = ? AND activo = 1').get(req.params.token);
    if (!qr) return res.status(404).json({ error: 'QR no válido' });

    // Get open cuenta for this mesa
    const cuenta = db.prepare(`
    SELECT c.*, m.numero as mesa_numero FROM cuentas c JOIN mesas m ON c.mesa_id = m.id
    WHERE c.mesa_id = ? AND c.estado = 'abierta' ORDER BY c.abierta_en DESC LIMIT 1
  `).get(qr.mesa_id);

    if (!cuenta) {
        // Check digital orders
        const ordenes = db.prepare(`
      SELECT * FROM ordenes_digitales WHERE mesa_id = ? AND estado NOT IN ('entregada','cancelada') ORDER BY created_at DESC
    `).all(qr.mesa_id);
        return res.json({ cuenta: null, ordenes });
    }

    const consumos = db.prepare(`
    SELECT co.*, p.descripcion as producto_nombre, p.clave as producto_clave
    FROM consumos co JOIN productos p ON co.producto_id = p.id WHERE co.cuenta_id = ? ORDER BY co.created_at
  `).all(cuenta.id);

    res.json({ cuenta: { ...cuenta, consumos }, ordenes: [] });
});

export default router;
