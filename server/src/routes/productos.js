import { Router } from 'express';
import { getDb } from '../db/connection.js';
import { validateRequest } from '../middleware/validate.js';
import { productSchema, productUpdateSchema } from '../schemas/product.js';

const router = Router();

// GET /api/productos — listado con filtros
router.get('/', (req, res) => {
    const db = getDb();
    const { tipo, grupo_id, q, activo } = req.query;
    let sql = `
    SELECT p.*, g.nombre as grupo_nombre, g.codigo as grupo_codigo
    FROM productos p LEFT JOIN grupos g ON p.grupo_id = g.id WHERE 1=1
  `;
    const params = [];
    if (tipo) { sql += ' AND p.tipo = ?'; params.push(tipo); }
    if (grupo_id) { sql += ' AND p.grupo_id = ?'; params.push(grupo_id); }
    if (q) { sql += ' AND (p.descripcion LIKE ? OR p.clave LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
    if (activo !== undefined) { sql += ' AND p.activo = ?'; params.push(activo); }
    else { sql += ' AND p.activo = 1'; }
    sql += ' ORDER BY p.descripcion';

    res.json(db.prepare(sql).all(...params));
});

// GET /api/productos/grupos
router.get('/grupos', (req, res) => {
    const db = getDb();
    res.json(db.prepare('SELECT * FROM grupos ORDER BY nombre').all());
});

// GET /api/productos/:id
router.get('/:id', (req, res) => {
    const db = getDb();
    const p = db.prepare(`
    SELECT p.*, g.nombre as grupo_nombre FROM productos p
    LEFT JOIN grupos g ON p.grupo_id = g.id WHERE p.id = ?
  `).get(req.params.id);
    if (!p) return res.status(404).json({ error: 'Producto no encontrado' });
    res.json(p);
});

// POST /api/productos
router.post('/', validateRequest(productSchema), (req, res) => {
    const db = getDb();
    const { clave, descripcion, grupo_id, tipo, unidad, precio_venta, costo_unitario, punto_reorden, area_produccion, porciones } = req.body;
    try {
        const result = db.prepare(`
      INSERT INTO productos (clave, descripcion, grupo_id, tipo, unidad, precio_venta, costo_unitario, punto_reorden, area_produccion, porciones)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(clave, descripcion, grupo_id || null, tipo || 'insumo', unidad || 'pza',
            precio_venta || 0, costo_unitario || 0, punto_reorden || 0, area_produccion || null, porciones || 1);
        res.json({ ok: true, id: result.lastInsertRowid });
    } catch (e) {
        res.status(400).json({ error: e.message });
    }
});

// PUT /api/productos/:id
router.put('/:id', validateRequest(productUpdateSchema), (req, res) => {
    const db = getDb();
    const fields = ['descripcion', 'grupo_id', 'tipo', 'unidad', 'precio_venta', 'costo_unitario', 'punto_reorden', 'area_produccion', 'porciones', 'activo'];
    const sets = []; const vals = [];
    for (const f of fields) {
        if (req.body[f] !== undefined) { sets.push(`${f} = ?`); vals.push(req.body[f]); }
    }
    if (sets.length === 0) return res.status(400).json({ error: 'Nada que actualizar' });
    sets.push("updated_at = datetime('now','localtime')");
    vals.push(req.params.id);
    db.prepare(`UPDATE productos SET ${sets.join(', ')} WHERE id = ?`).run(...vals);
    res.json({ ok: true });
});

// DELETE /api/productos/:id (soft delete)
router.delete('/:id', (req, res) => {
    const db = getDb();
    db.prepare('UPDATE productos SET activo = 0 WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
});

export default router;
