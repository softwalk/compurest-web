import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// GET /api/pedidos
router.get('/', (req, res) => {
    const db = getDb();
    const { estado, cliente_id } = req.query;
    let sql = `
    SELECT p.*, c.nombre as cliente_nombre, pe.nombre as vendedor_nombre
    FROM pedidos p
    LEFT JOIN clientes c ON p.cliente_id = c.id
    LEFT JOIN personal pe ON p.vendedor_id = pe.id WHERE 1=1
  `;
    const params = [];
    if (estado) { sql += ' AND p.estado = ?'; params.push(estado); }
    if (cliente_id) { sql += ' AND p.cliente_id = ?'; params.push(cliente_id); }
    sql += ' ORDER BY p.created_at DESC';
    res.json(db.prepare(sql).all(...params));
});

// GET /api/pedidos/:id
router.get('/:id', (req, res) => {
    const db = getDb();
    const pedido = db.prepare(`
    SELECT p.*, c.nombre as cliente_nombre, pe.nombre as vendedor_nombre
    FROM pedidos p LEFT JOIN clientes c ON p.cliente_id = c.id
    LEFT JOIN personal pe ON p.vendedor_id = pe.id WHERE p.id = ?
  `).get(req.params.id);
    if (!pedido) return res.status(404).json({ error: 'Pedido no encontrado' });

    const lineas = db.prepare(`
    SELECT pl.*, pr.descripcion as producto_nombre, pr.clave as producto_clave
    FROM pedido_lineas pl JOIN productos pr ON pl.producto_id = pr.id
    WHERE pl.pedido_id = ? AND pl.estado = 'activo' ORDER BY pl.id
  `).all(req.params.id);

    res.json({ ...pedido, lineas });
});

// POST /api/pedidos
router.post('/', (req, res) => {
    const db = getDb();
    const { cliente_id, vendedor_id, fecha_entrega, lineas } = req.body;

    const trx = db.transaction(() => {
        const folio = 'PED-' + Date.now().toString(36).toUpperCase();
        const result = db.prepare(`
      INSERT INTO pedidos (folio, cliente_id, vendedor_id, fecha_entrega)
      VALUES (?, ?, ?, ?)
    `).run(folio, cliente_id || null, vendedor_id || null, fecha_entrega || null);

        const pedidoId = result.lastInsertRowid;
        let subtotal = 0;

        if (lineas && lineas.length) {
            const stmt = db.prepare(`
        INSERT INTO pedido_lineas (pedido_id, producto_id, cantidad, precio_unitario, importe)
        VALUES (?, ?, ?, ?, ?)
      `);
            for (const l of lineas) {
                const importe = (l.cantidad || 1) * l.precio_unitario;
                stmt.run(pedidoId, l.producto_id, l.cantidad || 1, l.precio_unitario, importe);
                subtotal += importe;
            }
        }

        const iva = Math.round(subtotal * 0.16 * 100) / 100;
        db.prepare('UPDATE pedidos SET subtotal = ?, iva = ?, total = ? WHERE id = ?')
            .run(subtotal, iva, subtotal + iva, pedidoId);

        return { id: pedidoId, folio };
    });

    const r = trx();
    res.json({ ok: true, ...r });
});

// PUT /api/pedidos/:id/liquidar
router.put('/:id/liquidar', (req, res) => {
    const db = getDb();
    db.prepare("UPDATE pedidos SET estado = 'liquidado' WHERE id = ?").run(req.params.id);
    res.json({ ok: true });
});

// PUT /api/pedidos/:id/cancelar
router.put('/:id/cancelar', (req, res) => {
    const db = getDb();
    db.prepare("UPDATE pedidos SET estado = 'cancelado' WHERE id = ?").run(req.params.id);
    res.json({ ok: true });
});

export default router;
