import { dbRun, dbGet } from '../config/db.js';
import { logger } from '../utils/logger.js';

const CLEANUP_RULES = {
    telemetry: 30, // days
    alerts_resolved: 90, // days
    audit_logs: 365 // days
};

const cleanup = async () => {
    const now = Date.now();
    logger.info('Starting Data Cleanup Job...');

    try {
        // 1. Telemetry
        const telemetryThreshold = now - (CLEANUP_RULES.telemetry * 24 * 60 * 60 * 1000);
        await dbRun('DELETE FROM telemetry WHERE ts < ?', [telemetryThreshold]);
        logger.info(`Cleaned old telemetry (< ${CLEANUP_RULES.telemetry} days).`);

        // 2. Resolved Alerts
        const alertThreshold = now - (CLEANUP_RULES.alerts_resolved * 24 * 60 * 60 * 1000);
        await dbRun("DELETE FROM alerts WHERE status = 'resolved' AND ts < ?", [alertThreshold]);
        logger.info(`Cleaned resolved alerts (< ${CLEANUP_RULES.alerts_resolved} days).`);

        // 3. Audit Logs
        const auditThreshold = now - (CLEANUP_RULES.audit_logs * 24 * 60 * 60 * 1000);
        await dbRun('DELETE FROM audit_log WHERE ts < ?', [auditThreshold]);
        logger.info(`Cleaned audit logs (< ${CLEANUP_RULES.audit_logs} days).`);

        logger.info('Cleanup Job Completed.');
        process.exit(0);
    } catch (err) {
        logger.error('Cleanup Job Failed', err);
        process.exit(1);
    }
};

cleanup();
