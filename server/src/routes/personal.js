import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// GET /api/personal
router.get('/', (req, res) => {
    const db = getDb();
    const { puesto, activo } = req.query;
    let sql = 'SELECT id, codigo, nombre, puesto, nivel_acceso, activo, created_at FROM personal WHERE 1=1';
    const params = [];
    if (puesto) { sql += ' AND puesto = ?'; params.push(puesto); }
    if (activo !== undefined) { sql += ' AND activo = ?'; params.push(activo); }
    else sql += ' AND activo = 1';
    sql += ' ORDER BY nombre';
    res.json(db.prepare(sql).all(...params));
});

router.post('/', (req, res) => {
    const db = getDb();
    const { codigo, nombre, puesto, nivel_acceso } = req.body;
    const result = db.prepare('INSERT INTO personal (codigo, nombre, puesto, nivel_acceso) VALUES (?,?,?,?)')
        .run(codigo, nombre, puesto || 'mesero', nivel_acceso || 1);
    res.json({ ok: true, id: result.lastInsertRowid });
});

router.put('/:id', (req, res) => {
    const db = getDb();
    const { nombre, puesto, nivel_acceso, activo } = req.body;
    const sets = []; const vals = [];
    if (nombre !== undefined) { sets.push('nombre = ?'); vals.push(nombre); }
    if (puesto !== undefined) { sets.push('puesto = ?'); vals.push(puesto); }
    if (nivel_acceso !== undefined) { sets.push('nivel_acceso = ?'); vals.push(nivel_acceso); }
    if (activo !== undefined) { sets.push('activo = ?'); vals.push(activo); }
    if (!sets.length) return res.status(400).json({ error: 'Nada que actualizar' });
    vals.push(req.params.id);
    db.prepare(`UPDATE personal SET ${sets.join(',')} WHERE id = ?`).run(...vals);
    res.json({ ok: true });
});

// GET /api/personal/asistencia
router.get('/asistencia', (req, res) => {
    const db = getDb();
    const { fecha, personal_id } = req.query;
    let sql = `SELECT a.*, p.nombre as personal_nombre FROM asistencia a JOIN personal p ON a.personal_id = p.id WHERE 1=1`;
    const params = [];
    if (fecha) { sql += ' AND a.fecha = ?'; params.push(fecha); }
    if (personal_id) { sql += ' AND a.personal_id = ?'; params.push(personal_id); }
    sql += ' ORDER BY a.fecha DESC, p.nombre';
    res.json(db.prepare(sql).all(...params));
});

router.post('/asistencia', (req, res) => {
    const db = getDb();
    const { personal_id, fecha, hora_entrada, hora_salida, turno } = req.body;
    const result = db.prepare('INSERT INTO asistencia (personal_id, fecha, hora_entrada, hora_salida, turno) VALUES (?,?,?,?,?)')
        .run(personal_id, fecha, hora_entrada || null, hora_salida || null, turno || null);
    res.json({ ok: true, id: result.lastInsertRowid });
});

export default router;
