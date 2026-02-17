import { Router } from 'express';
import { getDb } from '../db/connection.js';
import { broadcast } from '../websocket.js';

const router = Router();

// GET /api/cocina/queue — cola de cocina ordenada
router.get('/queue', (req, res) => {
    const db = getDb();
    const { estado } = req.query;
    let sql = `SELECT cq.*, 
    CASE WHEN cq.created_at < datetime('now','localtime','-15 minutes') THEN 'critico'
         WHEN cq.created_at < datetime('now','localtime','-8 minutes') THEN 'alerta'
         ELSE 'normal' END as urgencia,
    CAST((julianday('now','localtime') - julianday(cq.created_at)) * 1440 AS INTEGER) as minutos_espera
    FROM cocina_queue cq WHERE 1=1`;
    const params = [];
    if (estado) { sql += ' AND cq.estado = ?'; params.push(estado); }
    else { sql += " AND cq.estado IN ('pendiente','en_preparacion')"; }
    sql += ' ORDER BY cq.prioridad DESC, cq.created_at ASC';
    res.json(db.prepare(sql).all(...params));
});

// PUT /api/cocina/:id/estado
router.put('/:id/estado', (req, res) => {
    try {
        const db = getDb();
        const { estado } = req.body;
        if (!estado) return res.status(400).json({ error: 'estado requerido' });

        if (estado === 'en_preparacion') {
            db.prepare("UPDATE cocina_queue SET estado = 'en_preparacion', inicio_preparacion = datetime('now','localtime') WHERE id = ?").run(req.params.id);
        } else if (estado === 'listo') {
            db.prepare("UPDATE cocina_queue SET estado = 'listo', listo_en = datetime('now','localtime') WHERE id = ?").run(req.params.id);
            // Notify waiter
            const item = db.prepare('SELECT * FROM cocina_queue WHERE id = ?').get(req.params.id);
            if (item) {
                db.prepare(`INSERT INTO notificaciones (destinatario_tipo, titulo, mensaje, tipo, datos_json) VALUES ('mesero', ?, ?, 'alerta', ?)`)
                    .run(`🔔 Orden lista — Mesa ${item.mesa_numero || 'Delivery'}`, 'Recoger en cocina', JSON.stringify({ cocina_id: req.params.id }));

                // Notify Waiter App
                broadcast('notificacion:mesero', {
                    titulo: `🔔 Orden lista — Mesa ${item.mesa_numero || 'Delivery'}`,
                    mensaje: 'Recoger en cocina',
                    tipo: 'alerta'
                });
            }
        } else if (estado === 'entregado') {
            db.prepare("UPDATE cocina_queue SET estado = 'entregado', entregado_en = datetime('now','localtime') WHERE id = ?").run(req.params.id);
        } else {
            db.prepare('UPDATE cocina_queue SET estado = ? WHERE id = ?').run(estado, req.params.id);
        }

        broadcast('kds:update', { id: req.params.id, estado });

        res.json({ ok: true });
    } catch (err) {
        console.error('Error KDS estado:', err.message);
        res.status(500).json({ error: err.message });
    }
});

// GET /api/cocina/tiempos — tiempos promedio
router.get('/tiempos', (req, res) => {
    const db = getDb();
    const tiempos = db.prepare(`
    SELECT 
      COUNT(*) as total_ordenes,
      AVG(CAST((julianday(listo_en) - julianday(created_at)) * 1440 AS INTEGER)) as promedio_total_min,
      AVG(CAST((julianday(listo_en) - julianday(inicio_preparacion)) * 1440 AS INTEGER)) as promedio_preparacion_min,
      MIN(CAST((julianday(listo_en) - julianday(created_at)) * 1440 AS INTEGER)) as min_total,
      MAX(CAST((julianday(listo_en) - julianday(created_at)) * 1440 AS INTEGER)) as max_total
    FROM cocina_queue WHERE listo_en IS NOT NULL
  `).get();
    res.json(tiempos);
});

// POST /api/cocina — crear entrada manual (desde POS)
router.post('/', (req, res) => {
    try {
        const db = getDb();
        const { cuenta_id, mesa_numero, items, mesero_nombre, prioridad, area } = req.body;
        if (!items?.length) return res.status(400).json({ error: 'items requeridos' });
        const result = db.prepare(`
        INSERT INTO cocina_queue (tipo_origen, cuenta_id, mesa_numero, items_json, mesero_nombre, prioridad, area)
        VALUES ('pos', ?, ?, ?, ?, ?, ?)
      `).run(cuenta_id || null, mesa_numero || null, JSON.stringify(items), mesero_nombre || null, prioridad || 0, area || null);

        db.prepare(`INSERT INTO notificaciones (destinatario_tipo, titulo, mensaje, tipo) VALUES ('cocina', ?, ?, 'alerta')`)
            .run(`Nueva comanda — Mesa ${mesa_numero || '?'}`, `${items.length} items`);

        broadcast('kds:new', {
            id: result.lastInsertRowid,
            mesa_numero,
            items,
            mesero_nombre,
            prioridad,
            area,
            created_at: new Date().toISOString()
        });

        res.json({ ok: true, id: result.lastInsertRowid });
    } catch (err) {
        console.error('Error KDS post:', err.message);
        res.status(500).json({ error: err.message });
    }
});

export default router;
