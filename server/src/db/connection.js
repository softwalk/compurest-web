import Database from 'better-sqlite3';
import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { config } from '../config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DB_PATH = config.dbPath;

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

  // v3 migration — always run (idempotent with IF NOT EXISTS)
  const schemaV3 = readFileSync(join(__dirname, 'schema-v3.sql'), 'utf-8');
  db.exec(schemaV3);

  // v4 migration — NotebookLM improvements (stock control, fidelización)
  // v4 migration — NotebookLM improvements (stock control, fidelización)
  try {
    const schemaV4 = readFileSync(join(__dirname, 'schema-v4.sql'), 'utf-8');
    db.exec(schemaV4);
  } catch (e) {
    if (!e.message.includes('duplicate column')) {
      console.warn('⚠️ Schema v4 partial:', e.message);
    }
  }

  // v5 migration — Real Authentication (password_hash)
  try {
    const schemaV5 = readFileSync(join(__dirname, 'schema-v5.sql'), 'utf-8');
    db.exec(schemaV5);
  } catch (e) {
    if (!e.message.includes('duplicate column')) {
      console.warn('⚠️ Schema v5 partial:', e.message);
    }
  }
}

export default getDb;
