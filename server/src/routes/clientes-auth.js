import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// POST /api/auth/cliente/solicitar-codigo
router.post('/solicitar-codigo', (req, res) => {
    const db = getDb();
    const { telefono, nombre } = req.body;
    if (!telefono) return res.status(400).json({ error: 'Teléfono requerido' });

    const codigo = String(Math.floor(1000 + Math.random() * 9000)); // 4-digit code
    const expira = new Date(Date.now() + 10 * 60 * 1000).toISOString(); // 10 min

    // Upsert session
    const existing = db.prepare('SELECT * FROM sesiones_cliente WHERE telefono = ? AND activa = 1').get(telefono);
    if (existing) {
        db.prepare('UPDATE sesiones_cliente SET codigo_verificacion = ?, codigo_expira = ?, nombre = COALESCE(?, nombre) WHERE id = ?')
            .run(codigo, expira, nombre, existing.id);
    } else {
        db.prepare('INSERT INTO sesiones_cliente (telefono, nombre, codigo_verificacion, codigo_expira) VALUES (?, ?, ?, ?)')
            .run(telefono, nombre || null, codigo, expira);
    }

    // In production, send SMS here. For demo, return the code.
    res.json({ ok: true, mensaje: 'Código enviado', codigo_demo: codigo });
});

// POST /api/auth/cliente/verificar
router.post('/verificar', (req, res) => {
    const db = getDb();
    const { telefono, codigo } = req.body;
    if (!telefono || !codigo) return res.status(400).json({ error: 'Teléfono y código requeridos' });

    const sesion = db.prepare(
        'SELECT * FROM sesiones_cliente WHERE telefono = ? AND codigo_verificacion = ? AND activa = 1'
    ).get(telefono, codigo);

    if (!sesion) return res.status(401).json({ error: 'Código incorrecto' });

    // Generate token
    const token = 'CL-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    db.prepare('UPDATE sesiones_cliente SET token = ?, codigo_verificacion = NULL WHERE id = ?').run(token, sesion.id);

    res.json({ ok: true, token, nombre: sesion.nombre, telefono: sesion.telefono, sesion_id: sesion.id });
});

// GET /api/auth/cliente/perfil
router.get('/perfil', (req, res) => {
    const db = getDb();
    const token = req.headers['x-client-token'];
    if (!token) return res.status(401).json({ error: 'Token requerido' });

    const sesion = db.prepare('SELECT * FROM sesiones_cliente WHERE token = ? AND activa = 1').get(token);
    if (!sesion) return res.status(401).json({ error: 'Sesión inválida' });

    // Get order history
    const ordenes = db.prepare(`
    SELECT * FROM ordenes_digitales WHERE cliente_telefono = ? ORDER BY created_at DESC LIMIT 20
  `).all(sesion.telefono);

    const reservaciones = db.prepare(`
    SELECT * FROM reservaciones WHERE cliente_telefono = ? ORDER BY fecha DESC LIMIT 10
  `).all(sesion.telefono);

    res.json({ ...sesion, ordenes, reservaciones });
});

// GET /api/auth/cliente/notificaciones
router.get('/notificaciones', (req, res) => {
    const db = getDb();
    const token = req.headers['x-client-token'];
    if (!token) return res.status(401).json({ error: 'Token requerido' });

    const sesion = db.prepare('SELECT * FROM sesiones_cliente WHERE token = ? AND activa = 1').get(token);
    if (!sesion) return res.status(401).json({ error: 'Sesión inválida' });

    const notifs = db.prepare(`
    SELECT * FROM notificaciones WHERE destinatario_tipo = 'cliente' AND destinatario_id = ?
    ORDER BY created_at DESC LIMIT 20
  `).all(sesion.id);
    res.json(notifs);
});

export default router;
