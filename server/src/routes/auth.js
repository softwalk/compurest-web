import express from 'express';
import { getDb } from '../db/connection.js';
import { generateToken } from '../middleware/auth.js';
import { comparePassword, hashPassword } from '../utils/auth.js';

const router = express.Router();

/**
 * POST /api/auth/login
 * Body: { codigo, password }
 */
router.post('/login', async (req, res, next) => {
    try {
        const { codigo, password } = req.body;

        if (!codigo) {
            return res.status(400).json({ error: 'Código de empleado requerido' });
        }

        const db = getDb();
        // Find user by code
        const user = db.prepare('SELECT * FROM personal WHERE codigo = ? AND activo = 1').get(codigo);

        if (!user) {
            return res.status(401).json({ error: 'Credenciales inválidas' });
        }

        let isValid = false;

        // 1. Check password_hash (New System)
        if (user.password_hash) {
            if (!password) {
                return res.status(401).json({ error: 'Contraseña requerida' });
            }
            isValid = await comparePassword(password, user.password_hash);
        }
        // 2. Fallback: Check plain code match (Legacy System)
        else if (user.codigo === password) {
            isValid = true;
            // Auto-migrate to hash on first login if password is provided
            if (password) {
                const newHash = await hashPassword(password);
                db.prepare('UPDATE personal SET password_hash = ? WHERE id = ?').run(newHash, user.id);
            }
        }

        if (!isValid) {
            return res.status(401).json({ error: 'Contraseña incorrecta' });
        }

        // Generate JWT
        const token = generateToken(user);

        // Return user info (excluding private data)
        const { password_hash, ...userInfo } = user;

        res.json({
            ok: true,
            token,
            user: userInfo
        });

    } catch (error) {
        next(error);
    }
});

/**
 * GET /api/auth/me
 * Validate current token
 */
router.get('/me', (req, res) => {
    if (!req.user) {
        return res.status(401).json({ error: 'No autorizado' });
    }
    res.json({ user: req.user });
});

export default router;
