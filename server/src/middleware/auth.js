import jwt from 'jsonwebtoken';
import { getDb } from '../db/connection.js';

const JWT_SECRET = process.env.JWT_SECRET || 'compurest_secret_key_change_in_production_2026';

/**
 * JWT Authentication Middleware
 * Extracts and verifies the JWT from the Authorization header.
 * Attaches user info to req.user if valid.
 * Does NOT block unauthenticated requests — use requireAuth for that.
 */
export function authMiddleware(req, res, next) {
    const authHeader = req.headers['authorization'];
    if (authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.slice(7);
        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            const db = getDb();
            const user = db.prepare(
                'SELECT id, codigo, nombre, puesto, nivel_acceso FROM personal WHERE id = ? AND activo = 1'
            ).get(decoded.id);
            if (user) {
                req.user = user;
            }
        } catch (err) {
            // Token invalid or expired — continue without user
        }
    }
    next();
}

/**
 * Require authenticated user — returns 401 if not authenticated
 */
export function requireAuth(req, res, next) {
    if (!req.user) {
        return res.status(401).json({ error: 'No autorizado. Inicia sesión.' });
    }
    next();
}

/**
 * Require specific role — returns 403 if insufficient permissions
 * @param  {...string} roles - Allowed roles (puesto values): 'gerente', 'cajero', 'mesero', 'cocinero', 'admin'
 */
export function requireRole(...roles) {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ error: 'No autorizado' });
        }
        if (!roles.includes(req.user.puesto) && req.user.nivel_acceso < 9) {
            return res.status(403).json({ error: 'Acceso insuficiente' });
        }
        next();
    };
}

/**
 * Generate JWT for a user
 */
export function generateToken(user) {
    return jwt.sign(
        { id: user.id, codigo: user.codigo, puesto: user.puesto, nivel: user.nivel_acceso },
        JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );
}

export default authMiddleware;
