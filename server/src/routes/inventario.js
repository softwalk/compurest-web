import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// GET /api/inventario/existencias?almacen_id=&producto_id=
router.get('/existencias', (req, res) => {
    const db = getDb();
    const { almacen_id, producto_id, q } = req.query;
    let sql = `
    SELECT e.*, p.clave, p.descripcion, p.unidad, p.punto_reorden, p.costo_unitario,
           a.nombre as almacen_nombre, a.numero as almacen_numero
    FROM existencias e
    JOIN productos p ON e.producto_id = p.id
    JOIN almacenes a ON e.almacen_id = a.id WHERE 1=1
  `;
    const params = [];
    if (almacen_id) { sql += ' AND e.almacen_id = ?'; params.push(almacen_id); }
    if (producto_id) { sql += ' AND e.producto_id = ?'; params.push(producto_id); }
    if (q) { sql += ' AND (p.descripcion LIKE ? OR p.clave LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
    sql += ' ORDER BY p.descripcion';
    res.json(db.prepare(sql).all(...params));
});

// GET /api/inventario/almacenes
router.get('/almacenes', (req, res) => {
    const db = getDb();
    res.json(db.prepare('SELECT * FROM almacenes ORDER BY numero').all());
});

// GET /api/inventario/movimientos
router.get('/movimientos', (req, res) => {
    const db = getDb();
    const { almacen_id, tipo, desde, hasta, limit } = req.query;
    let sql = `
    SELECT mi.*, p.clave, p.descripcion as producto_nombre, a.nombre as almacen_nombre
    FROM movimientos_inventario mi
    JOIN productos p ON mi.producto_id = p.id
    JOIN almacenes a ON mi.almacen_id = a.id WHERE 1=1
  `;
    const params = [];
    if (almacen_id) { sql += ' AND mi.almacen_id = ?'; params.push(almacen_id); }
    if (tipo) { sql += ' AND mi.tipo = ?'; params.push(tipo); }
    if (desde) { sql += ' AND mi.fecha >= ?'; params.push(desde); }
    if (hasta) { sql += ' AND mi.fecha <= ?'; params.push(hasta); }
    sql += ' ORDER BY mi.fecha DESC';
    if (limit) sql += ` LIMIT ${parseInt(limit)}`;
    else sql += ' LIMIT 200';
    res.json(db.prepare(sql).all(...params));
});

// POST /api/inventario/movimientos — registrar entrada o salida
router.post('/movimientos', (req, res) => {
    const db = getDb();
    const { producto_id, almacen_id, tipo, cantidad, costo_unitario, referencia, usuario } = req.body;

    const trx = db.transaction(() => {
        db.prepare(`
      INSERT INTO movimientos_inventario (producto_id, almacen_id, tipo, cantidad, costo_unitario, referencia, usuario)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(producto_id, almacen_id, tipo, cantidad, costo_unitario || 0, referencia || null, usuario || null);

        const esEntrada = tipo.startsWith('entrada');
        const delta = esEntrada ? cantidad : -cantidad;

        db.prepare(`
      INSERT INTO existencias (producto_id, almacen_id, cantidad)
      VALUES (?, ?, ?)
      ON CONFLICT(producto_id, almacen_id) DO UPDATE SET cantidad = cantidad + ?
    `).run(producto_id, almacen_id, esEntrada ? cantidad : 0, delta);
    });
    trx();
    res.json({ ok: true });
});

export default router;
