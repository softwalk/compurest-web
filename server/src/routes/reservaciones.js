import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// GET /api/reservaciones — listar por fecha
router.get('/', (req, res) => {
    const db = getDb();
    const { fecha, estado } = req.query;
    let sql = 'SELECT r.*, z.nombre as zona_nombre, m.numero as mesa_numero FROM reservaciones r LEFT JOIN zonas z ON r.zona_preferida_id = z.id LEFT JOIN mesas m ON r.mesa_id = m.id WHERE 1=1';
    const params = [];
    if (fecha) { sql += ' AND r.fecha = ?'; params.push(fecha); }
    if (estado) { sql += ' AND r.estado = ?'; params.push(estado); }
    sql += ' ORDER BY r.fecha, r.hora';
    res.json(db.prepare(sql).all(...params));
});

// GET /api/reservaciones/disponibilidad — horarios disponibles
router.get('/disponibilidad', (req, res) => {
    const db = getDb();
    const { fecha, personas } = req.query;
    if (!fecha) return res.status(400).json({ error: 'fecha requerida' });

    const totalMesas = db.prepare('SELECT COUNT(*) as total FROM mesas').get().total;
    const reservasDelDia = db.prepare(
        "SELECT hora, COUNT(*) as reservas FROM reservaciones WHERE fecha = ? AND estado IN ('pendiente','confirmada') GROUP BY hora"
    ).all(fecha);

    const horasMap = {};
    reservasDelDia.forEach(r => { horasMap[r.hora] = r.reservas; });

    const horarios = [];
    for (let h = 11; h <= 22; h++) {
        for (let m = 0; m < 60; m += 30) {
            const hora = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
            const reservasEnHora = horasMap[hora] || 0;
            const disponible = reservasEnHora < Math.floor(totalMesas * 0.6);
            horarios.push({ hora, disponible, reservas: reservasEnHora });
        }
    }
    res.json({ fecha, horarios, total_mesas: totalMesas });
});

// POST /api/reservaciones — crear reserva
router.post('/', (req, res) => {
    const db = getDb();
    const { cliente_nombre, cliente_telefono, cliente_email, fecha, hora, personas, zona_preferida_id, notas } = req.body;
    if (!cliente_nombre || !cliente_telefono || !fecha || !hora) {
        return res.status(400).json({ error: 'Nombre, teléfono, fecha y hora son requeridos' });
    }
    const codigo = 'RES-' + Date.now().toString(36).toUpperCase();
    const result = db.prepare(`
    INSERT INTO reservaciones (cliente_nombre, cliente_telefono, cliente_email, fecha, hora, personas, zona_preferida_id, notas, codigo_confirmacion)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(cliente_nombre, cliente_telefono, cliente_email || null, fecha, hora, personas || 2, zona_preferida_id || null, notas || null, codigo);

    res.json({ ok: true, id: result.lastInsertRowid, codigo_confirmacion: codigo });
});

// PUT /api/reservaciones/:id — actualizar estado
router.put('/:id', (req, res) => {
    const db = getDb();
    const { estado, mesa_id } = req.body;
    if (estado) db.prepare('UPDATE reservaciones SET estado = ? WHERE id = ?').run(estado, req.params.id);
    if (mesa_id) db.prepare('UPDATE reservaciones SET mesa_id = ? WHERE id = ?').run(mesa_id, req.params.id);
    res.json({ ok: true });
});

// DELETE /api/reservaciones/:id
router.delete('/:id', (req, res) => {
    const db = getDb();
    db.prepare("UPDATE reservaciones SET estado = 'cancelada' WHERE id = ?").run(req.params.id);
    res.json({ ok: true });
});

export default router;
