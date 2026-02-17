import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// ==========================================
// COSTEO AUTOMÁTICO (migrado de COSTEA.COB)
// ==========================================

// GET /api/costeo/productos — Costo integrado de cada producto con receta
router.get('/productos', (req, res) => {
    const db = getDb();
    const { grupo_id, tipo } = req.query;

    let sql = `
    SELECT p.id, p.clave, p.descripcion, p.grupo_id, g.nombre as grupo_nombre,
           p.tipo, p.precio_venta, p.costo_unitario, p.costo_integrado,
           p.porciones,
           CASE WHEN p.precio_venta > 0
             THEN ROUND((p.costo_integrado / p.precio_venta) * 100, 2)
             ELSE 0 END as food_cost_pct,
           CASE WHEN p.precio_venta > 0
             THEN ROUND(p.precio_venta - p.costo_integrado, 2)
             ELSE 0 END as margen,
           CASE WHEN p.precio_venta > 0
             THEN ROUND(((p.precio_venta - p.costo_integrado) / p.precio_venta) * 100, 2)
             ELSE 0 END as margen_pct,
           (SELECT COUNT(*) FROM recetas r WHERE r.producto_id = p.id) as num_ingredientes
    FROM productos p
    LEFT JOIN grupos g ON p.grupo_id = g.id
    WHERE p.activo = 1
  `;
    const params = [];
    if (grupo_id) { sql += ' AND p.grupo_id = ?'; params.push(grupo_id); }
    if (tipo) { sql += ' AND p.tipo = ?'; params.push(tipo); }
    sql += ' ORDER BY food_cost_pct DESC';

    const productos = db.prepare(sql).all(...params);

    // Calcular totales globales
    const resumen = db.prepare(`
    SELECT
      COUNT(*) as total_productos,
      ROUND(AVG(CASE WHEN precio_venta > 0 THEN (costo_integrado / precio_venta) * 100 ELSE NULL END), 2) as food_cost_promedio,
      ROUND(SUM(costo_integrado), 2) as costo_total_catalogo,
      SUM(CASE WHEN costo_integrado = 0 AND tipo IN ('subproducto','terminado') THEN 1 ELSE 0 END) as sin_costeo
    FROM productos WHERE activo = 1
  `).get();

    res.json({ productos, resumen });
});

// POST /api/costeo/recalcular — Recalcular costos de TODOS los productos
router.post('/recalcular', (req, res) => {
    const db = getDb();
    const productos = db.prepare(
        "SELECT id FROM productos WHERE activo = 1 AND tipo IN ('subproducto','terminado')"
    ).all();

    const update = db.prepare(`
    UPDATE productos SET costo_integrado = (
      SELECT COALESCE(SUM(r.cantidad * pi.costo_unitario), 0)
      FROM recetas r JOIN productos pi ON r.insumo_id = pi.id
      WHERE r.producto_id = productos.id
    ) WHERE id = ?
  `);

    const trx = db.transaction(() => {
        let count = 0;
        for (const p of productos) {
            update.run(p.id);
            count++;
        }
        return count;
    });

    const actualizados = trx();
    res.json({ ok: true, productos_actualizados: actualizados });
});

// ==========================================
// FOOD COST GLOBAL (migrado de COSTEO.COB)
// ==========================================

// GET /api/costeo/food-cost?desde=&hasta= — Food cost real por período
router.get('/food-cost', (req, res) => {
    const db = getDb();
    const { desde, hasta } = req.query;
    const hoy = new Date().toISOString().slice(0, 10);
    const fechaDesde = desde || hoy;
    const fechaHasta = hasta || hoy;

    // Ventas por producto en el período
    const ventas = db.prepare(`
    SELECT pr.id, pr.clave, pr.descripcion, pr.costo_integrado, pr.precio_venta,
           SUM(co.cantidad) as cantidad_vendida,
           SUM(co.importe) as ingreso_total,
           ROUND(SUM(co.cantidad) * pr.costo_integrado, 2) as costo_total,
           CASE WHEN SUM(co.importe) > 0
             THEN ROUND((SUM(co.cantidad) * pr.costo_integrado / SUM(co.importe)) * 100, 2)
             ELSE 0 END as food_cost_pct
    FROM consumos co
    JOIN productos pr ON co.producto_id = pr.id
    JOIN cuentas cu ON co.cuenta_id = cu.id
    WHERE co.estado = 'activo' AND cu.estado = 'cobrada'
      AND date(cu.cerrada_en) >= ? AND date(cu.cerrada_en) <= ?
    GROUP BY co.producto_id
    ORDER BY costo_total DESC
  `).all(fechaDesde, fechaHasta);

    const totales = ventas.reduce((acc, v) => {
        acc.ingreso += v.ingreso_total;
        acc.costo += v.costo_total;
        return acc;
    }, { ingreso: 0, costo: 0 });

    totales.food_cost_pct = totales.ingreso > 0
        ? Math.round((totales.costo / totales.ingreso) * 10000) / 100
        : 0;
    totales.margen = Math.round((totales.ingreso - totales.costo) * 100) / 100;

    res.json({ desde: fechaDesde, hasta: fechaHasta, ventas, totales });
});

// ==========================================
// DESVIACIONES (migrado de DESVIA.COB)
// ==========================================

// GET /api/costeo/desviaciones?desde=&hasta= — Consumo teórico vs real
router.get('/desviaciones', (req, res) => {
    const db = getDb();
    const { desde, hasta, almacen_id } = req.query;
    const hoy = new Date().toISOString().slice(0, 10);
    const fechaDesde = desde || hoy;
    const fechaHasta = hasta || hoy;
    const almacen = almacen_id || 1;

    // 1. Consumo TEÓRICO: basado en ventas × recetas
    const teorico = db.prepare(`
    SELECT r.insumo_id, pi.clave, pi.descripcion as insumo_nombre, pi.unidad,
           SUM(co.cantidad * r.cantidad) as consumo_teorico,
           ROUND(SUM(co.cantidad * r.cantidad) * pi.costo_unitario, 2) as costo_teorico
    FROM consumos co
    JOIN cuentas cu ON co.cuenta_id = cu.id
    JOIN recetas r ON r.producto_id = co.producto_id
    JOIN productos pi ON r.insumo_id = pi.id
    WHERE co.estado = 'activo' AND cu.estado = 'cobrada'
      AND date(cu.cerrada_en) >= ? AND date(cu.cerrada_en) <= ?
    GROUP BY r.insumo_id
    ORDER BY costo_teorico DESC
  `).all(fechaDesde, fechaHasta);

    // 2. Consumo REAL: basado en movimientos de inventario (salidas)
    const real = db.prepare(`
    SELECT producto_id as insumo_id,
           SUM(cantidad) as consumo_real,
           ROUND(SUM(cantidad * costo_unitario), 2) as costo_real
    FROM movimientos_inventario
    WHERE tipo IN ('salida_venta','salida_desperdicio','salida_copeo')
      AND almacen_id = ?
      AND date(fecha) >= ? AND date(fecha) <= ?
    GROUP BY producto_id
  `).all(almacen, fechaDesde, fechaHasta);

    // Merge
    const realMap = new Map(real.map(r => [r.insumo_id, r]));
    const desviaciones = teorico.map(t => {
        const r = realMap.get(t.insumo_id) || { consumo_real: 0, costo_real: 0 };
        const desvQty = r.consumo_real - t.consumo_teorico;
        const desvCosto = r.costo_real - t.costo_teorico;
        const desvPct = t.consumo_teorico > 0
            ? Math.round((desvQty / t.consumo_teorico) * 10000) / 100
            : 0;
        return {
            ...t,
            consumo_real: r.consumo_real,
            costo_real: r.costo_real,
            desviacion_qty: Math.round(desvQty * 1000) / 1000,
            desviacion_costo: Math.round(desvCosto * 100) / 100,
            desviacion_pct: desvPct,
            alerta: Math.abs(desvPct) > 10 ? (desvPct > 0 ? '🔴 Exceso' : '🟡 Faltante') : '🟢 OK'
        };
    });

    const resumen = {
        costo_teorico_total: desviaciones.reduce((s, d) => s + d.costo_teorico, 0),
        costo_real_total: desviaciones.reduce((s, d) => s + d.costo_real, 0),
        desviacion_total: desviaciones.reduce((s, d) => s + d.desviacion_costo, 0),
        items_con_alerta: desviaciones.filter(d => d.alerta !== '🟢 OK').length
    };

    res.json({ desde: fechaDesde, hasta: fechaHasta, desviaciones, resumen });
});

// ==========================================
// EXPLOSIÓN DE MATERIA PRIMA (migrado de EXPLO*.COB)
// ==========================================

// POST /api/costeo/explosion — Calcular insumos necesarios para producir N unidades
router.post('/explosion', (req, res) => {
    const db = getDb();
    const { items } = req.body;
    // items: [{ producto_id, cantidad }, ...]

    if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Envía un array de {producto_id, cantidad}' });
    }

    const getReceta = db.prepare(`
    SELECT r.insumo_id, pi.clave, pi.descripcion as insumo_nombre, pi.unidad,
           pi.costo_unitario, r.cantidad as cantidad_por_unidad
    FROM recetas r
    JOIN productos pi ON r.insumo_id = pi.id
    WHERE r.producto_id = ?
  `);

    const getExistencia = db.prepare(`
    SELECT COALESCE(SUM(cantidad), 0) as stock
    FROM existencias WHERE producto_id = ?
  `);

    const insumosTotales = new Map();

    for (const item of items) {
        const receta = getReceta.all(item.producto_id);
        for (const ing of receta) {
            const key = ing.insumo_id;
            const necesario = ing.cantidad_por_unidad * item.cantidad;
            if (insumosTotales.has(key)) {
                const prev = insumosTotales.get(key);
                prev.cantidad_necesaria += necesario;
                prev.costo_total += necesario * ing.costo_unitario;
            } else {
                insumosTotales.set(key, {
                    insumo_id: ing.insumo_id,
                    clave: ing.clave,
                    nombre: ing.insumo_nombre,
                    unidad: ing.unidad,
                    costo_unitario: ing.costo_unitario,
                    cantidad_necesaria: necesario,
                    costo_total: necesario * ing.costo_unitario
                });
            }
        }
    }

    // Add stock info
    const resultado = Array.from(insumosTotales.values()).map(ins => {
        const stock = getExistencia.get(ins.insumo_id);
        const faltante = Math.max(0, ins.cantidad_necesaria - stock.stock);
        return {
            ...ins,
            cantidad_necesaria: Math.round(ins.cantidad_necesaria * 1000) / 1000,
            costo_total: Math.round(ins.costo_total * 100) / 100,
            stock_actual: stock.stock,
            faltante: Math.round(faltante * 1000) / 1000,
            comprar: faltante > 0
        };
    });

    resultado.sort((a, b) => b.costo_total - a.costo_total);

    const resumen = {
        total_insumos: resultado.length,
        costo_total: resultado.reduce((s, r) => s + r.costo_total, 0),
        items_a_comprar: resultado.filter(r => r.comprar).length,
        costo_compras: resultado.filter(r => r.comprar).reduce((s, r) => s + (r.faltante * r.costo_unitario), 0)
    };

    res.json({ explosion: resultado, resumen });
});

export default router;
