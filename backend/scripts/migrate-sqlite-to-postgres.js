import dotenv from 'dotenv';
import sqlite3 from 'sqlite3';
import { Pool } from 'pg';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

const DB_PATH = process.env.DB_PATH || './data/secureguard.db';
const PG_HOST = process.env.PGHOST || process.env.POSTGRES_HOST || 'localhost';
const PG_PORT = Number(process.env.PGPORT || process.env.POSTGRES_PORT || 5432);
const PG_DATABASE = process.env.PGDATABASE || process.env.POSTGRES_DB || 'secureguard';
const PG_USER = process.env.PGUSER || process.env.POSTGRES_USER || 'secureguard';
const PG_PASSWORD = process.env.PGPASSWORD || process.env.POSTGRES_PASSWORD || 'secureguard';
const PG_SSL = `${process.env.PGSSL || ''}`.toLowerCase() === 'true';
const DATABASE_URL = process.env.DATABASE_URL || `postgresql://${PG_USER}:${PG_PASSWORD}@${PG_HOST}:${PG_PORT}/${PG_DATABASE}`;

const sqlite = new sqlite3.Database(DB_PATH);
const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: PG_SSL ? { rejectUnauthorized: false } : undefined
});

const readAll = (sql, params = []) =>
  new Promise((resolve, reject) => {
    sqlite.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });

const tables = [
  'companies',
  'users',
  'devices',
  'telemetry',
  'alerts',
  'known_destinations',
  'user_audit',
  'device_assignment_audit'
];

const insertRows = async (table, rows) => {
  if (!rows.length) return;
  const columns = Object.keys(rows[0]);
  const colList = columns.join(', ');
  const placeholders = columns.map((_, i) => `$${i + 1}`).join(', ');
  const sql = `INSERT INTO ${table} (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;
  for (const row of rows) {
    const values = columns.map((col) => row[col]);
    await pool.query(sql, values);
  }
};

const migrate = async () => {
  for (const table of tables) {
    const rows = await readAll(`SELECT * FROM ${table}`);
    await insertRows(table, rows);
  }
  await pool.query(`SELECT setval(pg_get_serial_sequence('telemetry', 'id'), COALESCE(MAX(id), 1)) FROM telemetry`);
};

migrate()
  .then(() => {
    console.log('Migration complete');
    return pool.end();
  })
  .then(() => {
    sqlite.close();
  })
  .catch((err) => {
    console.error('Migration failed', err);
    process.exit(1);
  });
