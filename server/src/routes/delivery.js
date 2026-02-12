import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// GET /api/delivery/zonas
router.get('/zonas', (req, res) => {
    const db = getDb();
    res.json(db.prepare('SELECT * FROM zonas_entrega WHERE activa = 1 ORDER BY radio_km').all());
});

// POST /api/delivery/cotizar
router.post('/cotizar', (req, res) => {
    const db = getDb();
    const { zona_entrega_id, items } = req.body;
    const zona = db.prepare('SELECT * FROM zonas_entrega WHERE id = ?').get(zona_entrega_id);
    if (!zona) return res.status(400).json({ error: 'Zona no encontrada' });

    let subtotal = 0;
    if (items?.length) {
        for (const it of items) {
            const prod = db.prepare('SELECT precio_venta FROM productos WHERE id = ?').get(it.producto_id);
            if (prod) subtotal += prod.precio_venta * (it.cantidad || 1);
        }
    }
    const iva = subtotal * 0.16;
    res.json({
        subtotal, iva,
        costo_envio: zona.costo_envio,
        total: subtotal + iva + zona.costo_envio,
        tiempo_estimado: zona.tiempo_estimado,
        zona: zona.nombre
    });
});

// GET /api/delivery/activos
router.get('/activos', (req, res) => {
    const db = getDb();
    const ordenes = db.prepare(`
    SELECT o.*, ze.nombre as zona_nombre
    FROM ordenes_digitales o
    LEFT JOIN zonas_entrega ze ON o.zona_entrega_id = ze.id
    WHERE o.tipo = 'delivery' AND o.estado NOT IN ('entregada','cancelada')
    ORDER BY o.created_at ASC
  `).all();
    res.json(ordenes);
});

export default router;
