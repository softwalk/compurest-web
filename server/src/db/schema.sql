-- ============================================================
-- COMPUREST WEB — Esquema de Base de Datos
-- Migración del sistema COBOL RM/COBOL-85 (KALAMA)
-- ============================================================

PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

-- ============================================================
-- TABLAS DEL SISTEMA (equivale a TABCLA/TABLAS)
-- ============================================================

CREATE TABLE IF NOT EXISTS configuracion (
  clave TEXT PRIMARY KEY,
  valor TEXT NOT NULL,
  descripcion TEXT
);

CREATE TABLE IF NOT EXISTS zonas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT UNIQUE NOT NULL,
  nombre TEXT NOT NULL,
  mesas_json TEXT DEFAULT '[]' -- lista de números de mesa
);

CREATE TABLE IF NOT EXISTS mesas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero INTEGER UNIQUE NOT NULL,
  zona_id INTEGER REFERENCES zonas(id),
  capacidad INTEGER DEFAULT 4,
  estado TEXT DEFAULT 'libre' CHECK(estado IN ('libre','ocupada','reservada','cerrada')),
  mesero_id INTEGER REFERENCES personal(id),
  personas INTEGER DEFAULT 0,
  turno TEXT,
  control TEXT,
  abierta_en DATETIME
);

CREATE TABLE IF NOT EXISTS formas_pago (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT UNIQUE NOT NULL,
  nombre TEXT NOT NULL,
  porcentaje_comision REAL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS turnos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nombre TEXT NOT NULL,
  hora_inicio TEXT,
  hora_fin TEXT,
  activo INTEGER DEFAULT 1
);

-- ============================================================
-- CATÁLOGO DE PRODUCTOS / INSUMOS (equivale a INSUMO/INSCLA)
-- ============================================================

CREATE TABLE IF NOT EXISTS grupos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT UNIQUE NOT NULL,
  nombre TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS productos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  clave TEXT UNIQUE NOT NULL,
  descripcion TEXT NOT NULL,
  grupo_id INTEGER REFERENCES grupos(id),
  tipo TEXT DEFAULT 'insumo' CHECK(tipo IN ('insumo','subproducto','terminado')),
  unidad TEXT DEFAULT 'pza',
  precio_venta REAL DEFAULT 0,
  costo_unitario REAL DEFAULT 0,
  costo_integrado REAL DEFAULT 0,
  contenido REAL DEFAULT 0,
  punto_reorden REAL DEFAULT 0,
  area_produccion TEXT,
  porciones REAL DEFAULT 1,
  activo INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now','localtime')),
  updated_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- RECETAS (equivale a RECETA/RECETI)
-- ============================================================

CREATE TABLE IF NOT EXISTS recetas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  insumo_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad REAL NOT NULL DEFAULT 0,
  unidad TEXT,
  UNIQUE(producto_id, insumo_id)
);

-- ============================================================
-- INVENTARIOS (equivale a MOVACU/MOVALM — 8 almacenes)
-- ============================================================

CREATE TABLE IF NOT EXISTS almacenes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  numero INTEGER UNIQUE NOT NULL CHECK(numero BETWEEN 1 AND 8),
  nombre TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS existencias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  almacen_id INTEGER NOT NULL REFERENCES almacenes(id),
  cantidad REAL DEFAULT 0,
  UNIQUE(producto_id, almacen_id)
);

CREATE TABLE IF NOT EXISTS movimientos_inventario (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  almacen_id INTEGER NOT NULL REFERENCES almacenes(id),
  tipo TEXT NOT NULL CHECK(tipo IN (
    'entrada_compra','entrada_traspaso','entrada_produccion','entrada_ajuste',
    'salida_venta','salida_traspaso','salida_desperdicio','salida_copeo','salida_ajuste'
  )),
  cantidad REAL NOT NULL,
  costo_unitario REAL DEFAULT 0,
  referencia TEXT,
  fecha DATETIME DEFAULT (datetime('now','localtime')),
  usuario TEXT
);

-- ============================================================
-- CLIENTES (equivale a CLIENT/CLIALF)
-- ============================================================

CREATE TABLE IF NOT EXISTS clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT UNIQUE,
  nombre TEXT NOT NULL,
  rfc TEXT,
  direccion TEXT,
  telefono TEXT,
  email TEXT,
  limite_credito REAL DEFAULT 0,
  saldo REAL DEFAULT 0,
  activo INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- PROVEEDORES (equivale a PROVED/PROVEA)
-- ============================================================

CREATE TABLE IF NOT EXISTS proveedores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT UNIQUE,
  nombre TEXT NOT NULL,
  rfc TEXT,
  direccion TEXT,
  telefono TEXT,
  contacto TEXT,
  activo INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- PERSONAL (equivale a PERSON/PERALF)
-- ============================================================

CREATE TABLE IF NOT EXISTS personal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  codigo TEXT UNIQUE NOT NULL,
  nombre TEXT NOT NULL,
  puesto TEXT, -- mesero, cajero, gerente, cocinero, etc.
  password_hash TEXT,
  nivel_acceso INTEGER DEFAULT 1,
  activo INTEGER DEFAULT 1,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS asistencia (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  personal_id INTEGER NOT NULL REFERENCES personal(id),
  fecha DATE NOT NULL,
  hora_entrada TEXT,
  hora_salida TEXT,
  turno TEXT
);

-- ============================================================
-- POS — MOVIMIENTOS / CONSUMOS (equivale a MOVIM/COMAND/CUENTA)
-- ============================================================

CREATE TABLE IF NOT EXISTS cuentas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mesa_id INTEGER NOT NULL REFERENCES mesas(id),
  folio TEXT,
  mesero_id INTEGER REFERENCES personal(id),
  cliente_id INTEGER REFERENCES clientes(id),
  personas INTEGER DEFAULT 0,
  turno TEXT,
  subtotal REAL DEFAULT 0,
  servicio REAL DEFAULT 0,
  iva REAL DEFAULT 0,
  total REAL DEFAULT 0,
  estado TEXT DEFAULT 'abierta' CHECK(estado IN ('abierta','precuenta','cobrada','cancelada')),
  forma_pago_id INTEGER REFERENCES formas_pago(id),
  propina REAL DEFAULT 0,
  abierta_en DATETIME DEFAULT (datetime('now','localtime')),
  cerrada_en DATETIME,
  cancelada_por TEXT,
  motivo_cancelacion TEXT
);

CREATE TABLE IF NOT EXISTS consumos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cuenta_id INTEGER NOT NULL REFERENCES cuentas(id),
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad REAL DEFAULT 1,
  precio_unitario REAL NOT NULL,
  importe REAL NOT NULL,
  referencia TEXT,
  estado TEXT DEFAULT 'activo' CHECK(estado IN ('activo','cancelado','gratis','cortesia')),
  comanda_impresa INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- PEDIDOS (equivale a MOVIP/PEDIDO)
-- ============================================================

CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  folio TEXT UNIQUE,
  cliente_id INTEGER REFERENCES clientes(id),
  vendedor_id INTEGER REFERENCES personal(id),
  fecha_recibido DATE DEFAULT (date('now','localtime')),
  fecha_entrega DATE,
  subtotal REAL DEFAULT 0,
  iva REAL DEFAULT 0,
  total REAL DEFAULT 0,
  estado TEXT DEFAULT 'activo' CHECK(estado IN ('activo','liquidado','cancelado')),
  control TEXT,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS pedido_lineas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad REAL DEFAULT 1,
  precio_unitario REAL NOT NULL,
  importe REAL NOT NULL,
  referencia TEXT,
  estado TEXT DEFAULT 'activo'
);

-- ============================================================
-- FACTURACIÓN (equivale a FACTUR/FACTURR)
-- ============================================================

CREATE TABLE IF NOT EXISTS facturas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  folio TEXT UNIQUE,
  cliente_id INTEGER REFERENCES clientes(id),
  fecha DATE DEFAULT (date('now','localtime')),
  subtotal REAL DEFAULT 0,
  iva REAL DEFAULT 0,
  total REAL DEFAULT 0,
  personas INTEGER,
  estado TEXT DEFAULT 'activa' CHECK(estado IN ('activa','cancelada')),
  cuenta_id INTEGER REFERENCES cuentas(id),
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- CUENTAS x COBRAR (equivale a COBRAN)
-- ============================================================

CREATE TABLE IF NOT EXISTS cuentas_cobrar (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  referencia TEXT,
  importe REAL NOT NULL,
  saldo REAL NOT NULL,
  fecha DATE DEFAULT (date('now','localtime')),
  estado TEXT DEFAULT 'pendiente' CHECK(estado IN ('pendiente','pagada','cancelada'))
);

-- ============================================================
-- CUENTAS x PAGAR / FACTURAS PROVEEDOR (equivale a PAGADO)
-- ============================================================

CREATE TABLE IF NOT EXISTS cuentas_pagar (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  proveedor_id INTEGER NOT NULL REFERENCES proveedores(id),
  num_documento TEXT,
  importe REAL NOT NULL,
  saldo REAL NOT NULL,
  fecha DATE DEFAULT (date('now','localtime')),
  estado TEXT DEFAULT 'pendiente' CHECK(estado IN ('pendiente','pagada','cancelada'))
);

-- ============================================================
-- PÓLIZAS / INGRESOS-EGRESOS (equivale a POLIZA)
-- ============================================================

CREATE TABLE IF NOT EXISTS polizas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL CHECK(tipo IN ('ingreso','egreso')),
  cuenta TEXT,
  num_documento TEXT,
  fecha DATE DEFAULT (date('now','localtime')),
  descripcion TEXT,
  importe REAL NOT NULL,
  iva REAL DEFAULT 0,
  total REAL NOT NULL,
  forma_pago TEXT,
  referencia TEXT,
  usuario TEXT,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- AUDITORÍA (equivale a AUDIT*)
-- ============================================================

CREATE TABLE IF NOT EXISTS auditoria (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL, -- venta, cancelacion, modificacion, acceso, etc.
  entidad TEXT,       -- mesa, pedido, factura, etc.
  entidad_id INTEGER,
  descripcion TEXT,
  usuario TEXT,
  ip TEXT,
  fecha DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- CORTE DE CAJA (equivale a LISCAJ/MOVCAJ)
-- ============================================================

CREATE TABLE IF NOT EXISTS cortes_caja (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha DATE NOT NULL,
  turno TEXT,
  total_ventas REAL DEFAULT 0,
  total_efectivo REAL DEFAULT 0,
  total_tarjeta REAL DEFAULT 0,
  total_cxc REAL DEFAULT 0,
  propinas REAL DEFAULT 0,
  cancelaciones REAL DEFAULT 0,
  cortesias REAL DEFAULT 0,
  fondo_caja REAL DEFAULT 0,
  usuario TEXT,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- ÍNDICES
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_productos_grupo ON productos(grupo_id);
CREATE INDEX IF NOT EXISTS idx_productos_tipo ON productos(tipo);
CREATE INDEX IF NOT EXISTS idx_existencias_producto ON existencias(producto_id);
CREATE INDEX IF NOT EXISTS idx_movimientos_inv_fecha ON movimientos_inventario(fecha);
CREATE INDEX IF NOT EXISTS idx_consumos_cuenta ON consumos(cuenta_id);
CREATE INDEX IF NOT EXISTS idx_cuentas_mesa ON cuentas(mesa_id);
CREATE INDEX IF NOT EXISTS idx_cuentas_estado ON cuentas(estado);
CREATE INDEX IF NOT EXISTS idx_pedidos_estado ON pedidos(estado);
CREATE INDEX IF NOT EXISTS idx_auditoria_fecha ON auditoria(fecha);
