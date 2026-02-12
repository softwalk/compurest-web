import express from 'express';
import cors from 'cors';
import { getDb } from './db/connection.js';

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

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());

// Initialize DB on startup
getDb();

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', version: '2.0-web', sistema: 'Compurest Web' });
});

// API Routes v1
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

// API Routes v2 — Premium
app.use('/api/reservaciones', reservacionesRouter);
app.use('/api/ordenes', ordenesRouter);
app.use('/api/delivery', deliveryRouter);
app.use('/api/cocina', cocinaRouter);
app.use('/api/qr', qrRouter);
app.use('/api/auth/cliente', clientesAuthRouter);

// Notifications endpoint (shared)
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

// Error handler
app.use((err, req, res, next) => {
    console.error('❌ Error:', err.message);
    res.status(500).json({ error: err.message });
});

app.listen(PORT, () => {
    console.log(`🍽️  Compurest Web Server v2.0 corriendo en http://localhost:${PORT}`);
    console.log(`📡 API disponible en http://localhost:${PORT}/api`);
    console.log(`📱 APIs nuevas: reservaciones, ordenes, delivery, cocina, qr, auth/cliente`);
});
