import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// ==========================================
// DISPONIBILIDAD — calcula stock disponible por receta
// ==========================================

// GET /api/stock-control/disponibilidad — stock real con porciones disponibles
router.get('/disponibilidad', (req, res) => {
    const db = getDb();
    const { grupo_id, solo_agotados } = req.query;

    let sql = `
    SELECT p.id, p.clave, p.descripcion, p.tipo, p.precio_venta,
           p.suspendido_86, p.suspendido_86_motivo, p.suspendido_86_por,
           p.nivel_minimo_critico, p.bloquear_sin_stock, p.porciones,
           g.nombre as grupo_nombre
    FROM productos p
    LEFT JOIN grupos g ON p.grupo_id = g.id
    WHERE p.activo = 1 AND p.tipo = 'terminado'
  `;
    const params = [];
    if (grupo_id) { sql += ' AND p.grupo_id = ?'; params.push(grupo_id); }
    sql += ' ORDER BY p.descripcion';

    const productos = db.prepare(sql).all(...params);

    // Para cada producto, calcula porciones disponibles basado en receta
    const result = productos.map(p => {
        const receta = db.prepare(
            'SELECT r.insumo_id, r.cantidad, p2.descripcion as insumo_nombre, p2.unidad FROM recetas r JOIN productos p2 ON r.insumo_id = p2.id WHERE r.producto_id = ?'
        ).all(p.id);

        if (receta.length === 0) {
            return { ...p, porciones_disponibles: null, ingrediente_limitante: null, sin_receta: true };
        }

        let porcionesDisponibles = Infinity;
        let ingredienteLimitante = null;

        for (const ing of receta) {
            const existencia = db.prepare(
                'SELECT COALESCE(SUM(cantidad), 0) as stock FROM existencias WHERE producto_id = ?'
            ).get(ing.insumo_id);

            const porcionesPorIng = ing.cantidad > 0 ? Math.floor(existencia.stock / ing.cantidad) : Infinity;
            if (porcionesPorIng < porcionesDisponibles) {
                porcionesDisponibles = porcionesPorIng;
                ingredienteLimitante = {
                    nombre: ing.insumo_nombre,
                    stock: existencia.stock,
                    necesario_por_porcion: ing.cantidad,
                    unidad: ing.unidad
                };
            }
        }

        const estado = p.suspendido_86 ? '86' :
            porcionesDisponibles === 0 ? 'agotado' :
                porcionesDisponibles <= (p.nivel_minimo_critico || 5) ? 'critico' : 'disponible';

        return {
            ...p,
            porciones_disponibles: porcionesDisponibles === Infinity ? null : porcionesDisponibles,
            ingrediente_limitante: ingredienteLimitante,
            estado_stock: estado,
            num_ingredientes: receta.length
        };
    });

    if (solo_agotados === '1') {
        return res.json(result.filter(p => p.estado_stock !== 'disponible'));
    }

    const resumen = {
        total: result.length,
        disponibles: result.filter(p => p.estado_stock === 'disponible').length,
        criticos: result.filter(p => p.estado_stock === 'critico').length,
        agotados: result.filter(p => p.estado_stock === 'agotado').length,
        suspendidos_86: result.filter(p => p.estado_stock === '86').length,
    };

    res.json({ productos: result, resumen });
});

// ==========================================
// VERIFICAR STOCK ANTES DE VENTA — Hard Stop
// ==========================================

// POST /api/stock-control/verificar — check si un producto puede venderse
router.post('/verificar', (req, res) => {
    const db = getDb();
    const { producto_id, cantidad, gerente_clave } = req.body;

    const producto = db.prepare('SELECT * FROM productos WHERE id = ? AND activo = 1').get(producto_id);
    if (!producto) return res.status(404).json({ error: 'Producto no encontrado', puede_vender: false });

    // Check si está suspendido (86)
    if (producto.suspendido_86) {
        // Registrar venta perdida
        db.prepare('INSERT INTO ventas_perdidas (producto_id, cantidad_solicitada, motivo) VALUES (?, ?, ?)').run(producto_id, cantidad, 'suspendido_86');
        return res.json({
            puede_vender: false,
            motivo: 'suspendido_86',
            mensaje: `${producto.descripcion} está marcado como 86 (agotado): ${producto.suspendido_86_motivo || 'Sin motivo'}`
        });
    }

    // Si no es producto terminado o no tiene receta, permitir
    if (producto.tipo !== 'terminado') return res.json({ puede_vender: true });

    const receta = db.prepare('SELECT insumo_id, cantidad FROM recetas WHERE producto_id = ?').all(producto_id);
    if (receta.length === 0) return res.json({ puede_vender: true, sin_receta: true });

    // Verificar stock de cada ingrediente
    const faltantes = [];
    for (const ing of receta) {
        const stock = db.prepare('SELECT COALESCE(SUM(cantidad), 0) as stock FROM existencias WHERE producto_id = ?').get(ing.insumo_id);
        const necesario = ing.cantidad * (cantidad || 1);
        if (stock.stock < necesario) {
            const prod = db.prepare('SELECT descripcion, unidad FROM productos WHERE id = ?').get(ing.insumo_id);
            faltantes.push({
                insumo: prod?.descripcion,
                stock_actual: stock.stock,
                necesario,
                faltante: necesario - stock.stock,
                unidad: prod?.unidad
            });
        }
    }

    if (faltantes.length > 0) {
        // ¿Tiene autorización de gerente para sobregiro?
        if (gerente_clave) {
            const gerente = db.prepare("SELECT * FROM personal WHERE codigo = ? AND activo = 1 AND (puesto = 'gerente' OR nivel_acceso >= 3)").get(gerente_clave);
            if (gerente) {
                // Registrar sobregiro autorizado
                db.prepare('INSERT INTO sobregiros_autorizados (producto_id, cantidad, autorizado_por) VALUES (?, ?, ?)').run(producto_id, cantidad, gerente.nombre);
                return res.json({
                    puede_vender: true,
                    sobregiro: true,
                    autorizado_por: gerente.nombre,
                    faltantes
                });
            }
            return res.json({ puede_vender: false, motivo: 'clave_invalida', mensaje: 'Clave de gerente no válida' });
        }

        // Registrar venta perdida
        db.prepare('INSERT INTO ventas_perdidas (producto_id, cantidad_solicitada, motivo) VALUES (?, ?, ?)').run(producto_id, cantidad, 'sin_stock');

        // Si el producto está configurado para bloquear sin stock
        if (producto.bloquear_sin_stock) {
            return res.json({
                puede_vender: false,
                motivo: 'sin_stock',
                mensaje: `Stock insuficiente para ${producto.descripcion}`,
                faltantes,
                requiere_autorizacion: true
            });
        }

        // Warning pero permite (soft stop)
        return res.json({
            puede_vender: true,
            warning: true,
            mensaje: `⚠️ Stock bajo para ${producto.descripcion}`,
            faltantes
        });
    }

    res.json({ puede_vender: true });
});

// ==========================================
// PLATOS 86 — marcar/desmarcar productos
// ==========================================

// POST /api/stock-control/86 — marcar producto como 86 (agotado)
router.post('/86', (req, res) => {
    const db = getDb();
    const { producto_id, motivo, responsable } = req.body;

    db.prepare(`
    UPDATE productos SET suspendido_86 = 1, suspendido_86_motivo = ?, 
    suspendido_86_por = ?, suspendido_86_en = datetime('now','localtime')
    WHERE id = ?
  `).run(motivo || 'Agotado', responsable || 'Sistema', producto_id);

    // Crear alerta y auditoría
    db.prepare(`INSERT INTO alertas_stock (producto_id, tipo, stock_actual, nivel_critico) VALUES (?, '86_manual', 0, 0)`).run(producto_id);
    db.prepare(`INSERT INTO auditoria (tipo, entidad, entidad_id, descripcion) VALUES ('86', 'producto', ?, ?)`).run(producto_id, `Producto marcado 86: ${motivo || 'Agotado'}`);

    // Notificar via notificaciones (WebSocket lo recogerá)
    const prod = db.prepare('SELECT descripcion FROM productos WHERE id = ?').get(producto_id);
    db.prepare(`INSERT INTO notificaciones (destinatario_tipo, titulo, mensaje, tipo) VALUES ('cocina', ?, ?, 'alerta')`)
        .run(`🚫 PLATO 86: ${prod?.descripcion}`, motivo || 'Agotado — No vender');

    res.json({ ok: true, mensaje: `${prod?.descripcion} marcado como 86` });
});

// DELETE /api/stock-control/86/:producto_id — desmarcar 86
router.delete('/86/:producto_id', (req, res) => {
    const db = getDb();
    db.prepare('UPDATE productos SET suspendido_86 = 0, suspendido_86_motivo = NULL, suspendido_86_por = NULL WHERE id = ?').run(req.params.producto_id);
    db.prepare(`INSERT INTO auditoria (tipo, entidad, entidad_id, descripcion) VALUES ('86_restaurado', 'producto', ?, 'Producto restaurado de 86')`).run(req.params.producto_id);
    const prod = db.prepare('SELECT descripcion FROM productos WHERE id = ?').get(req.params.producto_id);
    res.json({ ok: true, mensaje: `${prod?.descripcion} restaurado a disponible` });
});

// GET /api/stock-control/86 — listar productos en 86
router.get('/86', (req, res) => {
    const db = getDb();
    const items = db.prepare(`
    SELECT p.id, p.clave, p.descripcion, p.grupo_id, g.nombre as grupo_nombre,
           p.suspendido_86_motivo, p.suspendido_86_por, p.suspendido_86_en
    FROM productos p 
    LEFT JOIN grupos g ON p.grupo_id = g.id
    WHERE p.suspendido_86 = 1 AND p.activo = 1
    ORDER BY p.suspendido_86_en DESC
  `).all();
    res.json(items);
});

// ==========================================
// VENTAS PERDIDAS — análisis
// ==========================================

// GET /api/stock-control/ventas-perdidas
router.get('/ventas-perdidas', (req, res) => {
    const db = getDb();
    const { desde, hasta, limit } = req.query;
    const hoy = new Date().toISOString().slice(0, 10);

    let sql = `
    SELECT vp.*, p.descripcion as producto_nombre, p.clave, p.precio_venta,
           (vp.cantidad_solicitada * p.precio_venta) as ingreso_perdido
    FROM ventas_perdidas vp
    JOIN productos p ON vp.producto_id = p.id
    WHERE date(vp.created_at) BETWEEN ? AND ?
    ORDER BY vp.created_at DESC
  `;
    const result = db.prepare(sql).all(desde || hoy, hasta || hoy);

    // Resumen agrupado por producto
    const porProducto = {};
    for (const vp of result) {
        if (!porProducto[vp.producto_id]) {
            porProducto[vp.producto_id] = {
                producto: vp.producto_nombre, clave: vp.clave,
                intentos: 0, cantidad_total: 0, ingreso_perdido: 0
            };
        }
        porProducto[vp.producto_id].intentos++;
        porProducto[vp.producto_id].cantidad_total += vp.cantidad_solicitada;
        porProducto[vp.producto_id].ingreso_perdido += vp.ingreso_perdido;
    }

    const ranking = Object.values(porProducto).sort((a, b) => b.ingreso_perdido - a.ingreso_perdido);
    const totalPerdido = result.reduce((sum, vp) => sum + (vp.ingreso_perdido || 0), 0);

    res.json({
        detalle: result.slice(0, parseInt(limit) || 100),
        ranking,
        totales: {
            total_intentos: result.length,
            ingreso_total_perdido: Math.round(totalPerdido * 100) / 100,
            productos_afectados: ranking.length
        }
    });
});

// ==========================================
// ALERTAS DE STOCK — bajo stock
// ==========================================

// GET /api/stock-control/alertas
router.get('/alertas', (req, res) => {
    const db = getDb();
    const { solo_pendientes } = req.query;

    let sql = `
    SELECT a.*, p.descripcion as producto_nombre, p.clave
    FROM alertas_stock a
    JOIN productos p ON a.producto_id = p.id
  `;
    if (solo_pendientes === '1') sql += ' WHERE a.atendida = 0';
    sql += ' ORDER BY a.created_at DESC LIMIT 100';
    res.json(db.prepare(sql).all());
});

// POST /api/stock-control/scan-alertas — escanear productos con bajo stock y generar alertas
router.post('/scan-alertas', (req, res) => {
    const db = getDb();

    // Buscar productos terminados con stock bajo nivel crítico
    const productos = db.prepare(`
    SELECT p.id, p.descripcion, p.nivel_minimo_critico, p.clave
    FROM productos p WHERE p.activo = 1 AND p.tipo = 'terminado'
  `).all();

    let alertasGeneradas = 0;

    for (const prod of productos) {
        const receta = db.prepare('SELECT insumo_id, cantidad FROM recetas WHERE producto_id = ?').all(prod.id);
        if (receta.length === 0) continue;

        let porcionesDisponibles = Infinity;
        for (const ing of receta) {
            const stock = db.prepare('SELECT COALESCE(SUM(cantidad), 0) as stock FROM existencias WHERE producto_id = ?').get(ing.insumo_id);
            const porciones = ing.cantidad > 0 ? Math.floor(stock.stock / ing.cantidad) : Infinity;
            porcionesDisponibles = Math.min(porcionesDisponibles, porciones);
        }

        if (porcionesDisponibles !== Infinity && porcionesDisponibles <= (prod.nivel_minimo_critico || 5)) {
            // Solo crear si no hay alerta reciente (últimas 2 horas)
            const yaExiste = db.prepare(`
        SELECT id FROM alertas_stock 
        WHERE producto_id = ? AND atendida = 0 AND created_at > datetime('now','localtime','-2 hours')
      `).get(prod.id);

            if (!yaExiste) {
                db.prepare('INSERT INTO alertas_stock (producto_id, tipo, stock_actual, nivel_critico) VALUES (?, ?, ?, ?)').run(prod.id, porcionesDisponibles === 0 ? 'agotado' : 'bajo_stock', porcionesDisponibles, prod.nivel_minimo_critico || 5);

                db.prepare(`INSERT INTO notificaciones (destinatario_tipo, titulo, mensaje, tipo) VALUES ('cocina', ?, ?, 'alerta')`)
                    .run(`⚠️ Stock bajo: ${prod.descripcion}`, `Quedan ${porcionesDisponibles} porciones`);

                alertasGeneradas++;
            }
        }
    }

    res.json({ ok: true, alertas_generadas: alertasGeneradas });
});

// ==========================================
// SOBREGIROS — historial
// ==========================================
router.get('/sobregiros', (req, res) => {
    const db = getDb();
    const { desde, hasta } = req.query;
    const hoy = new Date().toISOString().slice(0, 10);
    const items = db.prepare(`
    SELECT s.*, p.descripcion as producto_nombre, p.clave
    FROM sobregiros_autorizados s
    JOIN productos p ON s.producto_id = p.id
    WHERE date(s.created_at) BETWEEN ? AND ?
    ORDER BY s.created_at DESC
  `).all(desde || hoy, hasta || hoy);
    res.json(items);
});

// ==========================================
// MENÚ DINÁMICO — para client-app (oculta agotados)
// ==========================================
router.get('/menu-disponible', (req, res) => {
    const db = getDb();
    const productos = db.prepare(`
    SELECT p.id, p.clave, p.descripcion, p.precio_venta, p.grupo_id, 
           g.nombre as grupo_nombre, p.area_produccion
    FROM productos p
    LEFT JOIN grupos g ON p.grupo_id = g.id
    WHERE p.activo = 1 AND p.tipo = 'terminado' AND p.suspendido_86 = 0
    ORDER BY g.nombre, p.descripcion
  `).all();

    // Filtrar por disponibilidad de stock
    const disponibles = productos.filter(p => {
        const receta = db.prepare('SELECT insumo_id, cantidad FROM recetas WHERE producto_id = ?').all(p.id);
        if (receta.length === 0) return true;
        for (const ing of receta) {
            const stock = db.prepare('SELECT COALESCE(SUM(cantidad), 0) as stock FROM existencias WHERE producto_id = ?').get(ing.insumo_id);
            if (stock.stock < ing.cantidad) return false;
        }
        return true;
    });

    // Agrupar por grupo
    const menu = {};
    for (const p of disponibles) {
        const grupo = p.grupo_nombre || 'Otros';
        if (!menu[grupo]) menu[grupo] = [];
        menu[grupo].push({ id: p.id, clave: p.clave, nombre: p.descripcion, precio: p.precio_venta });
    }

    res.json({ menu, total_disponibles: disponibles.length, total_catalogo: productos.length });
});

export default router;
