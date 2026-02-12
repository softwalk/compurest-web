-- ============================================================
-- COMPUREST WEB — Seed v2: Datos para features premium
-- ============================================================

-- Zonas de entrega
INSERT OR IGNORE INTO zonas_entrega (nombre, costo_envio, tiempo_estimado, radio_km) VALUES
  ('Centro (0-3 km)', 25.00, 20, 3),
  ('Zona media (3-6 km)', 45.00, 35, 6),
  ('Zona lejana (6-10 km)', 65.00, 50, 10);

-- QR tokens para las 24+ mesas
INSERT OR IGNORE INTO qr_mesas (mesa_id, token) VALUES
  (1, 'QR-M01-A7X9'), (2, 'QR-M02-B3K5'), (3, 'QR-M03-C8M2'),
  (4, 'QR-M04-D1N7'), (5, 'QR-M05-E4P3'), (6, 'QR-M06-F9Q6'),
  (7, 'QR-M07-G2R8'), (8, 'QR-M08-H5S1'), (9, 'QR-M09-J7T4'),
  (10, 'QR-M10-K0U9'), (11, 'QR-M11-L3V2'), (12, 'QR-M12-M6W5'),
  (13, 'QR-M13-N8X1'), (14, 'QR-M14-P1Y7'), (15, 'QR-M15-Q4Z3'),
  (16, 'QR-M16-R7A6'), (17, 'QR-M17-S0B9'), (18, 'QR-M18-T3C2'),
  (19, 'QR-M19-U6D5'), (20, 'QR-M20-V9E8'), (21, 'QR-M21-W2F1'),
  (22, 'QR-M22-X5G4'), (23, 'QR-M23-Y8H7'), (24, 'QR-M24-Z1J0');

-- Modificadores para productos populares
INSERT OR IGNORE INTO modificadores_producto (producto_id, nombre, tipo, costo_extra) VALUES
  -- Campechano (id=1 approx)
  (1, 'Sin cebolla', 'quitar', 0),
  (1, 'Sin cilantro', 'quitar', 0),
  (1, 'Extra salsa', 'agregar', 0),
  (1, 'Extra queso', 'agregar', 15.00),
  -- Michelada (id=3 approx)
  (3, 'Sin Clamato', 'quitar', 0),
  (3, 'Extra limón', 'agregar', 0),
  (3, 'Con chamoy', 'agregar', 10.00),
  -- Collins (id=2 approx)
  (2, 'Sin hielo', 'quitar', 0),
  (2, 'Doble', 'agregar', 35.00);

-- ============================================================
-- RESERVACIONES — más registros de ejemplo
-- ============================================================
INSERT OR IGNORE INTO reservaciones (cliente_nombre, cliente_telefono, fecha, hora, personas, estado, codigo_confirmacion) VALUES
  ('Carlos Ruiz', '5512345678', date('now','localtime'), '14:00', 4, 'confirmada', 'RES-001'),
  ('María García', '5598765432', date('now','localtime'), '20:00', 2, 'pendiente', 'RES-002'),
  ('Familia López', '5511223344', date('now','localtime','+1 day'), '13:30', 6, 'pendiente', 'RES-003'),
  ('Roberto Hernández', '5544556677', date('now','localtime'), '15:30', 3, 'confirmada', 'RES-004'),
  ('Ana Martínez', '5566778899', date('now','localtime'), '18:00', 5, 'pendiente', 'RES-005'),
  ('Javier Sánchez', '5577889900', date('now','localtime'), '19:00', 2, 'sentada', 'RES-006'),
  ('Familia Torres', '5588990011', date('now','localtime'), '21:00', 8, 'pendiente', 'RES-007'),
  ('Lucía Ramírez', '5599001122', date('now','localtime','+1 day'), '14:00', 4, 'pendiente', 'RES-008'),
  ('Pedro Díaz', '5500112233', date('now','localtime','+1 day'), '20:30', 2, 'confirmada', 'RES-009'),
  ('Sofia Vargas', '5511334455', date('now','localtime','+2 day'), '19:00', 6, 'pendiente', 'RES-010');

-- ============================================================
-- ORDENES DELIVERY — registros de ejemplo para rastreo
-- ============================================================
INSERT OR IGNORE INTO ordenes_digitales (id, tipo, cliente_nombre, cliente_telefono, direccion_entrega, zona_entrega_id, costo_envio, subtotal, iva, total, estado, notas, forma_pago, tiempo_estimado, created_at) VALUES
  (1, 'delivery', 'Luis Pérez', '5512345678', 'Av. Juárez 123, Col. Centro', 1, 25.00, 310.00, 49.60, 384.60, 'en_preparacion', 'Sin cebolla en todo', 'efectivo', 25, datetime('now','localtime','-20 minutes')),
  (2, 'delivery', 'Carmen Solís', '5598765432', 'Calle Hidalgo 456, Col. Roma', 2, 45.00, 185.00, 29.60, 259.60, 'en_camino', NULL, 'tarjeta', 35, datetime('now','localtime','-45 minutes')),
  (3, 'delivery', 'Fernando Mendoza', '5577881234', 'Blvd. Constitución 789, Col. Reforma', 3, 65.00, 450.00, 72.00, 587.00, 'entregada', 'Tocar el timbre 2 veces', 'transferencia', 50, datetime('now','localtime','-2 hours')),
  (4, 'delivery', 'Daniela Cruz', '5544332211', 'Privada de las Flores 10, Col. Jardines', 1, 25.00, 220.00, 35.20, 280.20, 'pendiente', NULL, 'efectivo', 20, datetime('now','localtime','-5 minutes')),
  (5, 'qr_mesa', NULL, NULL, NULL, NULL, 0, 155.00, 24.80, 179.80, 'en_preparacion', NULL, NULL, NULL, datetime('now','localtime','-10 minutes'));

-- Items para ordenes delivery
INSERT OR IGNORE INTO ordenes_digitales_items (orden_id, producto_id, cantidad, precio_unitario, importe, modificadores_json) VALUES
  (1, 1, 2, 85.00, 170.00, '["Sin cebolla"]'),
  (1, 2, 1, 75.00, 75.00, '[]'),
  (1, 3, 1, 65.00, 65.00, '["Con chamoy"]'),
  (2, 1, 1, 85.00, 85.00, '[]'),
  (2, 5, 2, 50.00, 100.00, '[]'),
  (3, 1, 3, 85.00, 255.00, '["Extra queso"]'),
  (3, 2, 2, 75.00, 150.00, '["Sin hielo"]'),
  (3, 8, 1, 45.00, 45.00, '[]'),
  (4, 2, 2, 75.00, 150.00, '[]'),
  (4, 5, 1, 50.00, 50.00, '[]'),
  (4, 10, 1, 20.00, 20.00, '[]'),
  (5, 1, 1, 85.00, 85.00, '[]'),
  (5, 3, 1, 65.00, 65.00, '[]');

-- ============================================================
-- COCINA QUEUE — más registros de ejemplo
-- ============================================================
INSERT OR IGNORE INTO cocina_queue (id, tipo_origen, cuenta_id, mesa_numero, items_json, estado, mesero_nombre, created_at) VALUES
  (2, 'pos', NULL, 5, '[{"producto_nombre":"Michelada","cantidad":2,"modificadores":["Con chamoy"]},{"producto_nombre":"Campechano","cantidad":1,"modificadores":[]}]', 'en_preparacion', 'Ricardo Vilch', datetime('now','localtime','-8 minutes')),
  (3, 'pos', NULL, 7, '[{"producto_nombre":"Collins","cantidad":3,"modificadores":["Sin hielo"]},{"producto_nombre":"Refresco","cantidad":2,"modificadores":[]}]', 'pendiente', 'Uriel González', datetime('now','localtime','-3 minutes')),
  (4, 'digital', NULL, NULL, '[{"producto_nombre":"Campechano","cantidad":2,"modificadores":["Sin cebolla","Extra queso"]},{"producto_nombre":"Collins","cantidad":1,"modificadores":[]}]', 'pendiente', NULL, datetime('now','localtime','-1 minutes')),
  (5, 'pos', NULL, 12, '[{"producto_nombre":"Hamburguesa","cantidad":1,"modificadores":[]},{"producto_nombre":"Papas Fritas","cantidad":1,"modificadores":[]}]', 'listo', 'Victor Mata', datetime('now','localtime','-15 minutes'));

-- ============================================================
-- NOTIFICACIONES — registros de ejemplo
-- ============================================================
INSERT OR IGNORE INTO notificaciones (id, destinatario_tipo, destinatario_id, titulo, mensaje, tipo, leida, created_at) VALUES
  (1, 'mesero', 2, 'Orden lista — Mesa 3', 'La orden de Mesa 3 está lista para recoger', 'alerta', 0, datetime('now','localtime','-5 minutes')),
  (2, 'mesero', 2, 'Orden lista — Mesa 5', 'La orden de Mesa 5 está lista para recoger', 'alerta', 0, datetime('now','localtime','-2 minutes')),
  (3, 'cocina', NULL, 'Pedido urgente — Delivery #1', 'El cliente pidió prioridad en su entrega', 'urgente', 0, datetime('now','localtime','-10 minutes')),
  (4, 'gerente', 1, 'Reservación nueva', 'Ana Martínez reservó para 5 personas a las 18:00', 'info', 1, datetime('now','localtime','-30 minutes')),
  (5, 'mesero', 3, 'Mesa 12 lista', 'Pedido de Mesa 12 listo para entregar', 'alerta', 0, datetime('now','localtime','-1 minutes'));

-- ============================================================
-- CALIFICACIONES — registros de ejemplo
-- ============================================================
INSERT OR IGNORE INTO calificaciones (orden_id, estrellas, comentario, cliente_nombre, created_at) VALUES
  (3, 5, '¡Excelente comida y servicio rápido!', 'Fernando Mendoza', datetime('now','localtime','-1 hour')),
  (NULL, 4, 'Buena atención, el mesero fue muy amable', 'Carlos Ruiz', datetime('now','localtime','-3 hours')),
  (NULL, 3, 'La comida tardó un poco pero estaba rica', 'María García', datetime('now','localtime','-5 hours'));
