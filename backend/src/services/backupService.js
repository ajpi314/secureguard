
import path from 'path';
import fs from 'fs';
import { dbRun } from '../config/db.js';
import { logger } from '../utils/logger.js';

const BACKUP_DIR = path.resolve(process.env.BACKUP_DIR || './data/backups');
const BACKUP_RETENTION_DAYS = 7;
const BACKUP_CRON_HOUR = 3; // 3 AM

// Ensure backup dir exists
if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

export const runBackup = async () => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `backup-${timestamp}.db`;
    const targetPath = path.join(BACKUP_DIR, filename);

    logger.info(`[BACKUP] Starting backup to ${targetPath}...`);
    const start = Date.now();

    try {
        // SQLite "VACUUM INTO" creates a safe backup even while DB is active (Hot Backup)
        await dbRun(`VACUUM INTO ?`, [targetPath]);

        const duration = Date.now() - start;
        const stats = fs.statSync(targetPath);
        const sizeMb = (stats.size / 1024 / 1024).toFixed(2);

        logger.info(`[BACKUP] Success! Size: ${sizeMb} MB. Duration: ${duration}ms.`);

        // Cleanup old backups
        await cleanupOldBackups();
    } catch (err) {
        logger.error(`[BACKUP] Failed: ${err.message}`);
    }
};

const cleanupOldBackups = async () => {
    try {
        const files = fs.readdirSync(BACKUP_DIR);
        const now = Date.now();
        let deleted = 0;

        for (const file of files) {
            if (!file.startsWith('backup-') || !file.endsWith('.db')) continue;

            const filePath = path.join(BACKUP_DIR, file);
            const stats = fs.statSync(filePath);
            const ageDays = (now - stats.mtimeMs) / (1000 * 60 * 60 * 24);

            if (ageDays > BACKUP_RETENTION_DAYS) {
                fs.unlinkSync(filePath);
                deleted++;
            }
        }
        if (deleted > 0) logger.info(`[BACKUP] Cleaned up ${deleted} old backups.`);
    } catch (err) {
        logger.warn(`[BACKUP] Cleanup warning: ${err.message}`);
    }
};

// Simple interval scheduler (avoids 'node-cron' dependency dependency hell)
export const startBackupService = () => {
    // Determine milliseconds until next 3 AM
    const now = new Date();
    const nextRun = new Date(now);
    nextRun.setHours(BACKUP_CRON_HOUR, 0, 0, 0);

    if (nextRun <= now) {
        nextRun.setDate(now.getDate() + 1);
    }

    const delay = nextRun.getTime() - now.getTime();
    logger.info(`[BACKUP] Service Initialized. Next run in ${(delay / 1000 / 60 / 60).toFixed(2)} hours.`);

    setTimeout(() => {
        runBackup();
        // Afterward run every 24h
        setInterval(runBackup, 24 * 60 * 60 * 1000);
    }, delay);
};
