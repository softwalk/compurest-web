import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// GET /api/recetas/:productoId — ingredientes de un producto
router.get('/:productoId', (req, res) => {
    const db = getDb();
    const receta = db.prepare(`
    SELECT r.*, pi.descripcion as insumo_nombre, pi.clave as insumo_clave,
           pi.costo_unitario as insumo_costo, pi.unidad as insumo_unidad
    FROM recetas r
    JOIN productos pi ON r.insumo_id = pi.id
    WHERE r.producto_id = ?
    ORDER BY pi.descripcion
  `).all(req.params.productoId);

    const producto = db.prepare('SELECT * FROM productos WHERE id = ?').get(req.params.productoId);
    res.json({ producto, ingredientes: receta });
});

// POST /api/recetas — agregar ingrediente
router.post('/', (req, res) => {
    const db = getDb();
    const { producto_id, insumo_id, cantidad, unidad } = req.body;
    try {
        db.prepare('INSERT INTO recetas (producto_id, insumo_id, cantidad, unidad) VALUES (?, ?, ?, ?)')
            .run(producto_id, insumo_id, cantidad, unidad || null);
        recalcularCosto(db, producto_id);
        res.json({ ok: true });
    } catch (e) {
        res.status(400).json({ error: e.message });
    }
});

// PUT /api/recetas/:id
router.put('/:id', (req, res) => {
    const db = getDb();
    const { cantidad, unidad } = req.body;
    const r = db.prepare('SELECT * FROM recetas WHERE id = ?').get(req.params.id);
    if (!r) return res.status(404).json({ error: 'No encontrado' });
    db.prepare('UPDATE recetas SET cantidad = ?, unidad = ? WHERE id = ?')
        .run(cantidad || r.cantidad, unidad || r.unidad, req.params.id);
    recalcularCosto(db, r.producto_id);
    res.json({ ok: true });
});

// DELETE /api/recetas/:id
router.delete('/:id', (req, res) => {
    const db = getDb();
    const r = db.prepare('SELECT * FROM recetas WHERE id = ?').get(req.params.id);
    if (!r) return res.status(404).json({ error: 'No encontrado' });
    db.prepare('DELETE FROM recetas WHERE id = ?').run(req.params.id);
    recalcularCosto(db, r.producto_id);
    res.json({ ok: true });
});

// POST /api/recetas/:productoId/elaborar — produce a batch
router.post('/:productoId/elaborar', (req, res) => {
    const db = getDb();
    const { porciones, almacen_id } = req.body;
    const productoId = req.params.productoId;
    const ingredientes = db.prepare('SELECT r.*, p.descripcion as nombre FROM recetas r JOIN productos p ON r.insumo_id = p.id WHERE r.producto_id = ?')
        .all(productoId);

    if (ingredientes.length === 0) return res.status(400).json({ error: 'Producto sin receta' });

    const trx = db.transaction(() => {
        for (const ing of ingredientes) {
            const cantNecesaria = ing.cantidad * (porciones || 1);
            // Descontar de inventario
            db.prepare(`
        UPDATE existencias SET cantidad = cantidad - ?
        WHERE producto_id = ? AND almacen_id = ?
      `).run(cantNecesaria, ing.insumo_id, almacen_id || 1);

            db.prepare(`
        INSERT INTO movimientos_inventario (producto_id, almacen_id, tipo, cantidad, referencia)
        VALUES (?, ?, 'salida_venta', ?, ?)
      `).run(ing.insumo_id, almacen_id || 1, cantNecesaria, `Elaboración producto ${productoId}`);
        }

        // Ingresar producto terminado
        db.prepare(`
      INSERT INTO existencias (producto_id, almacen_id, cantidad)
      VALUES (?, ?, ?)
      ON CONFLICT(producto_id, almacen_id) DO UPDATE SET cantidad = cantidad + ?
    `).run(productoId, almacen_id || 1, porciones || 1, porciones || 1);
    });
    trx();
    res.json({ ok: true, porciones_producidas: porciones || 1 });
});

function recalcularCosto(db, productoId) {
    const row = db.prepare(`
    SELECT COALESCE(SUM(r.cantidad * p.costo_unitario), 0) as costo
    FROM recetas r JOIN productos p ON r.insumo_id = p.id
    WHERE r.producto_id = ?
  `).get(productoId);
    db.prepare('UPDATE productos SET costo_integrado = ? WHERE id = ?').run(row.costo, productoId);
}

export default router;
