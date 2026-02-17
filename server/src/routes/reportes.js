import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// ==========================================
// VENTAS DEL DÍA
// ==========================================
router.get('/ventas-dia', (req, res) => {
  const db = getDb();
  const { fecha } = req.query;
  const dia = fecha || new Date().toISOString().slice(0, 10);
  const ventas = db.prepare(`
    SELECT c.id, c.folio, m.numero as mesa, p.nombre as mesero, c.personas,
           c.subtotal, c.iva, c.total, c.propina, fp.nombre as forma_pago,
           c.abierta_en, c.cerrada_en
    FROM cuentas c
    LEFT JOIN mesas m ON c.mesa_id = m.id
    LEFT JOIN personal p ON c.mesero_id = p.id
    LEFT JOIN formas_pago fp ON c.forma_pago_id = fp.id
    WHERE c.estado = 'cobrada' AND date(c.cerrada_en) = ?
    ORDER BY c.cerrada_en
  `).all(dia);

  const totales = db.prepare(`
    SELECT COUNT(*) as num_cuentas, COALESCE(SUM(total), 0) as total_ventas,
           COALESCE(SUM(propina), 0) as total_propinas, COALESCE(SUM(personas), 0) as total_personas,
           CASE WHEN COUNT(*) > 0 THEN ROUND(SUM(total) / COUNT(*), 2) ELSE 0 END as ticket_promedio
    FROM cuentas WHERE estado = 'cobrada' AND date(cerrada_en) = ?
  `).get(dia);

  res.json({ fecha: dia, ventas, totales });
});

// ==========================================
// VENTAS POR MESERO
// ==========================================
router.get('/ventas-mesero', (req, res) => {
  const db = getDb();
  const { fecha } = req.query;
  const dia = fecha || new Date().toISOString().slice(0, 10);
  const rows = db.prepare(`
    SELECT p.nombre as mesero, COUNT(*) as cuentas, SUM(c.total) as total_ventas,
           SUM(c.propina) as total_propinas, SUM(c.personas) as personas,
           ROUND(SUM(c.total) / COUNT(*), 2) as ticket_promedio
    FROM cuentas c JOIN personal p ON c.mesero_id = p.id
    WHERE c.estado = 'cobrada' AND date(c.cerrada_en) = ?
    GROUP BY c.mesero_id ORDER BY total_ventas DESC
  `).all(dia);
  res.json(rows);
});

// ==========================================
// VENTAS POR PRODUCTO
// ==========================================
router.get('/ventas-producto', (req, res) => {
  const db = getDb();
  const { desde, hasta } = req.query;
  let sql = `
    SELECT pr.id, pr.clave, pr.descripcion, pr.costo_integrado, pr.precio_venta,
           SUM(co.cantidad) as cantidad_vendida,
           SUM(co.importe) as importe_total,
           COUNT(DISTINCT co.cuenta_id) as en_cuentas,
           ROUND(SUM(co.cantidad) * pr.costo_integrado, 2) as costo_total,
           CASE WHEN SUM(co.importe) > 0
             THEN ROUND((SUM(co.cantidad) * pr.costo_integrado / SUM(co.importe)) * 100, 2)
             ELSE 0 END as food_cost_pct
    FROM consumos co
    JOIN productos pr ON co.producto_id = pr.id
    JOIN cuentas cu ON co.cuenta_id = cu.id
    WHERE co.estado = 'activo' AND cu.estado = 'cobrada'
  `;
  const params = [];
  if (desde) { sql += ' AND date(cu.cerrada_en) >= ?'; params.push(desde); }
  if (hasta) { sql += ' AND date(cu.cerrada_en) <= ?'; params.push(hasta); }
  sql += ' GROUP BY co.producto_id ORDER BY importe_total DESC';
  res.json(db.prepare(sql).all(...params));
});

// ==========================================
// CANCELACIONES
// ==========================================
router.get('/cancelaciones', (req, res) => {
  const db = getDb();
  const rows = db.prepare(`
    SELECT a.*, c.total, m.numero as mesa
    FROM auditoria a
    LEFT JOIN cuentas c ON a.entidad = 'cuenta' AND a.entidad_id = c.id
    LEFT JOIN mesas m ON c.mesa_id = m.id
    WHERE a.tipo LIKE '%cancelacion%'
    ORDER BY a.fecha DESC LIMIT 100
  `).all();
  res.json(rows);
});

// ==========================================
// CORTE DE CAJA
// ==========================================
router.get('/corte-caja', (req, res) => {
  const db = getDb();
  const { fecha } = req.query;
  const dia = fecha || new Date().toISOString().slice(0, 10);

  const totales = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN fp.codigo = 'EF' THEN c.total ELSE 0 END), 0) as efectivo,
      COALESCE(SUM(CASE WHEN fp.codigo IN ('F3','F4') THEN c.total ELSE 0 END), 0) as tarjeta,
      COALESCE(SUM(CASE WHEN fp.codigo = 'CX' THEN c.total ELSE 0 END), 0) as cxc,
      COALESCE(SUM(c.total), 0) as total,
      COALESCE(SUM(c.propina), 0) as propinas,
      COUNT(*) as num_cuentas,
      CASE WHEN COUNT(*) > 0 THEN ROUND(SUM(c.total) / COUNT(*), 2) ELSE 0 END as ticket_promedio
    FROM cuentas c LEFT JOIN formas_pago fp ON c.forma_pago_id = fp.id
    WHERE c.estado = 'cobrada' AND date(c.cerrada_en) = ?
  `).get(dia);

  const cancelaciones = db.prepare(`
    SELECT COALESCE(SUM(total), 0) as total_cancelado, COUNT(*) as num
    FROM cuentas WHERE estado = 'cancelada' AND date(abierta_en) = ?
  `).get(dia);

  res.json({ fecha: dia, ...totales, cancelaciones });
});

// ==========================================
// COMPARATIVO DE VENTAS (migrado de COMPAR.COB)
// ==========================================
router.get('/comparativo', (req, res) => {
  const db = getDb();
  const { periodo1_desde, periodo1_hasta, periodo2_desde, periodo2_hasta } = req.query;

  if (!periodo1_desde || !periodo1_hasta || !periodo2_desde || !periodo2_hasta) {
    return res.status(400).json({ error: 'Requiere periodo1_desde, periodo1_hasta, periodo2_desde, periodo2_hasta' });
  }

  const getVentas = (desde, hasta) => {
    const totales = db.prepare(`
      SELECT COUNT(*) as cuentas, COALESCE(SUM(total), 0) as ventas,
             COALESCE(SUM(propina), 0) as propinas, COALESCE(SUM(personas), 0) as personas,
             CASE WHEN COUNT(*) > 0 THEN ROUND(SUM(total) / COUNT(*), 2) ELSE 0 END as ticket_promedio
      FROM cuentas WHERE estado = 'cobrada'
        AND date(cerrada_en) >= ? AND date(cerrada_en) <= ?
    `).get(desde, hasta);

    const porProducto = db.prepare(`
      SELECT pr.clave, pr.descripcion, SUM(co.cantidad) as cantidad, SUM(co.importe) as importe
      FROM consumos co
      JOIN productos pr ON co.producto_id = pr.id
      JOIN cuentas cu ON co.cuenta_id = cu.id
      WHERE co.estado = 'activo' AND cu.estado = 'cobrada'
        AND date(cu.cerrada_en) >= ? AND date(cu.cerrada_en) <= ?
      GROUP BY co.producto_id ORDER BY importe DESC LIMIT 20
    `).all(desde, hasta);

    const porMesero = db.prepare(`
      SELECT p.nombre, COUNT(*) as cuentas, SUM(c.total) as ventas
      FROM cuentas c JOIN personal p ON c.mesero_id = p.id
      WHERE c.estado = 'cobrada'
        AND date(c.cerrada_en) >= ? AND date(c.cerrada_en) <= ?
      GROUP BY c.mesero_id ORDER BY ventas DESC
    `).all(desde, hasta);

    return { totales, porProducto, porMesero };
  };

  const p1 = getVentas(periodo1_desde, periodo1_hasta);
  const p2 = getVentas(periodo2_desde, periodo2_hasta);

  const diff = {
    ventas: p2.totales.ventas - p1.totales.ventas,
    ventas_pct: p1.totales.ventas > 0
      ? Math.round(((p2.totales.ventas - p1.totales.ventas) / p1.totales.ventas) * 10000) / 100
      : 0,
    cuentas: p2.totales.cuentas - p1.totales.cuentas,
    ticket_promedio: Math.round((p2.totales.ticket_promedio - p1.totales.ticket_promedio) * 100) / 100,
    personas: p2.totales.personas - p1.totales.personas
  };

  res.json({
    periodo1: { desde: periodo1_desde, hasta: periodo1_hasta, ...p1 },
    periodo2: { desde: periodo2_desde, hasta: periodo2_hasta, ...p2 },
    diferencia: diff
  });
});

// ==========================================
// RENDIMIENTO POR MESERO (migrado de RENDIM.COB)
// ==========================================
router.get('/rendimiento-meseros', (req, res) => {
  const db = getDb();
  const { desde, hasta } = req.query;
  const hoy = new Date().toISOString().slice(0, 10);
  const fechaDesde = desde || hoy;
  const fechaHasta = hasta || hoy;

  const meseros = db.prepare(`
    SELECT p.id, p.nombre, p.puesto,
           COUNT(c.id) as total_cuentas,
           COALESCE(SUM(c.total), 0) as total_ventas,
           COALESCE(SUM(c.propina), 0) as total_propinas,
           COALESCE(SUM(c.personas), 0) as total_personas,
           CASE WHEN COUNT(c.id) > 0 THEN ROUND(SUM(c.total) / COUNT(c.id), 2) ELSE 0 END as ticket_promedio,
           CASE WHEN SUM(c.personas) > 0 THEN ROUND(SUM(c.total) / SUM(c.personas), 2) ELSE 0 END as consumo_per_capita,
           CASE WHEN SUM(c.total) > 0 THEN ROUND((SUM(c.propina) / SUM(c.total)) * 100, 2) ELSE 0 END as propina_pct
    FROM personal p
    LEFT JOIN cuentas c ON c.mesero_id = p.id AND c.estado = 'cobrada'
      AND date(c.cerrada_en) >= ? AND date(c.cerrada_en) <= ?
    WHERE p.activo = 1 AND p.puesto = 'mesero'
    GROUP BY p.id
    ORDER BY total_ventas DESC
  `).all(fechaDesde, fechaHasta);

  res.json({ desde: fechaDesde, hasta: fechaHasta, meseros });
});

// ==========================================
// TOP PRODUCTOS CON MARGEN
// ==========================================
router.get('/top-productos', (req, res) => {
  const db = getDb();
  const { desde, hasta, limit } = req.query;
  const hoy = new Date().toISOString().slice(0, 10);
  const n = parseInt(limit) || 20;

  let sql = `
    SELECT pr.clave, pr.descripcion, pr.precio_venta, pr.costo_integrado,
           SUM(co.cantidad) as cantidad_vendida,
           SUM(co.importe) as ingreso,
           ROUND(SUM(co.cantidad) * pr.costo_integrado, 2) as costo,
           ROUND(SUM(co.importe) - SUM(co.cantidad) * pr.costo_integrado, 2) as margen,
           CASE WHEN SUM(co.importe) > 0
             THEN ROUND(((SUM(co.importe) - SUM(co.cantidad) * pr.costo_integrado) / SUM(co.importe)) * 100, 2)
             ELSE 0 END as margen_pct
    FROM consumos co
    JOIN productos pr ON co.producto_id = pr.id
    JOIN cuentas cu ON co.cuenta_id = cu.id
    WHERE co.estado = 'activo' AND cu.estado = 'cobrada'
  `;
  const params = [];
  if (desde) { sql += ' AND date(cu.cerrada_en) >= ?'; params.push(desde); }
  if (hasta) { sql += ' AND date(cu.cerrada_en) <= ?'; params.push(hasta); }
  sql += ` GROUP BY co.producto_id ORDER BY margen DESC LIMIT ${n}`;
  res.json(db.prepare(sql).all(...params));
});

// ==========================================
// EXPORTAR CSV
// ==========================================
router.get('/exportar-csv', (req, res) => {
  const db = getDb();
  const { reporte, fecha, desde, hasta } = req.query;

  let rows = [];
  let filename = 'reporte.csv';

  switch (reporte) {
    case 'ventas-dia': {
      const dia = fecha || new Date().toISOString().slice(0, 10);
      rows = db.prepare(`
        SELECT c.folio, m.numero as mesa, p.nombre as mesero, c.personas,
               c.subtotal, c.iva, c.total, c.propina, fp.nombre as forma_pago,
               c.abierta_en, c.cerrada_en
        FROM cuentas c
        LEFT JOIN mesas m ON c.mesa_id = m.id
        LEFT JOIN personal p ON c.mesero_id = p.id
        LEFT JOIN formas_pago fp ON c.forma_pago_id = fp.id
        WHERE c.estado = 'cobrada' AND date(c.cerrada_en) = ?
        ORDER BY c.cerrada_en
      `).all(dia);
      filename = `ventas_${dia}.csv`;
      break;
    }
    case 'ventas-producto': {
      rows = db.prepare(`
        SELECT pr.clave, pr.descripcion, SUM(co.cantidad) as cantidad,
               SUM(co.importe) as importe, pr.costo_integrado,
               ROUND(SUM(co.importe) - SUM(co.cantidad) * pr.costo_integrado, 2) as margen
        FROM consumos co
        JOIN productos pr ON co.producto_id = pr.id
        JOIN cuentas cu ON co.cuenta_id = cu.id
        WHERE co.estado = 'activo' AND cu.estado = 'cobrada'
          ${desde ? "AND date(cu.cerrada_en) >= '" + desde + "'" : ''}
          ${hasta ? "AND date(cu.cerrada_en) <= '" + hasta + "'" : ''}
        GROUP BY co.producto_id ORDER BY importe DESC
      `).all();
      filename = `ventas_producto_${desde || 'all'}.csv`;
      break;
    }
    case 'inventario': {
      rows = db.prepare(`
        SELECT p.clave, p.descripcion, p.unidad, a.nombre as almacen,
               e.cantidad as stock, p.costo_unitario,
               ROUND(e.cantidad * p.costo_unitario, 2) as valor,
               p.punto_reorden
        FROM existencias e
        JOIN productos p ON e.producto_id = p.id
        JOIN almacenes a ON e.almacen_id = a.id
        ORDER BY p.descripcion
      `).all();
      filename = 'inventario.csv';
      break;
    }
    default:
      return res.status(400).json({ error: 'Reporte no válido. Opciones: ventas-dia, ventas-producto, inventario' });
  }

  if (rows.length === 0) {
    return res.status(404).json({ error: 'No hay datos para exportar' });
  }

  // Generate CSV
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(','),
    ...rows.map(r => headers.map(h => {
      const val = r[h];
      if (val === null || val === undefined) return '';
      const str = String(val);
      return str.includes(',') || str.includes('"') ? `"${str.replace(/"/g, '""')}"` : str;
    }).join(','))
  ].join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send('\uFEFF' + csv); // BOM for Excel UTF-8
});

export default router;
