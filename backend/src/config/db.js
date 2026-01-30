import sqlite3 from 'sqlite3';
import pg from 'pg';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const DB_PROVIDER = (process.env.DB_PROVIDER || 'sqlite').toLowerCase();

let sqliteDb;
let pgPool;

if (DB_PROVIDER === 'postgres') {
    const { Pool } = pg;
    pgPool = new Pool({
        user: process.env.PGUSER || process.env.DB_USER,
        host: process.env.PGHOST || process.env.DB_HOST,
        database: process.env.PGDATABASE || process.env.DB_NAME,
        password: process.env.PGPASSWORD || process.env.DB_PASSWORD,
        port: Number(process.env.PGPORT || process.env.DB_PORT || 5432),
    });
    console.log(`[DB] Connected to PostgreSQL at ${pgPool.options.host}:${pgPool.options.port}`);
} else {
    const dbPath = path.resolve(process.env.DB_PATH || './data/secureguard.db');
    sqliteDb = new sqlite3.Database(dbPath, (err) => {
        if (err) console.error('[DB] SQLite Open Error:', err.message);
        else console.log(`[DB] Connected to SQLite at ${dbPath}`);
    });
}

// Helper: Normalize query params for Postgres ($1, $2...) vs SQLite (?)
const normalizeQuery = (sql) => {
    if (DB_PROVIDER !== 'postgres') return sql;
    let index = 1;
    return sql.replace(/\?/g, () => `$${index++}`);
};

/**
 * Converts SQLite's INSERT OR IGNORE to database-agnostic syntax
 * SQLite: INSERT OR IGNORE INTO table (cols) VALUES (?)
 * PostgreSQL: INSERT INTO table (cols) VALUES (?) ON CONFLICT DO NOTHING
 */
const normalizeInsertIgnore = (sql) => {
    if (DB_PROVIDER !== 'postgres') return sql;
    // Handle INSERT OR IGNORE
    if (/INSERT\s+OR\s+IGNORE\s+INTO/i.test(sql)) {
        // Remove trailing semicolon if present
        let cleanSql = sql.trim();
        if (cleanSql.endsWith(';')) cleanSql = cleanSql.slice(0, -1);
        return cleanSql.replace(/INSERT\s+OR\s+IGNORE\s+INTO/gi, 'INSERT INTO') + ' ON CONFLICT DO NOTHING';
    }
    return sql;
};

export const dbRun = async (sql, params = []) => {
    sql = normalizeInsertIgnore(sql); // Handle INSERT OR IGNORE
    if (DB_PROVIDER === 'postgres') {
        const client = await pgPool.connect();
        try {
            const queryText = normalizeQuery(sql);
            await client.query(queryText, params);
        } finally {
            client.release();
        }
    } else {
        return new Promise((resolve, reject) => {
            sqliteDb.run(sql, params, function (err) {
                if (err) return reject(err);
                resolve(this);
            });
        });
    }
};

export const dbGet = async (sql, params = []) => {
    if (DB_PROVIDER === 'postgres') {
        const client = await pgPool.connect();
        try {
            const queryText = normalizeQuery(sql);
            const res = await client.query(queryText, params);
            return res.rows[0];
        } finally {
            client.release();
        }
    } else {
        return new Promise((resolve, reject) => {
            sqliteDb.get(sql, params, (err, row) => {
                if (err) return reject(err);
                resolve(row);
            });
        });
    }
};

export const dbAll = async (sql, params = []) => {
    if (DB_PROVIDER === 'postgres') {
        const client = await pgPool.connect();
        try {
            const queryText = normalizeQuery(sql);
            const res = await client.query(queryText, params);
            return res.rows;
        } finally {
            client.release();
        }
    } else {
        return new Promise((resolve, reject) => {
            sqliteDb.all(sql, params, (err, rows) => {
                if (err) return reject(err);
                resolve(rows);
            });
        });
    }
};

// Kept for compatibility if used elsewhere, but initDb seems to handle columns now
export const ensureColumns = async (tableName, columns) => {
    for (const [colName, colType] of columns) {
        try {
            let type = colType;
            if (DB_PROVIDER === 'postgres') {
                if (colType.includes('AUTOINCREMENT')) type = 'SERIAL PRIMARY KEY';
                if (colType === 'BIGINT') type = 'BIGINT';
            }
            await dbRun(`ALTER TABLE ${tableName} ADD COLUMN ${colName} ${type}`);
        } catch (err) {
            // Ignore
        }
    }
};

export const db = DB_PROVIDER === 'postgres' ? pgPool : sqliteDb;
