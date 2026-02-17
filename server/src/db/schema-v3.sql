-- ============================================================
-- COMPUREST WEB v3 — Órdenes de Compra
-- ============================================================

CREATE TABLE IF NOT EXISTS ordenes_compra (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  folio TEXT UNIQUE,
  proveedor_id INTEGER NOT NULL REFERENCES proveedores(id),
  fecha DATE DEFAULT (date('now','localtime')),
  fecha_entrega DATE,
  subtotal REAL DEFAULT 0,
  iva REAL DEFAULT 0,
  total REAL DEFAULT 0,
  estado TEXT DEFAULT 'pendiente' CHECK(estado IN ('pendiente','aprobada','recibida','cancelada')),
  notas TEXT,
  usuario TEXT,
  created_at DATETIME DEFAULT (datetime('now','localtime'))
);

CREATE TABLE IF NOT EXISTS orden_compra_lineas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  orden_id INTEGER NOT NULL REFERENCES ordenes_compra(id),
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad REAL DEFAULT 1,
  precio_unitario REAL NOT NULL,
  importe REAL NOT NULL,
  cantidad_recibida REAL DEFAULT 0,
  estado TEXT DEFAULT 'activo'
);

CREATE INDEX IF NOT EXISTS idx_ordenes_compra_proveedor ON ordenes_compra(proveedor_id);
CREATE INDEX IF NOT EXISTS idx_ordenes_compra_estado ON ordenes_compra(estado);
CREATE INDEX IF NOT EXISTS idx_orden_compra_lineas_orden ON orden_compra_lineas(orden_id);
