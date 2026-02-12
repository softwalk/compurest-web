import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// ==========================================
// MESAS
// ==========================================

// GET /api/pos/mesas — listar mesas con estado
router.get('/mesas', (req, res) => {
    const db = getDb();
    const mesas = db.prepare(`
    SELECT m.*, z.nombre as zona_nombre, z.codigo as zona_codigo,
           p.nombre as mesero_nombre,
           (SELECT COUNT(*) FROM cuentas c WHERE c.mesa_id = m.id AND c.estado = 'abierta') as tiene_cuenta
    FROM mesas m
    LEFT JOIN zonas z ON m.zona_id = z.id
    LEFT JOIN personal p ON m.mesero_id = p.id
    ORDER BY m.numero
  `).all();
    res.json(mesas);
});

// GET /api/pos/zonas — listar zonas
router.get('/zonas', (req, res) => {
    const db = getDb();
    const zonas = db.prepare('SELECT * FROM zonas ORDER BY codigo').all();
    res.json(zonas);
});

// POST /api/pos/mesas/:id/abrir — abrir una mesa
router.post('/mesas/:id/abrir', (req, res) => {
    const db = getDb();
    const { personas, mesero_id } = req.body;
    const mesa = db.prepare('SELECT * FROM mesas WHERE id = ?').get(req.params.id);
    if (!mesa) return res.status(404).json({ error: 'Mesa no encontrada' });
    if (mesa.estado === 'ocupada') return res.status(400).json({ error: 'Mesa ya está ocupada' });

    const trx = db.transaction(() => {
        db.prepare(`
      UPDATE mesas SET estado = 'ocupada', personas = ?, mesero_id = ?,
        abierta_en = datetime('now','localtime') WHERE id = ?
    `).run(personas || 1, mesero_id || null, mesa.id);

        const result = db.prepare(`
      INSERT INTO cuentas (mesa_id, mesero_id, personas, estado)
      VALUES (?, ?, ?, 'abierta')
    `).run(mesa.id, mesero_id || null, personas || 1);

        db.prepare(`
      INSERT INTO auditoria (tipo, entidad, entidad_id, descripcion)
      VALUES ('apertura_mesa', 'mesa', ?, ?)
    `).run(mesa.id, `Mesa ${mesa.numero} abierta con ${personas || 1} personas`);

        return result.lastInsertRowid;
    });

    const cuentaId = trx();
    res.json({ ok: true, cuenta_id: cuentaId, mesa_numero: mesa.numero });
});

// POST /api/pos/mesas/:id/cerrar — liberar mesa
router.post('/mesas/:id/cerrar', (req, res) => {
    const db = getDb();
    db.prepare("UPDATE mesas SET estado = 'libre', personas = 0, mesero_id = NULL, abierta_en = NULL WHERE id = ?")
        .run(req.params.id);
    res.json({ ok: true });
});

// ==========================================
// CUENTAS
// ==========================================

// GET /api/pos/cuentas?mesa_id=X — obtener cuenta abierta de una mesa
router.get('/cuentas', (req, res) => {
    const db = getDb();
    const { mesa_id, estado } = req.query;
    let sql = `
    SELECT c.*, m.numero as mesa_numero, p.nombre as mesero_nombre, cl.nombre as cliente_nombre
    FROM cuentas c
    LEFT JOIN mesas m ON c.mesa_id = m.id
    LEFT JOIN personal p ON c.mesero_id = p.id
    LEFT JOIN clientes cl ON c.cliente_id = cl.id
    WHERE 1=1
  `;
    const params = [];
    if (mesa_id) { sql += ' AND c.mesa_id = ?'; params.push(mesa_id); }
    if (estado) { sql += ' AND c.estado = ?'; params.push(estado); }
    else { sql += " AND c.estado = 'abierta'"; }
    sql += ' ORDER BY c.abierta_en DESC';

    const cuentas = db.prepare(sql).all(...params);
    res.json(cuentas);
});

// GET /api/pos/cuentas/:id — detalle de cuenta con consumos
router.get('/cuentas/:id', (req, res) => {
    const db = getDb();
    const cuenta = db.prepare(`
    SELECT c.*, m.numero as mesa_numero, p.nombre as mesero_nombre
    FROM cuentas c
    LEFT JOIN mesas m ON c.mesa_id = m.id
    LEFT JOIN personal p ON c.mesero_id = p.id
    WHERE c.id = ?
  `).get(req.params.id);
    if (!cuenta) return res.status(404).json({ error: 'Cuenta no encontrada' });

    const consumos = db.prepare(`
    SELECT co.*, pr.descripcion as producto_nombre, pr.clave as producto_clave
    FROM consumos co
    JOIN productos pr ON co.producto_id = pr.id
    WHERE co.cuenta_id = ? AND co.estado != 'cancelado'
    ORDER BY co.created_at
  `).all(req.params.id);

    res.json({ ...cuenta, consumos });
});

// ==========================================
// CONSUMOS / COMANDA
// ==========================================

// POST /api/pos/consumos — agregar consumo a cuenta
router.post('/consumos', (req, res) => {
    const db = getDb();
    const { cuenta_id, producto_id, cantidad, precio_unitario } = req.body;

    // Si no se da precio, usar el del catálogo
    let precio = precio_unitario;
    if (!precio) {
        const prod = db.prepare('SELECT precio_venta FROM productos WHERE id = ?').get(producto_id);
        if (!prod) return res.status(404).json({ error: 'Producto no encontrado' });
        precio = prod.precio_venta;
    }

    const importe = (cantidad || 1) * precio;

    const trx = db.transaction(() => {
        const result = db.prepare(`
      INSERT INTO consumos (cuenta_id, producto_id, cantidad, precio_unitario, importe)
      VALUES (?, ?, ?, ?, ?)
    `).run(cuenta_id, producto_id, cantidad || 1, precio, importe);

        // Recalcular totales de la cuenta
        recalcularCuenta(db, cuenta_id);
        return result.lastInsertRowid;
    });

    const id = trx();
    const cuenta = db.prepare('SELECT subtotal, iva, total FROM cuentas WHERE id = ?').get(cuenta_id);
    res.json({ ok: true, consumo_id: id, ...cuenta });
});

// DELETE /api/pos/consumos/:id — cancelar un consumo
router.delete('/consumos/:id', (req, res) => {
    const db = getDb();
    const consumo = db.prepare('SELECT * FROM consumos WHERE id = ?').get(req.params.id);
    if (!consumo) return res.status(404).json({ error: 'Consumo no encontrado' });

    const trx = db.transaction(() => {
        db.prepare("UPDATE consumos SET estado = 'cancelado' WHERE id = ?").run(req.params.id);
        recalcularCuenta(db, consumo.cuenta_id);
        db.prepare(`
      INSERT INTO auditoria (tipo, entidad, entidad_id, descripcion)
      VALUES ('cancelacion_consumo', 'consumo', ?, ?)
    `).run(req.params.id, `Consumo cancelado en cuenta ${consumo.cuenta_id}`);
    });
    trx();
    res.json({ ok: true });
});

// ==========================================
// COBRO / LIQUIDACIÓN
// ==========================================

// POST /api/pos/cuentas/:id/cobrar
router.post('/cuentas/:id/cobrar', (req, res) => {
    const db = getDb();
    const { forma_pago_id, propina } = req.body;
    const cuenta = db.prepare('SELECT * FROM cuentas WHERE id = ?').get(req.params.id);
    if (!cuenta) return res.status(404).json({ error: 'Cuenta no encontrada' });

    const trx = db.transaction(() => {
        db.prepare(`
      UPDATE cuentas SET estado = 'cobrada', forma_pago_id = ?, propina = ?,
        cerrada_en = datetime('now','localtime') WHERE id = ?
    `).run(forma_pago_id || null, propina || 0, req.params.id);

        // Liberar mesa
        db.prepare("UPDATE mesas SET estado = 'libre', personas = 0, mesero_id = NULL, abierta_en = NULL WHERE id = ?")
            .run(cuenta.mesa_id);

        db.prepare(`
      INSERT INTO auditoria (tipo, entidad, entidad_id, descripcion)
      VALUES ('cobro', 'cuenta', ?, ?)
    `).run(req.params.id, `Cuenta cobrada: $${cuenta.total}`);
    });
    trx();
    res.json({ ok: true });
});

// POST /api/pos/cuentas/:id/precuenta
router.post('/cuentas/:id/precuenta', (req, res) => {
    const db = getDb();
    db.prepare("UPDATE cuentas SET estado = 'precuenta' WHERE id = ?").run(req.params.id);
    res.json({ ok: true });
});

// ==========================================
// HELPERS
// ==========================================

function recalcularCuenta(db, cuentaId) {
    const row = db.prepare(`
    SELECT COALESCE(SUM(importe), 0) as subtotal
    FROM consumos WHERE cuenta_id = ? AND estado = 'activo'
  `).get(cuentaId);

    const config = db.prepare("SELECT valor FROM configuracion WHERE clave = 'iva_porcentaje'").get();
    const ivaPct = config ? parseFloat(config.valor) / 100 : 0.16;

    const subtotal = row.subtotal;
    const iva = Math.round(subtotal * ivaPct * 100) / 100;
    const total = subtotal + iva;

    db.prepare('UPDATE cuentas SET subtotal = ?, iva = ?, total = ? WHERE id = ?')
        .run(subtotal, iva, total, cuentaId);
}

export default router;
