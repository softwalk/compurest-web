-- ============================================================
-- DATOS INICIALES (seed) — Extraídos del sistema COBOL
-- ============================================================

-- Configuración general
INSERT INTO configuracion (clave, valor, descripcion) VALUES
  ('nombre_empresa', 'EMPRESA VIRTUAL X, S.A. DE C.V.', 'Nombre de la empresa'),
  ('telefono', '(01 55) 5012-1425', 'Teléfono oficina'),
  ('celular', '55 4665-1575', 'Celular contacto'),
  ('email', 'compures@gmail.com', 'Correo electrónico'),
  ('version', '1.0-web', 'Versión del sistema'),
  ('iva_porcentaje', '16', 'Porcentaje de IVA'),
  ('servicio_porcentaje', '0', 'Porcentaje de servicio');

-- Zonas (del TABCLA)
INSERT INTO zonas (codigo, nombre, mesas_json) VALUES
  ('MZ01', 'Xola 01', '[1,2,3,4,5,6,7,8,9]'),
  ('MZ02', 'Xola 02', '[20,21,22,23,24,25,26,27,28]'),
  ('MZ03', 'Xola 03', '[30,31,32,33,34,35]');

-- Mesas
INSERT INTO mesas (numero, zona_id, capacidad) VALUES
  (1,1,4),(2,1,4),(3,1,2),(4,1,4),(5,1,6),(6,1,4),(7,1,2),(8,1,4),(9,1,4),
  (20,2,4),(21,2,4),(22,2,2),(23,2,6),(24,2,4),(25,2,4),(26,2,2),(27,2,4),(28,2,4),
  (30,3,4),(31,3,4),(32,3,6),(33,3,4),(34,3,2),(35,3,4);

-- Formas de pago (del TABCLA)
INSERT INTO formas_pago (codigo, nombre, porcentaje_comision) VALUES
  ('EF', 'Efectivo', 0),
  ('F3', 'Tarjeta de Crédito', 4),
  ('F4', 'Tarjeta Manual', 4),
  ('CX', 'Cuenta x Cobrar', 0);

-- Turnos
INSERT INTO turnos (nombre, hora_inicio, hora_fin) VALUES
  ('Matutino', '07:00', '15:00'),
  ('Vespertino', '15:00', '23:00'),
  ('Nocturno', '23:00', '07:00');

-- Personal (del TABCLA)
INSERT INTO personal (codigo, nombre, puesto, nivel_acceso) VALUES
  ('P7',  'Ricardo Vilch',   'mesero', 1),
  ('P8',  'Uriel Ramirez',   'mesero', 1),
  ('P11', 'Victor S',        'mesero', 1),
  ('ADM', 'Administrador',   'gerente', 9);

-- Almacenes (8 como en el COBOL)
INSERT INTO almacenes (numero, nombre) VALUES
  (1, 'Almacén Principal'),
  (2, 'Barra'),
  (3, 'Cocina'),
  (4, 'Cuarto Frío'),
  (5, 'Bodega Seca'),
  (6, 'Almacén Auxiliar'),
  (7, 'Producción'),
  (8, 'Mostrador');

-- Grupos de productos
INSERT INTO grupos (codigo, nombre) VALUES
  ('AL', 'Alimentos'),
  ('BE', 'Bebidas'),
  ('LI', 'Licores'),
  ('CC', 'Coctelería'),
  ('PS', 'Postres'),
  ('EN', 'Entradas'),
  ('GR', 'Guarniciones'),
  ('IN', 'Insumos Base');

-- Productos de ejemplo (del TABCLA)
INSERT INTO productos (clave, descripcion, grupo_id, tipo, unidad, precio_venta, costo_unitario) VALUES
  ('BK', 'Campechano',     4, 'terminado', 'pza', 120.00, 35.00),
  ('BC', 'Collins',        4, 'terminado', 'pza', 95.00, 28.00),
  ('BQ', 'Cucharada',      4, 'terminado', 'pza', 85.00, 22.00),
  ('BJ', 'Derecho',        4, 'terminado', 'pza', 75.00, 20.00),
  ('BV', 'Divorciado',     4, 'terminado', 'pza', 110.00, 32.00),
  ('BF', 'Frutas',         4, 'terminado', 'pza', 90.00, 30.00),
  ('JP', 'Jugo de Piña',   2, 'terminado', 'pza', 55.00, 15.00),
  ('BM', 'Michelada',      4, 'terminado', 'pza', 85.00, 25.00),
  ('BP', 'Paloma',         4, 'terminado', 'pza', 80.00, 22.00),
  ('BI', 'Pintado',        4, 'terminado', 'pza', 70.00, 18.00),
  ('BH', 'Puesto',         4, 'terminado', 'pza', 75.00, 20.00),
  ('BR', 'Rocas',          4, 'terminado', 'pza', 90.00, 28.00),
  ('BU', 'Rusa',           4, 'terminado', 'pza', 85.00, 24.00),
  ('BT', 'Tonic',          4, 'terminado', 'pza', 80.00, 22.00),
  ('BW', 'Twist',          4, 'terminado', 'pza', 85.00, 25.00),
  ('02SP', 'Salida para Copeo', 8, 'insumo', 'lt', 0, 0),
  ('02SA', 'Salidas x Ajuste', 8, 'insumo', 'pza', 0, 0),
  ('02SD', 'Salidas x Desperdicio', 8, 'insumo', 'pza', 0, 0),
  ('02ST', 'Salidas x Traspaso', 8, 'insumo', 'pza', 0, 0),
  ('02SV', 'Salidas x Venta', 8, 'insumo', 'pza', 0, 0);

-- Existencias iniciales de ejemplo
INSERT INTO existencias (producto_id, almacen_id, cantidad) VALUES
  (1, 2, 50), (2, 2, 40), (3, 2, 30), (4, 2, 60), (5, 2, 25),
  (6, 2, 35), (7, 2, 100), (8, 2, 45), (9, 2, 55), (10, 2, 40),
  (11, 2, 30), (12, 2, 50), (13, 2, 35), (14, 2, 45), (15, 2, 40);
