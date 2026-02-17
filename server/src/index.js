import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { getDb } from './db/connection.js';
import { authMiddleware } from './middleware/auth.js';
import { initWebSocket, broadcast } from './websocket.js';

// Routes v1
import posRouter from './routes/pos.js';
import productosRouter from './routes/productos.js';
import recetasRouter from './routes/recetas.js';
import inventarioRouter from './routes/inventario.js';
import pedidosRouter from './routes/pedidos.js';
import facturacionRouter from './routes/facturacion.js';
import finanzasRouter from './routes/finanzas.js';
import personalRouter from './routes/personal.js';
import auditoriaRouter from './routes/auditoria.js';
import reportesRouter from './routes/reportes.js';
import tablasRouter from './routes/tablas.js';

// Routes v2 — Premium features
import reservacionesRouter from './routes/reservaciones.js';
import ordenesRouter from './routes/ordenes.js';
import deliveryRouter from './routes/delivery.js';
import cocinaRouter from './routes/cocina.js';
import qrRouter from './routes/qr.js';
import clientesAuthRouter from './routes/clientes-auth.js';

// Routes v3 — Compras
import comprasRouter from './routes/compras.js';

// Routes v4 — Auth + Costeo
import authRouter from './routes/auth.js';
import costeoRouter from './routes/costeo.js';

// Routes v5 — NotebookLM Improvements (Stock Control + Fidelización)
import stockControlRouter from './routes/stock-control.js';
import fidelizacionRouter from './routes/fidelizacion.js';

const app = express();
const PORT = process.env.PORT || 3001;

// ==========================================
// SECURITY MIDDLEWARE
// ==========================================

// Security headers
app.use(helmet({
    contentSecurityPolicy: false, // Disable for API server
    crossOriginEmbedderPolicy: false
}));

// Rate limiting
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
    max: parseInt(process.env.RATE_LIMIT_MAX) || 200,
    message: { error: 'Demasiadas solicitudes. Intenta de nuevo en un momento.' },
    standardHeaders: true,
    legacyHeaders: false,
});
app.use('/api/', limiter);

// Stricter rate limit for auth endpoints
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20,
    message: { error: 'Demasiados intentos de login. Espera 15 minutos.' }
});

// CORS
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173,http://localhost:5174,http://localhost:5175').split(',');
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(null, true); // Allow all in dev; restrict in production
        }
    },
    credentials: true
}));

app.use(express.json({ limit: '5mb' }));

// JWT Auth — extract user on every request (does not block)
app.use(authMiddleware);

// ==========================================
// DATABASE
// ==========================================
getDb();

// Make broadcast available to routes
app.set('broadcast', broadcast);

// ==========================================
// HEALTH CHECK
// ==========================================
app.get('/api/health', (req, res) => {
    const db = getDb();
    const tableCount = db.prepare("SELECT count(*) as cnt FROM sqlite_master WHERE type='table'").get();
    res.json({
        status: 'ok',
        version: '4.0-web',
        sistema: 'Compurest Web',
        tablas: tableCount.cnt,
        uptime: process.uptime(),
        env: process.env.NODE_ENV || 'development'
    });
});

// ==========================================
// API ROUTES  — Auth
// ==========================================
app.use('/api/auth', authLimiter, authRouter);

// ==========================================
// API Routes v1 — Core
// ==========================================
app.use('/api/pos', posRouter);
app.use('/api/productos', productosRouter);
app.use('/api/recetas', recetasRouter);
app.use('/api/inventario', inventarioRouter);
app.use('/api/pedidos', pedidosRouter);
app.use('/api/facturacion', facturacionRouter);
app.use('/api/finanzas', finanzasRouter);
app.use('/api/personal', personalRouter);
app.use('/api/auditoria', auditoriaRouter);
app.use('/api/reportes', reportesRouter);
app.use('/api/tablas', tablasRouter);

// ==========================================
// API Routes v2 — Premium
// ==========================================
app.use('/api/reservaciones', reservacionesRouter);
app.use('/api/ordenes', ordenesRouter);
app.use('/api/delivery', deliveryRouter);
app.use('/api/cocina', cocinaRouter);
app.use('/api/qr', qrRouter);
app.use('/api/auth/cliente', clientesAuthRouter);

// ==========================================
// API Routes v3 — Compras
// ==========================================
app.use('/api/compras', comprasRouter);

// ==========================================
// API Routes v4 — Costeo y Análisis
// ==========================================
app.use('/api/costeo', costeoRouter);

// ==========================================
// API Routes v5 — NotebookLM Improvements
// ==========================================
app.use('/api/stock-control', stockControlRouter);
app.use('/api/fidelizacion', fidelizacionRouter);

// ==========================================
// Notifications endpoint (shared)
// ==========================================
app.get('/api/notificaciones', (req, res) => {
    const db = getDb();
    const { tipo, leidas } = req.query;
    let sql = 'SELECT * FROM notificaciones WHERE 1=1';
    const params = [];
    if (tipo) { sql += ' AND destinatario_tipo = ?'; params.push(tipo); }
    if (leidas === '0') sql += ' AND leida = 0';
    sql += ' ORDER BY created_at DESC LIMIT 50';
    res.json(db.prepare(sql).all(...params));
});

app.put('/api/notificaciones/:id/leer', (req, res) => {
    const db = getDb();
    db.prepare('UPDATE notificaciones SET leida = 1 WHERE id = ?').run(req.params.id);
    res.json({ ok: true });
});

// ==========================================
// ERROR HANDLER
// ==========================================
app.use((err, req, res, next) => {
    const status = err.status || 500;
    const message = err.message || 'Error interno del servidor';

    // Log with timestamp
    const ts = new Date().toISOString();
    console.error(`[${ts}] ❌ ${req.method} ${req.path} — ${status}: ${message}`);
    if (status === 500) console.error(err.stack);

    res.status(status).json({
        error: message,
        ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
});

// ==========================================
// START SERVER with WebSocket
// ==========================================
const server = createServer(app);
initWebSocket(server);

server.listen(PORT, () => {
    console.log(`🍽️  Compurest Web Server v5.0 corriendo en http://localhost:${PORT}`);
    console.log(`📡 API disponible en http://localhost:${PORT}/api`);
    console.log(`🔌 WebSocket en ws://localhost:${PORT}/ws`);
    console.log(`🔒 Seguridad: Helmet ✓ | Rate Limit ✓ | JWT Auth ✓`);
    console.log(`📦 Stock Control: Hard Stop ✓ | Platos 86 ✓ | Ventas Perdidas ✓`);
    console.log(`⭐ Fidelización: Puntos ✓ | Niveles ✓ | Canje ✓`);
    console.log(`📱 Apps: admin, client-app, waiter-app, KDS, delivery, compras, costeo, stock`);
});
