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
    const { q } = req.query;
    let sql = 'SELECT * FROM proveedores WHERE activo = 1';
    const params = [];
    if (q) { sql += ' AND (nombre LIKE ? OR rfc LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
    sql += ' ORDER BY nombre';
    res.json(db.prepare(sql).all(...params));
});

router.post('/proveedores', (req, res) => {
    const db = getDb();
    const { codigo, nombre, rfc, direccion, telefono, contacto } = req.body;
    const result = db.prepare('INSERT INTO proveedores (codigo, nombre, rfc, direccion, telefono, contacto) VALUES (?,?,?,?,?,?)')
        .run(codigo || null, nombre, rfc || null, direccion || null, telefono || null, contacto || null);
    res.json({ ok: true, id: result.lastInsertRowid });
});

router.put('/proveedores/:id', (req, res) => {
    const db = getDb();
    const { nombre, rfc, direccion, telefono, contacto } = req.body;
    const sets = []; const vals = [];
    if (nombre !== undefined) { sets.push('nombre = ?'); vals.push(nombre); }
    if (rfc !== undefined) { sets.push('rfc = ?'); vals.push(rfc); }
    if (direccion !== undefined) { sets.push('direccion = ?'); vals.push(direccion); }
    if (telefono !== undefined) { sets.push('telefono = ?'); vals.push(telefono); }
    if (contacto !== undefined) { sets.push('contacto = ?'); vals.push(contacto); }
    if (!sets.length) return res.status(400).json({ error: 'Nada que actualizar' });
    vals.push(req.params.id);
    db.prepare(`UPDATE proveedores SET ${sets.join(',')} WHERE id = ?`).run(...vals);
    res.json({ ok: true });
});

router.delete('/proveedores/:id', (req, res) => {
    const db = getDb();
    db.prepare('UPDATE proveedores SET activo = 0 WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
});

// ==================== Abonos CxC / CxP ====================
router.put('/cxc/:id/abonar', (req, res) => {
    const db = getDb();
    const { monto } = req.body;
    if (!monto || monto <= 0) return res.status(400).json({ error: 'Monto inválido' });
    const cxc = db.prepare('SELECT * FROM cuentas_cobrar WHERE id = ?').get(req.params.id);
    if (!cxc) return res.status(404).json({ error: 'CxC no encontrada' });
    const nuevoSaldo = Math.max(0, cxc.saldo - monto);
    const nuevoEstado = nuevoSaldo <= 0 ? 'pagada' : 'pendiente';
    db.prepare('UPDATE cuentas_cobrar SET saldo = ?, estado = ? WHERE id = ?').run(nuevoSaldo, nuevoEstado, req.params.id);
    res.json({ ok: true, saldo: nuevoSaldo, estado: nuevoEstado });
});

router.put('/cxp/:id/abonar', (req, res) => {
    const db = getDb();
    const { monto } = req.body;
    if (!monto || monto <= 0) return res.status(400).json({ error: 'Monto inválido' });
    const cxp = db.prepare('SELECT * FROM cuentas_pagar WHERE id = ?').get(req.params.id);
    if (!cxp) return res.status(404).json({ error: 'CxP no encontrada' });
    const nuevoSaldo = Math.max(0, cxp.saldo - monto);
    const nuevoEstado = nuevoSaldo <= 0 ? 'pagada' : 'pendiente';
    db.prepare('UPDATE cuentas_pagar SET saldo = ?, estado = ? WHERE id = ?').run(nuevoSaldo, nuevoEstado, req.params.id);
    res.json({ ok: true, saldo: nuevoSaldo, estado: nuevoEstado });
});

export default router;
