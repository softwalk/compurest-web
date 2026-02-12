import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// GET /api/tablas/configuracion
router.get('/configuracion', (req, res) => {
    const db = getDb();
    res.json(db.prepare('SELECT * FROM configuracion ORDER BY clave').all());
});

// PUT /api/tablas/configuracion/:clave
router.put('/configuracion/:clave', (req, res) => {
    const db = getDb();
    const { valor } = req.body;
    db.prepare('UPDATE configuracion SET valor = ? WHERE clave = ?').run(valor, req.params.clave);
    res.json({ ok: true });
});

// CRUD zonas
router.get('/zonas', (req, res) => {
    const db = getDb();
    res.json(db.prepare('SELECT * FROM zonas ORDER BY codigo').all());
});

router.post('/zonas', (req, res) => {
    const db = getDb();
    const { codigo, nombre, mesas_json } = req.body;
    const result = db.prepare('INSERT INTO zonas (codigo, nombre, mesas_json) VALUES (?,?,?)')
        .run(codigo, nombre, mesas_json || '[]');
    res.json({ ok: true, id: result.lastInsertRowid });
});

// CRUD formas_pago
router.get('/formas-pago', (req, res) => {
    const db = getDb();
    res.json(db.prepare('SELECT * FROM formas_pago ORDER BY nombre').all());
});

// CRUD turnos
router.get('/turnos', (req, res) => {
    const db = getDb();
    res.json(db.prepare('SELECT * FROM turnos ORDER BY hora_inicio').all());
});

// CRUD grupos
router.get('/grupos', (req, res) => {
    const db = getDb();
    res.json(db.prepare('SELECT * FROM grupos ORDER BY nombre').all());
});

router.post('/grupos', (req, res) => {
    const db = getDb();
    const { codigo, nombre } = req.body;
    const result = db.prepare('INSERT INTO grupos (codigo, nombre) VALUES (?,?)').run(codigo, nombre);
    res.json({ ok: true, id: result.lastInsertRowid });
});

export default router;
