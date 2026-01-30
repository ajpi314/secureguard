import { exec } from 'child_process';
import path from 'path';
import fs from 'fs';
import { promisify } from 'util';
import moment from 'moment';
import { logger } from '../utils/logger.js';

const execAsync = promisify(exec);
const BACKUP_DIR = process.env.BACKUP_DIR || './backups';

// Ensure backup dir exists
if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

const backupDatabase = async () => {
    const timestamp = moment().format('YYYY-MM-DD_HH-mm-ss');
    const dumpFile = path.join(BACKUP_DIR, `db_backup_${timestamp}.sql`);

    // Command dependent on DB_PROVIDER
    // For Postgres
    const cmd = `pg_dump -U ${process.env.DB_USER || 'postgres'} -h ${process.env.DB_HOST || 'localhost'} ${process.env.DB_NAME || 'secureguard'} > "${dumpFile}"`;

    try {
        logger.info('Starting DB backup...');
        if (process.env.DB_PROVIDER === 'sqlite') {
            // Simple copy for SQLite
            fs.copyFileSync('./secureguard.db', dumpFile + '.db');
        } else {
            // Postgres Dump
            // Note: PGPASSWORD should be set in env or .pgpass for non-interactive
            await execAsync(cmd, { env: { ...process.env, PGPASSWORD: process.env.DB_PASSWORD } });
        }
        logger.info(`DB Backup created: ${dumpFile}`);
        return dumpFile;
    } catch (err) {
        logger.error('DB Backup failed', err);
        throw err;
    }
};

const rotateBackups = async () => {
    // Keep last 7 days
    const files = fs.readdirSync(BACKUP_DIR);
    const now = moment();

    files.forEach(file => {
        const filePath = path.join(BACKUP_DIR, file);
        const stats = fs.statSync(filePath);
        const daysOld = now.diff(moment(stats.mtime), 'days');

        if (daysOld > 7) {
            fs.unlinkSync(filePath);
            logger.info(`Rotated (deleted) old backup: ${file}`);
        }
    });
};

const run = async () => {
    try {
        await backupDatabase();
        await rotateBackups();
        logger.info('Backup routine completed successfully.');
        process.exit(0);
    } catch (err) {
        logger.error('Backup routine failed.', err);
        process.exit(1);
    }
};

run();
