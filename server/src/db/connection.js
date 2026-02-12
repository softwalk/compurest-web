import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dirname, '..', '..', 'compurest.db');

let db;

export function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initializeDb();
  }
  return db;
}

function initializeDb() {
  // Check if tables exist
  const tableCheck = db.prepare(
    "SELECT count(*) as cnt FROM sqlite_master WHERE type='table' AND name='configuracion'"
  ).get();

  if (tableCheck.cnt === 0) {
    console.log('🗄️  Inicializando base de datos...');
    const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
    db.exec(schema);
    console.log('✅ Esquema v1 creado');

    const schemaV2 = readFileSync(join(__dirname, 'schema-v2.sql'), 'utf-8');
    db.exec(schemaV2);
    console.log('✅ Esquema v2 creado (reservaciones, KDS, QR, delivery)');

    const seed = readFileSync(join(__dirname, 'seed.sql'), 'utf-8');
    db.exec(seed);
    console.log('🌱 Datos iniciales v1 insertados');

    const seedV2 = readFileSync(join(__dirname, 'seed-v2.sql'), 'utf-8');
    db.exec(seedV2);
    console.log('🌱 Datos iniciales v2 insertados (QR, zonas entrega, modificadores)');
  }
}

export default getDb;
