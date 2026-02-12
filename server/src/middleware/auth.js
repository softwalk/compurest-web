import { getDb } from '../db/connection.js';

export function authMiddleware(req, res, next) {
    // Simple token-based auth placeholder
    // In production, use JWT or session-based auth
    const token = req.headers['x-auth-token'];
    if (token) {
        const db = getDb();
        const user = db.prepare('SELECT id, codigo, nombre, puesto, nivel_acceso FROM personal WHERE codigo = ? AND activo = 1').get(token);
        if (user) {
            req.user = user;
        }
    }
    // For now, allow all requests (no enforcement)
    next();
}

export default authMiddleware;
