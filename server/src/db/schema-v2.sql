-- ============================================================
-- COMPUREST WEB — Schema v2: Features Premium
-- Reservaciones, Ordenes Digitales, KDS, QR, Delivery
-- ============================================================

-- ============================================================
-- MODIFICADORES DE PRODUCTO (sin cebolla, extra queso, etc.)
-- ============================================================

CREATE TABLE IF NOT EXISTS modificadores_producto (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  nombre TEXT NOT NULL,
  tipo TEXT DEFAULT 'quitar' CHECK(tipo IN ('quitar','agregar','cambiar')),
  costo_extra REAL DEFAULT 0,
  activo INTEGER DEFAULT 1
);

-- ============================================================
-- RESERVACIONES
-- ============================================================

CREATE TABLE IF NOT EXISTS reservaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_nombre TEXT NOT NULL,
  cliente_telefono TEXT NOT NULL,
  cliente_email TEXT,
  fecha DATE NOT NULL,
  hora TEXT NOT NULL,
  personas INTEGER NOT NULL DEFAULT 2,
  mesa_id INTEGER REFERENCES mesas(id),
  zona_preferida_id INTEGER REFERENCES zonas(id),
  notas TEXT,
  estado TEXT DEFAULT 'pendiente' CHECK(estado IN ('pendiente','confirmada','sentada','cancelada','no_show')),
  codigo_confirmacion TEXT,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

CREATE INDEX IF NOT EXISTS idx_reservaciones_fecha ON reservaciones(fecha);
CREATE INDEX IF NOT EXISTS idx_reservaciones_estado ON reservaciones(estado);

-- ============================================================
-- SESIONES DE CLIENTE (auth liviano por teléfono)
-- ============================================================

CREATE TABLE IF NOT EXISTS sesiones_cliente (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id),
  telefono TEXT NOT NULL,
  nombre TEXT,
  codigo_verificacion TEXT,
  codigo_expira DATETIME,
  token TEXT UNIQUE,
  activa INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- ORDENES DIGITALES (QR en mesa o delivery)
-- ============================================================

CREATE TABLE IF NOT EXISTS ordenes_digitales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL CHECK(tipo IN ('qr_mesa','delivery','para_llevar')),
  mesa_id INTEGER REFERENCES mesas(id),
  cuenta_id INTEGER REFERENCES cuentas(id),
  cliente_nombre TEXT,
  cliente_telefono TEXT,
  sesion_cliente_id INTEGER REFERENCES sesiones_cliente(id),
  -- delivery fields
  direccion_entrega TEXT,
  zona_entrega_id INTEGER REFERENCES zonas_entrega(id),
  costo_envio REAL DEFAULT 0,
  -- totals
  subtotal REAL DEFAULT 0,
  iva REAL DEFAULT 0,
  total REAL DEFAULT 0,
  propina REAL DEFAULT 0,
  -- status
  estado TEXT DEFAULT 'pendiente' CHECK(estado IN (
    'pendiente','confirmada','en_preparacion','lista','en_camino','entregada','cancelada'
  )),
  notas TEXT,
  forma_pago TEXT,
  pagado INTEGER DEFAULT 0,
  tiempo_estimado INTEGER, -- minutos
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  actualizada_en DATETIME
);

CREATE TABLE IF NOT EXISTS ordenes_digitales_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  orden_id INTEGER NOT NULL REFERENCES ordenes_digitales(id),
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad REAL DEFAULT 1,
  precio_unitario REAL NOT NULL,
  importe REAL NOT NULL,
  modificadores_json TEXT DEFAULT '[]', -- ["sin cebolla","extra queso"]
  notas TEXT,
  estado TEXT DEFAULT 'pendiente' CHECK(estado IN ('pendiente','en_preparacion','listo','entregado','cancelado'))
);

CREATE INDEX IF NOT EXISTS idx_ordenes_dig_estado ON ordenes_digitales(estado);
CREATE INDEX IF NOT EXISTS idx_ordenes_dig_tipo ON ordenes_digitales(tipo);

-- ============================================================
-- ZONAS DE ENTREGA (delivery)
-- ============================================================

CREATE TABLE IF NOT EXISTS zonas_entrega (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  costo_envio REAL DEFAULT 0,
  tiempo_estimado INTEGER DEFAULT 30, -- minutos
  radio_km REAL DEFAULT 5,
  activa INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS direcciones_entrega (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER REFERENCES clientes(id),
  sesion_id INTEGER REFERENCES sesiones_cliente(id),
  alias TEXT, -- "Casa", "Oficina"
  direccion TEXT NOT NULL,
  referencia TEXT,
  zona_entrega_id INTEGER REFERENCES zonas_entrega(id),
  lat REAL,
  lng REAL
);

-- ============================================================
-- QR MESAS (token único por mesa)
-- ============================================================

CREATE TABLE IF NOT EXISTS qr_mesas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mesa_id INTEGER NOT NULL UNIQUE REFERENCES mesas(id),
  token TEXT NOT NULL UNIQUE,
  activo INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- COCINA / KDS (Kitchen Display System)
-- ============================================================

CREATE TABLE IF NOT EXISTS cocina_queue (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo_origen TEXT NOT NULL CHECK(tipo_origen IN ('pos','digital')),
  cuenta_id INTEGER REFERENCES cuentas(id),
  orden_digital_id INTEGER REFERENCES ordenes_digitales(id),
  mesa_numero INTEGER,
  items_json TEXT NOT NULL, -- [{producto, cantidad, modificadores, notas}]
  estado TEXT DEFAULT 'pendiente' CHECK(estado IN ('pendiente','en_preparacion','listo','entregado')),
  prioridad INTEGER DEFAULT 0, -- 0=normal, 1=rush
  area TEXT, -- barra, cocina_caliente, cocina_fria
  mesero_nombre TEXT,
  tiempo_estimado INTEGER,
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  inicio_preparacion DATETIME,
  listo_en DATETIME,
  entregado_en DATETIME
);

CREATE INDEX IF NOT EXISTS idx_cocina_estado ON cocina_queue(estado);

-- ============================================================
-- CALIFICACIONES
-- ============================================================

CREATE TABLE IF NOT EXISTS calificaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  orden_id INTEGER REFERENCES ordenes_digitales(id),
  cuenta_id INTEGER REFERENCES cuentas(id),
  estrellas INTEGER NOT NULL CHECK(estrellas BETWEEN 1 AND 5),
  comentario TEXT,
  cliente_nombre TEXT,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- NOTIFICACIONES INTERNAS
-- ============================================================

CREATE TABLE IF NOT EXISTS notificaciones (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  destinatario_tipo TEXT NOT NULL CHECK(destinatario_tipo IN ('mesero','cocina','gerente','cliente')),
  destinatario_id INTEGER,
  titulo TEXT NOT NULL,
  mensaje TEXT,
  tipo TEXT DEFAULT 'info' CHECK(tipo IN ('info','alerta','urgente')),
  leida INTEGER DEFAULT 0,
  datos_json TEXT, -- metadata extra
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);
