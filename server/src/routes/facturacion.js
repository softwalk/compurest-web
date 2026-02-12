import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// GET /api/facturacion
router.get('/', (req, res) => {
    const db = getDb();
    const { estado, cliente_id, desde, hasta } = req.query;
    let sql = `SELECT f.*, c.nombre as cliente_nombre FROM facturas f LEFT JOIN clientes c ON f.cliente_id = c.id WHERE 1=1`;
    const params = [];
    if (estado) { sql += ' AND f.estado = ?'; params.push(estado); }
    if (cliente_id) { sql += ' AND f.cliente_id = ?'; params.push(cliente_id); }
    if (desde) { sql += ' AND f.fecha >= ?'; params.push(desde); }
    if (hasta) { sql += ' AND f.fecha <= ?'; params.push(hasta); }
    sql += ' ORDER BY f.created_at DESC';
    res.json(db.prepare(sql).all(...params));
});

// POST /api/facturacion
router.post('/', (req, res) => {
    const db = getDb();
    const { cliente_id, subtotal, iva, total, personas, cuenta_id } = req.body;
    const folio = 'FAC-' + Date.now().toString(36).toUpperCase();
    const result = db.prepare(`
    INSERT INTO facturas (folio, cliente_id, subtotal, iva, total, personas, cuenta_id)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(folio, cliente_id || null, subtotal || 0, iva || 0, total || 0, personas || null, cuenta_id || null);
    res.json({ ok: true, id: result.lastInsertRowid, folio });
});

// PUT /api/facturacion/:id/cancelar
router.put('/:id/cancelar', (req, res) => {
    const db = getDb();
    db.prepare("UPDATE facturas SET estado = 'cancelada' WHERE id = ?").run(req.params.id);
    res.json({ ok: true });
});

export default router;
