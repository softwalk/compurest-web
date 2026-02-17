import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getDb } from '../db/connection.js';
import { generateToken } from '../middleware/auth.js';

const router = Router();

// POST /api/auth/login — Login with codigo + password
router.post('/login', (req, res) => {
    const db = getDb();
    const { codigo, password } = req.body;

    if (!codigo) return res.status(400).json({ error: 'Código de empleado requerido' });

    const user = db.prepare(
        'SELECT id, codigo, nombre, puesto, nivel_acceso, password_hash FROM personal WHERE codigo = ? AND activo = 1'
    ).get(codigo);

    if (!user) return res.status(401).json({ error: 'Credenciales inválidas' });

    // If password_hash exists, validate it. Otherwise allow login (for migration period)
    if (user.password_hash) {
        if (!password) return res.status(401).json({ error: 'Contraseña requerida' });
        const valid = bcrypt.compareSync(password, user.password_hash);
        if (!valid) return res.status(401).json({ error: 'Credenciales inválidas' });
    }

    // Generate JWT
    const token = generateToken(user);

    // Audit
    db.prepare(
        "INSERT INTO auditoria (tipo, entidad, entidad_id, descripcion) VALUES ('login', 'personal', ?, ?)"
    ).run(user.id, `Login: ${user.nombre} (${user.puesto})`);

    const { password_hash, ...safeUser } = user;
    res.json({ ok: true, token, user: safeUser });
});

// GET /api/auth/me — Verify current session
router.get('/me', (req, res) => {
    if (!req.user) return res.status(401).json({ error: 'No autorizado' });
    res.json({ user: req.user });
});

// POST /api/auth/set-password — Set password for user (gerente only or self)
router.post('/set-password', (req, res) => {
    const { user_id, password } = req.body;
    if (!password || password.length < 4) return res.status(400).json({ error: 'Contraseña mínima 4 caracteres' });

    const targetId = user_id || (req.user ? req.user.id : null);
    if (!targetId) return res.status(401).json({ error: 'No autorizado' });

    // Only allow setting other user's password if gerente/admin
    if (user_id && req.user && user_id !== req.user.id && req.user.nivel_acceso < 8) {
        return res.status(403).json({ error: 'Solo gerentes pueden cambiar contraseñas de otros' });
    }

    const db = getDb();
    const hash = bcrypt.hashSync(password, 10);
    db.prepare('UPDATE personal SET password_hash = ? WHERE id = ?').run(hash, targetId);
    res.json({ ok: true });
});

export default router;
