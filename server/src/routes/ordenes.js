import { Router } from 'express';
import { getDb } from '../db/connection.js';

const router = Router();

// POST /api/ordenes — crear orden digital (QR mesa o delivery)
router.post('/', (req, res) => {
  try {
    const db = getDb();
    const { tipo, mesa_id, cliente_nombre, cliente_telefono, direccion_entrega, zona_entrega_id, items, notas, forma_pago } = req.body;
    if (!tipo || !items?.length) return res.status(400).json({ error: 'tipo e items requeridos' });

    const trx = db.transaction(() => {
      let costoEnvio = 0;
      let tiempoEstimado = 20;
      if (tipo === 'delivery' && zona_entrega_id) {
        const zona = db.prepare('SELECT * FROM zonas_entrega WHERE id = ?').get(zona_entrega_id);
        if (zona) { costoEnvio = zona.costo_envio; tiempoEstimado = zona.tiempo_estimado; }
      }

      let subtotal = 0;
      const itemsCalc = items.map(it => {
        const prod = db.prepare('SELECT * FROM productos WHERE id = ?').get(it.producto_id);
        if (!prod) throw new Error(`Producto ${it.producto_id} no encontrado`);
        const precio = prod.precio_venta;
        const importe = precio * (it.cantidad || 1);
        subtotal += importe;
        return { ...it, precio_unitario: precio, importe, producto_nombre: prod.descripcion };
      });

      const iva = subtotal * 0.16;
      const total = subtotal + iva + costoEnvio;

      const result = db.prepare(`
          INSERT INTO ordenes_digitales (tipo, mesa_id, cliente_nombre, cliente_telefono, direccion_entrega, zona_entrega_id, costo_envio, subtotal, iva, total, notas, forma_pago, tiempo_estimado)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(tipo, mesa_id || null, cliente_nombre || null, cliente_telefono || null, direccion_entrega || null, zona_entrega_id || null, costoEnvio, subtotal, iva, total, notas || null, forma_pago || null, tiempoEstimado);

      const ordenId = result.lastInsertRowid;

      for (const it of itemsCalc) {
        db.prepare(`
            INSERT INTO ordenes_digitales_items (orden_id, producto_id, cantidad, precio_unitario, importe, modificadores_json, notas)
            VALUES (?, ?, ?, ?, ?, ?, ?)
          `).run(ordenId, it.producto_id, it.cantidad || 1, it.precio_unitario, it.importe, JSON.stringify(it.modificadores || []), it.notas || null);
      }

      // Create kitchen queue entry — include product names for KDS display
      db.prepare(`
          INSERT INTO cocina_queue (tipo_origen, orden_digital_id, mesa_numero, items_json, mesero_nombre, tiempo_estimado)
          VALUES ('digital', ?, ?, ?, ?, ?)
        `).run(ordenId, mesa_id ? db.prepare('SELECT numero FROM mesas WHERE id = ?').get(mesa_id)?.numero : null,
        JSON.stringify(itemsCalc.map(i => ({ producto_id: i.producto_id, producto_nombre: i.producto_nombre, cantidad: i.cantidad || 1, modificadores: i.modificadores || [], notas: i.notas }))),
        null, tiempoEstimado);

      // Create notification for kitchen
      db.prepare(`
          INSERT INTO notificaciones (destinatario_tipo, titulo, mensaje, tipo, datos_json)
          VALUES ('cocina', ?, ?, 'alerta', ?)
        `).run(`Nueva orden ${tipo}`, `${itemsCalc.length} items`, JSON.stringify({ orden_id: ordenId }));

      return { id: ordenId, total, tiempo_estimado: tiempoEstimado };
    });

    const result = trx();
    res.json({ ok: true, ...result });
  } catch (err) {
    console.error('Error creando orden:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/ordenes — listar
router.get('/', (req, res) => {
  const db = getDb();
  const { estado, tipo } = req.query;
  let sql = 'SELECT * FROM ordenes_digitales WHERE 1=1';
  const params = [];
  if (estado) { sql += ' AND estado = ?'; params.push(estado); }
  if (tipo) { sql += ' AND tipo = ?'; params.push(tipo); }
  sql += ' ORDER BY created_at DESC LIMIT 100';
  res.json(db.prepare(sql).all(...params));
});

// GET /api/ordenes/pendientes — para cocina y meseros
router.get('/pendientes', (req, res) => {
  const db = getDb();
  const ordenes = db.prepare(`
    SELECT o.*, GROUP_CONCAT(oi.id) as item_ids
    FROM ordenes_digitales o
    LEFT JOIN ordenes_digitales_items oi ON oi.orden_id = o.id
    WHERE o.estado IN ('pendiente','confirmada','en_preparacion')
    GROUP BY o.id ORDER BY o.created_at ASC
  `).all();
  res.json(ordenes);
});

// GET /api/ordenes/:id — detalle con items
router.get('/:id', (req, res) => {
  const db = getDb();
  const orden = db.prepare('SELECT * FROM ordenes_digitales WHERE id = ?').get(req.params.id);
  if (!orden) return res.status(404).json({ error: 'Orden no encontrada' });
  const items = db.prepare(`
    SELECT oi.*, p.clave, p.descripcion as producto_nombre
    FROM ordenes_digitales_items oi JOIN productos p ON oi.producto_id = p.id
    WHERE oi.orden_id = ?
  `).all(req.params.id);
  res.json({ ...orden, items });
});

// PUT /api/ordenes/:id/estado
router.put('/:id/estado', (req, res) => {
  try {
    const db = getDb();
    const { estado } = req.body;
    if (!estado) return res.status(400).json({ error: 'estado requerido' });
    db.prepare("UPDATE ordenes_digitales SET estado = ?, actualizada_en = datetime('now','localtime') WHERE id = ?").run(estado, req.params.id);

    // Notify relevant parties
    if (estado === 'lista') {
      db.prepare(`INSERT INTO notificaciones (destinatario_tipo, titulo, mensaje, tipo) VALUES ('mesero', ?, 'Orden lista para entregar', 'alerta')`)
        .run(`Orden #${req.params.id} lista`);
    }
    res.json({ ok: true, estado });
  } catch (err) {
    console.error('Error actualizando orden:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/ordenes/:id/pagar — marcar como pagada
router.post('/:id/pagar', (req, res) => {
  try {
    const db = getDb();
    const { forma_pago, propina } = req.body;
    db.prepare(`
        UPDATE ordenes_digitales SET pagado = 1, forma_pago = ?, propina = ?, estado = 'entregada', actualizada_en = datetime('now','localtime') WHERE id = ?
      `).run(forma_pago || 'efectivo', propina || 0, req.params.id);
    res.json({ ok: true });
  } catch (err) {
    console.error('Error pagando orden:', err.message);
    res.status(500).json({ error: err.message });
  }
});

export default router;
