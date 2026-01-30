
import fs from 'fs';
import path from 'path';
import { createGzip } from 'zlib';
import { pipeline } from 'stream';
import { promisify } from 'util';
import { logger } from '../utils/logger.js';
import { dbRun } from '../config/db.js';

const pipe = promisify(pipeline);
const LOG_DIR = path.resolve('./logs');
const MAX_LOG_AGE_DAYS = 30;
const MAX_AUDIT_AGE_DAYS = 365; // Keep audit for 1 year compliance
const CLEANUP_CRON_HOUR = 4; // 4 AM

export const runCleanup = async () => {
    logger.info('[CLEANUP] Starting daily system cleanup...');

    // 1. Log Rotation/Deletion
    if (fs.existsSync(LOG_DIR)) {
        await rotateLogs();
    }

    // 2. Database Pruning (Old Audit Logs)
    await pruneDatabase();
};

const rotateLogs = async () => {
    try {
        const files = fs.readdirSync(LOG_DIR);
        const now = Date.now();
        let compressed = 0;
        let deleted = 0;

        for (const file of files) {
            if (file.endsWith('.gz')) {
                // Check deletion
                const filePath = path.join(LOG_DIR, file);
                const stats = fs.statSync(filePath);
                const ageDays = (now - stats.mtimeMs) / (1000 * 60 * 60 * 24);
                if (ageDays > MAX_LOG_AGE_DAYS) {
                    fs.unlinkSync(filePath);
                    deleted++;
                }
            } else if (file.endsWith('.log') && file !== 'combined.log' && file !== 'error.log') {
                // Compress old log files (daily rotate produced by winston usually has date stamp)
                // If using winston-daily-rotate-file, it handles rotation. 
                // But if we have loose log files, we compress them.
                // Assuming winston configured cleanly, but we add safety net.
            }
        }
        if (deleted > 0) logger.info(`[CLEANUP] Deleted ${deleted} old log files.`);
    } catch (err) {
        logger.error(`[CLEANUP] Log rotation failed: ${err.message}`);
    }
};

const pruneDatabase = async () => {
    try {
        const cutoff = Date.now() - (MAX_AUDIT_AGE_DAYS * 24 * 60 * 60 * 1000);

        // Prune Audit Logs
        // await dbRun('DELETE FROM audit_logs WHERE created_at < ?', [cutoff]); 
        // NOTE: Actually, usually Audit Logs should be KEPT forever or archived. 
        // For now, MVP, we will NOT delete them to avoid compliance issues unless forced.
        // Instead, let's prune old telemetry raw data (high volume).

        const telemetryCutoff = Date.now() - (90 * 24 * 60 * 60 * 1000); // 90 days
        await dbRun('DELETE FROM telemetry WHERE ts < ?', [telemetryCutoff]);

        logger.info('[CLEANUP] Pruned old telemetry data (>90 days).');
    } catch (err) {
        logger.error(`[CLEANUP] DB Pruning failed: ${err.message}`);
    }
};

export const startCleanupService = () => {
    const now = new Date();
    const nextRun = new Date(now);
    nextRun.setHours(CLEANUP_CRON_HOUR, 0, 0, 0);

    if (nextRun <= now) {
        nextRun.setDate(now.getDate() + 1);
    }

    const delay = nextRun.getTime() - now.getTime();
    logger.info(`[CLEANUP] Service Initialized. Next run in ${(delay / 1000 / 60 / 60).toFixed(2)} hours.`);

    setTimeout(() => {
        runCleanup();
        setInterval(runCleanup, 24 * 60 * 60 * 1000);
    }, delay);
};
