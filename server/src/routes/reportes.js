import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// GET /api/reportes/ventas-dia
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
           COALESCE(SUM(propina), 0) as total_propinas, COALESCE(SUM(personas), 0) as total_personas
    FROM cuentas WHERE estado = 'cobrada' AND date(cerrada_en) = ?
  `).get(dia);

    res.json({ fecha: dia, ventas, totales });
});

// GET /api/reportes/ventas-mesero
router.get('/ventas-mesero', (req, res) => {
    const db = getDb();
    const { fecha } = req.query;
    const dia = fecha || new Date().toISOString().slice(0, 10);
    const rows = db.prepare(`
    SELECT p.nombre as mesero, COUNT(*) as cuentas, SUM(c.total) as total_ventas,
           SUM(c.propina) as total_propinas, SUM(c.personas) as personas
    FROM cuentas c JOIN personal p ON c.mesero_id = p.id
    WHERE c.estado = 'cobrada' AND date(c.cerrada_en) = ?
    GROUP BY c.mesero_id ORDER BY total_ventas DESC
  `).all(dia);
    res.json(rows);
});

// GET /api/reportes/ventas-producto
router.get('/ventas-producto', (req, res) => {
    const db = getDb();
    const { desde, hasta } = req.query;
    let sql = `
    SELECT pr.clave, pr.descripcion, SUM(co.cantidad) as cantidad_vendida,
           SUM(co.importe) as importe_total, COUNT(DISTINCT co.cuenta_id) as en_cuentas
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

// GET /api/reportes/cancelaciones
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

// GET /api/reportes/corte-caja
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
      COUNT(*) as num_cuentas
    FROM cuentas c LEFT JOIN formas_pago fp ON c.forma_pago_id = fp.id
    WHERE c.estado = 'cobrada' AND date(c.cerrada_en) = ?
  `).get(dia);

    const cancelaciones = db.prepare(`
    SELECT COALESCE(SUM(total), 0) as total_cancelado, COUNT(*) as num
    FROM cuentas WHERE estado = 'cancelada' AND date(abierta_en) = ?
  `).get(dia);

    res.json({ fecha: dia, ...totales, cancelaciones });
});

export default router;
