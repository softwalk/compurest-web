-- ============================================================
-- SCHEMA v4 — NotebookLM Improvements
-- Bloqueo de stock, Platos 86, Ventas Perdidas, Fidelización
-- ============================================================

-- Nuevas columnas en productos para control de stock
ALTER TABLE productos ADD COLUMN suspendido_86 INTEGER DEFAULT 0;
ALTER TABLE productos ADD COLUMN suspendido_86_motivo TEXT;
ALTER TABLE productos ADD COLUMN suspendido_86_por TEXT;
ALTER TABLE productos ADD COLUMN suspendido_86_en DATETIME;
ALTER TABLE productos ADD COLUMN nivel_minimo_critico REAL DEFAULT 5;
ALTER TABLE productos ADD COLUMN bloquear_sin_stock INTEGER DEFAULT 0;

-- ============================================================
-- VENTAS PERDIDAS — registra intentos de venta sin stock
-- ============================================================
CREATE TABLE IF NOT EXISTS ventas_perdidas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad_solicitada REAL DEFAULT 1,
  motivo TEXT DEFAULT 'sin_stock',
  mesa_id INTEGER,
  mesero_id INTEGER,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

CREATE INDEX IF NOT EXISTS idx_ventas_perdidas_producto ON ventas_perdidas(producto_id);
CREATE INDEX IF NOT EXISTS idx_ventas_perdidas_fecha ON ventas_perdidas(created_at);

-- ============================================================
-- ALERTAS DE STOCK — historial de alertas bajo stock
-- ============================================================
CREATE TABLE IF NOT EXISTS alertas_stock (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  almacen_id INTEGER REFERENCES almacenes(id),
  tipo TEXT DEFAULT 'bajo_stock',
  stock_actual REAL,
  nivel_critico REAL,
  atendida INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

-- ============================================================
-- FIDELIZACIÓN — CRM básico con puntos
-- ============================================================
CREATE TABLE IF NOT EXISTS fidelizacion_config (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  puntos_por_peso REAL DEFAULT 0.1,
  puntos_canjeables_min INTEGER DEFAULT 100,
  valor_punto REAL DEFAULT 0.5,
  nivel_bronce_puntos INTEGER DEFAULT 0,
  nivel_plata_puntos INTEGER DEFAULT 500,
  nivel_oro_puntos INTEGER DEFAULT 2000,
  nivel_platino_puntos INTEGER DEFAULT 5000,
  activo INTEGER DEFAULT 1
);

CREATE TABLE IF NOT EXISTS fidelizacion_puntos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  tipo TEXT NOT NULL CHECK(tipo IN ('acumulado','canjeado','ajuste','bono')),
  puntos INTEGER NOT NULL,
  referencia TEXT,
  cuenta_id INTEGER,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

CREATE INDEX IF NOT EXISTS idx_fidelizacion_cliente ON fidelizacion_puntos(cliente_id);

-- Columnas de fidelización en clientes
ALTER TABLE clientes ADD COLUMN puntos_acumulados INTEGER DEFAULT 0;
ALTER TABLE clientes ADD COLUMN nivel_fidelizacion TEXT DEFAULT 'bronce';
ALTER TABLE clientes ADD COLUMN fecha_ultimo_nivel DATETIME;

-- Seed config de fidelización
INSERT OR IGNORE INTO fidelizacion_config (id, puntos_por_peso, puntos_canjeables_min, valor_punto) VALUES (1, 0.1, 100, 0.5);

-- ============================================================
-- SOBREGIROS — registro de ventas forzadas sin stock
-- ============================================================
CREATE TABLE IF NOT EXISTS sobregiros_autorizados (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cuenta_id INTEGER,
  cantidad REAL,
  autorizado_por TEXT NOT NULL,
  motivo TEXT,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);
