import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// ==========================================
// CONFIGURACIÓN DE FIDELIZACIÓN
// ==========================================

// GET /api/fidelizacion/config
router.get('/config', (req, res) => {
    const db = getDb();
    const config = db.prepare('SELECT * FROM fidelizacion_config WHERE id = 1').get();
    res.json(config || { error: 'No configurado' });
});

// PUT /api/fidelizacion/config
router.put('/config', (req, res) => {
    const db = getDb();
    const { puntos_por_peso, puntos_canjeables_min, valor_punto,
        nivel_bronce_puntos, nivel_plata_puntos, nivel_oro_puntos, nivel_platino_puntos } = req.body;
    db.prepare(`
    UPDATE fidelizacion_config SET 
      puntos_por_peso = ?, puntos_canjeables_min = ?, valor_punto = ?,
      nivel_bronce_puntos = ?, nivel_plata_puntos = ?, nivel_oro_puntos = ?, nivel_platino_puntos = ?
    WHERE id = 1
  `).run(puntos_por_peso, puntos_canjeables_min, valor_punto,
        nivel_bronce_puntos, nivel_plata_puntos, nivel_oro_puntos, nivel_platino_puntos);
    res.json({ ok: true });
});

// ==========================================
// PUNTOS DE CLIENTE
// ==========================================

// GET /api/fidelizacion/cliente/:id — resumen de puntos de un cliente
router.get('/cliente/:id', (req, res) => {
    const db = getDb();
    const cliente = db.prepare(`
    SELECT c.id, c.nombre, c.telefono, c.email,
           COALESCE(c.puntos_acumulados, 0) as puntos_acumulados,
           COALESCE(c.nivel_fidelizacion, 'bronce') as nivel
    FROM clientes c WHERE c.id = ?
  `).get(req.params.id);
    if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' });

    const config = db.prepare('SELECT * FROM fidelizacion_config WHERE id = 1').get();
    const historial = db.prepare(`
    SELECT * FROM fidelizacion_puntos 
    WHERE cliente_id = ? ORDER BY created_at DESC LIMIT 20
  `).all(req.params.id);

    // Calcular nivel actual
    let nivel = 'bronce';
    if (config) {
        if (cliente.puntos_acumulados >= config.nivel_platino_puntos) nivel = 'platino';
        else if (cliente.puntos_acumulados >= config.nivel_oro_puntos) nivel = 'oro';
        else if (cliente.puntos_acumulados >= config.nivel_plata_puntos) nivel = 'plata';
    }

    // Siguiente nivel
    let puntosParaSiguiente = 0;
    let siguienteNivel = null;
    if (config) {
        if (nivel === 'bronce') { siguienteNivel = 'plata'; puntosParaSiguiente = config.nivel_plata_puntos - cliente.puntos_acumulados; }
        else if (nivel === 'plata') { siguienteNivel = 'oro'; puntosParaSiguiente = config.nivel_oro_puntos - cliente.puntos_acumulados; }
        else if (nivel === 'oro') { siguienteNivel = 'platino'; puntosParaSiguiente = config.nivel_platino_puntos - cliente.puntos_acumulados; }
    }

    res.json({
        ...cliente,
        nivel,
        historial,
        puede_canjear: config ? cliente.puntos_acumulados >= config.puntos_canjeables_min : false,
        valor_puntos: config ? Math.floor(cliente.puntos_acumulados * config.valor_punto * 100) / 100 : 0,
        siguiente_nivel: siguienteNivel,
        puntos_para_siguiente: Math.max(0, puntosParaSiguiente)
    });
});

// POST /api/fidelizacion/acumular — acumular puntos por compra
router.post('/acumular', (req, res) => {
    const db = getDb();
    const { cliente_id, monto, cuenta_id } = req.body;
    if (!cliente_id || !monto) return res.status(400).json({ error: 'cliente_id y monto requeridos' });

    const config = db.prepare('SELECT * FROM fidelizacion_config WHERE id = 1').get();
    if (!config || !config.activo) return res.json({ ok: false, mensaje: 'Programa de fidelización desactivado' });

    const puntos = Math.floor(monto * config.puntos_por_peso);
    if (puntos <= 0) return res.json({ ok: true, puntos_acumulados: 0 });

    const trx = db.transaction(() => {
        db.prepare('INSERT INTO fidelizacion_puntos (cliente_id, tipo, puntos, referencia, cuenta_id) VALUES (?, ?, ?, ?, ?)')
            .run(cliente_id, 'acumulado', puntos, `Compra $${monto}`, cuenta_id || null);

        db.prepare('UPDATE clientes SET puntos_acumulados = COALESCE(puntos_acumulados, 0) + ? WHERE id = ?')
            .run(puntos, cliente_id);

        // Recalcular nivel
        const cliente = db.prepare('SELECT puntos_acumulados FROM clientes WHERE id = ?').get(cliente_id);
        let nivel = 'bronce';
        if (cliente.puntos_acumulados >= config.nivel_platino_puntos) nivel = 'platino';
        else if (cliente.puntos_acumulados >= config.nivel_oro_puntos) nivel = 'oro';
        else if (cliente.puntos_acumulados >= config.nivel_plata_puntos) nivel = 'plata';

        db.prepare('UPDATE clientes SET nivel_fidelizacion = ? WHERE id = ?').run(nivel, cliente_id);
    });
    trx();

    res.json({ ok: true, puntos_acumulados: puntos, mensaje: `+${puntos} puntos acumulados` });
});

// POST /api/fidelizacion/canjear — canjear puntos por descuento
router.post('/canjear', (req, res) => {
    const db = getDb();
    const { cliente_id, puntos } = req.body;
    if (!cliente_id || !puntos) return res.status(400).json({ error: 'cliente_id y puntos requeridos' });

    const config = db.prepare('SELECT * FROM fidelizacion_config WHERE id = 1').get();
    const cliente = db.prepare('SELECT puntos_acumulados FROM clientes WHERE id = ?').get(cliente_id);

    if (!cliente) return res.status(404).json({ error: 'Cliente no encontrado' });
    if (cliente.puntos_acumulados < puntos) return res.status(400).json({ error: 'Puntos insuficientes' });
    if (puntos < config.puntos_canjeables_min) return res.status(400).json({ error: `Mínimo ${config.puntos_canjeables_min} puntos para canjear` });

    const descuento = Math.floor(puntos * config.valor_punto * 100) / 100;

    db.transaction(() => {
        db.prepare('INSERT INTO fidelizacion_puntos (cliente_id, tipo, puntos) VALUES (?, ?, ?)').run(cliente_id, 'canjeado', -puntos);
        db.prepare('UPDATE clientes SET puntos_acumulados = puntos_acumulados - ? WHERE id = ?').run(puntos, cliente_id);
    })();

    res.json({ ok: true, descuento, puntos_canjeados: puntos, mensaje: `Descuento de $${descuento} aplicado` });
});

// GET /api/fidelizacion/ranking — top clientes
router.get('/ranking', (req, res) => {
    const db = getDb();
    const ranking = db.prepare(`
    SELECT c.id, c.nombre, c.telefono, 
           COALESCE(c.puntos_acumulados, 0) as puntos,
           COALESCE(c.nivel_fidelizacion, 'bronce') as nivel,
           COUNT(DISTINCT cu.id) as total_visitas,
           COALESCE(SUM(cu.total), 0) as gasto_total
    FROM clientes c
    LEFT JOIN cuentas cu ON cu.cliente_id = c.id AND cu.estado = 'cobrada'
    GROUP BY c.id
    ORDER BY puntos DESC
    LIMIT 50
  `).all();
    res.json(ranking);
});

export default router;
