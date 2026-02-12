import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

router.get('/', (req, res) => {
    const db = getDb();
    const { tipo, entidad, desde, hasta, limit } = req.query;
    let sql = 'SELECT * FROM auditoria WHERE 1=1';
    const params = [];
    if (tipo) { sql += ' AND tipo = ?'; params.push(tipo); }
    if (entidad) { sql += ' AND entidad = ?'; params.push(entidad); }
    if (desde) { sql += ' AND fecha >= ?'; params.push(desde); }
    if (hasta) { sql += ' AND fecha <= ?'; params.push(hasta); }
    sql += ' ORDER BY fecha DESC';
    sql += ` LIMIT ${parseInt(limit) || 100}`;
    res.json(db.prepare(sql).all(...params));
});

router.post('/', (req, res) => {
    const db = getDb();
    const { tipo, entidad, entidad_id, descripcion, usuario } = req.body;
    const result = db.prepare('INSERT INTO auditoria (tipo, entidad, entidad_id, descripcion, usuario) VALUES (?,?,?,?,?)')
        .run(tipo, entidad || null, entidad_id || null, descripcion || null, usuario || null);
    res.json({ ok: true, id: result.lastInsertRowid });
});

export default router;
