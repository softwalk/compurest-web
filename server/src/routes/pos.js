import { Router } from 'express';
import { getDb } from '../db/connection.js';
import { validateRequest } from '../middleware/validate.js';
import { consumoSchema } from '../schemas/pos.js';
import { broadcast } from '../websocket.js';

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
router.post('/consumos', validateRequest(consumoSchema), (req, res) => {
  const db = getDb();
  const { cuenta_id, producto_id, cantidad, precio_unitario, gerente_clave } = req.body;

  // ── STOCK CONTROL: Verificar disponibilidad (Hard Stop) ──
  const prod = db.prepare('SELECT * FROM productos WHERE id = ? AND activo = 1').get(producto_id);
  if (!prod) return res.status(404).json({ error: 'Producto no encontrado' });

  // Check Plato 86
  if (prod.suspendido_86) {
    db.prepare('INSERT INTO ventas_perdidas (producto_id, cantidad_solicitada, motivo) VALUES (?, ?, ?)').run(producto_id, cantidad || 1, 'suspendido_86');
    return res.status(409).json({ error: `🚫 ${prod.descripcion} está marcado como 86 (${prod.suspendido_86_motivo || 'Agotado'})`, bloqueado: true, motivo: '86' });
  }

  // Check stock por receta para productos terminados
  if (prod.tipo === 'terminado' && prod.bloquear_sin_stock) {
    const receta = db.prepare('SELECT insumo_id, cantidad FROM recetas WHERE producto_id = ?').all(producto_id);
    for (const ing of receta) {
      const stock = db.prepare('SELECT COALESCE(SUM(cantidad), 0) as stock FROM existencias WHERE producto_id = ?').get(ing.insumo_id);
      if (stock.stock < ing.cantidad * (cantidad || 1)) {
        // ¿Tiene autorización de gerente?
        if (gerente_clave) {
          const gerente = db.prepare("SELECT * FROM personal WHERE codigo = ? AND activo = 1 AND (puesto = 'gerente' OR nivel_acceso >= 3)").get(gerente_clave);
          if (gerente) {
            db.prepare('INSERT INTO sobregiros_autorizados (producto_id, cuenta_id, cantidad, autorizado_por) VALUES (?, ?, ?, ?)').run(producto_id, cuenta_id, cantidad || 1, gerente.nombre);
            break; // Permitir con sobregiro
          }
        }
        db.prepare('INSERT INTO ventas_perdidas (producto_id, cantidad_solicitada, motivo) VALUES (?, ?, ?)').run(producto_id, cantidad || 1, 'sin_stock');
        return res.status(409).json({ error: `⚠️ Stock insuficiente para ${prod.descripcion}`, bloqueado: true, motivo: 'sin_stock', requiere_autorizacion: true });
      }
    }
  }

  // Si no se da precio, usar el del catálogo
  let precio = precio_unitario || prod.precio_venta;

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

  // Broadcast to kitchen if necessary? Logic usually inside cocina_queue triggers (which we don't have yet from POS directly unless we insert into queue)
  // But we can validly broadcast stock updates if we want real-time stock
  if (prod.tipo === 'terminado' && prod.bloquear_sin_stock) {
    broadcast('stock:update', { producto_id, cantidad: -1 * (cantidad || 1) });
  }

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

    // === AUTO-DESCUENTO DE INVENTARIO (migrado de COBOL) ===
    // Explotar recetas de cada consumo y descontar insumos del almacén 1
    const consumos = db.prepare(
      "SELECT producto_id, cantidad FROM consumos WHERE cuenta_id = ? AND estado = 'activo'"
    ).all(req.params.id);

    for (const consumo of consumos) {
      const receta = db.prepare(
        'SELECT insumo_id, cantidad as cant_receta FROM recetas WHERE producto_id = ?'
      ).all(consumo.producto_id);

      for (const ing of receta) {
        const cantDescontar = ing.cant_receta * consumo.cantidad;
        // Descontar existencia
        db.prepare(`
                    UPDATE existencias SET cantidad = cantidad - ?
                    WHERE producto_id = ? AND almacen_id = 1
                `).run(cantDescontar, ing.insumo_id);

        // Registrar movimiento
        db.prepare(`
                    INSERT INTO movimientos_inventario (producto_id, almacen_id, tipo, cantidad, referencia)
                    VALUES (?, 1, 'salida_venta', ?, ?)
                `).run(ing.insumo_id, cantDescontar, `Cuenta #${req.params.id}`);
      }
    }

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
