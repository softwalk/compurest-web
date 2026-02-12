import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// ==================== CxC ====================
router.get('/cxc', (req, res) => {
    const db = getDb();
    const rows = db.prepare(`
    SELECT cc.*, c.nombre as cliente_nombre FROM cuentas_cobrar cc
    JOIN clientes c ON cc.cliente_id = c.id ORDER BY cc.fecha DESC
  `).all();
    res.json(rows);
});

router.post('/cxc', (req, res) => {
    const db = getDb();
    const { cliente_id, referencia, importe } = req.body;
    const result = db.prepare('INSERT INTO cuentas_cobrar (cliente_id, referencia, importe, saldo) VALUES (?, ?, ?, ?)')
        .run(cliente_id, referencia || null, importe, importe);
    res.json({ ok: true, id: result.lastInsertRowid });
});

// ==================== CxP ====================
router.get('/cxp', (req, res) => {
    const db = getDb();
    const rows = db.prepare(`
    SELECT cp.*, p.nombre as proveedor_nombre FROM cuentas_pagar cp
    JOIN proveedores p ON cp.proveedor_id = p.id ORDER BY cp.fecha DESC
  `).all();
    res.json(rows);
});

router.post('/cxp', (req, res) => {
    const db = getDb();
    const { proveedor_id, num_documento, importe } = req.body;
    const result = db.prepare('INSERT INTO cuentas_pagar (proveedor_id, num_documento, importe, saldo) VALUES (?, ?, ?, ?)')
        .run(proveedor_id, num_documento || null, importe, importe);
    res.json({ ok: true, id: result.lastInsertRowid });
});

// ==================== Pólizas ====================
router.get('/polizas', (req, res) => {
    const db = getDb();
    const { tipo, desde, hasta } = req.query;
    let sql = 'SELECT * FROM polizas WHERE 1=1';
    const params = [];
    if (tipo) { sql += ' AND tipo = ?'; params.push(tipo); }
    if (desde) { sql += ' AND fecha >= ?'; params.push(desde); }
    if (hasta) { sql += ' AND fecha <= ?'; params.push(hasta); }
    sql += ' ORDER BY fecha DESC';
    res.json(db.prepare(sql).all(...params));
});

router.post('/polizas', (req, res) => {
    const db = getDb();
    const { tipo, cuenta, num_documento, fecha, descripcion, importe, iva, forma_pago, referencia, usuario } = req.body;
    const total = (importe || 0) + (iva || 0);
    const result = db.prepare(`
    INSERT INTO polizas (tipo, cuenta, num_documento, fecha, descripcion, importe, iva, total, forma_pago, referencia, usuario)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(tipo, cuenta || null, num_documento || null, fecha || null, descripcion || null, importe, iva || 0, total, forma_pago || null, referencia || null, usuario || null);
    res.json({ ok: true, id: result.lastInsertRowid });
});

// ==================== Clientes CRUD ====================
router.get('/clientes', (req, res) => {
    const db = getDb();
    const { q } = req.query;
    let sql = 'SELECT * FROM clientes WHERE activo = 1';
    const params = [];
    if (q) { sql += ' AND (nombre LIKE ? OR rfc LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
    sql += ' ORDER BY nombre';
    res.json(db.prepare(sql).all(...params));
});

router.post('/clientes', (req, res) => {
    const db = getDb();
    const { codigo, nombre, rfc, direccion, telefono, email, limite_credito } = req.body;
    const result = db.prepare('INSERT INTO clientes (codigo, nombre, rfc, direccion, telefono, email, limite_credito) VALUES (?,?,?,?,?,?,?)')
        .run(codigo || null, nombre, rfc || null, direccion || null, telefono || null, email || null, limite_credito || 0);
    res.json({ ok: true, id: result.lastInsertRowid });
});

// ==================== Proveedores CRUD ====================
router.get('/proveedores', (req, res) => {
    const db = getDb();
    res.json(db.prepare('SELECT * FROM proveedores WHERE activo = 1 ORDER BY nombre').all());
});

router.post('/proveedores', (req, res) => {
    const db = getDb();
    const { codigo, nombre, rfc, direccion, telefono, contacto } = req.body;
    const result = db.prepare('INSERT INTO proveedores (codigo, nombre, rfc, direccion, telefono, contacto) VALUES (?,?,?,?,?,?)')
        .run(codigo || null, nombre, rfc || null, direccion || null, telefono || null, contacto || null);
    res.json({ ok: true, id: result.lastInsertRowid });
});

export default router;
