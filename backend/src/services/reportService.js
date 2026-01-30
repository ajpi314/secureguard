import { dbAll, dbGet } from '../config/db.js';
import { getTransporter } from './alertService.js';
import { logger } from '../utils/logger.js';

const REPORT_POLL_INTERVAL_MS = 60 * 60 * 1000; // Check every hour

const generateReportContent = async (companyId, type) => {
    // Determine time window
    const now = Date.now();
    let since = now - 24 * 60 * 60 * 1000; // Default daily
    if (type === 'weekly') since = now - 7 * 24 * 60 * 60 * 1000;
    if (type === 'monthly') since = now - 30 * 24 * 60 * 60 * 1000;

    // Fetch stats
    const alerts = await dbAll(
        `SELECT COUNT(*) as count, type, severity FROM alerts WHERE device_id IN (SELECT id FROM devices WHERE company_id = ?) AND ts >= ? GROUP BY type, severity`,
        [companyId, since]
    );

    const topDevices = await dbAll(
        `SELECT hostname, risk_score FROM devices WHERE company_id = ? ORDER BY risk_score DESC LIMIT 5`,
        [companyId]
    );

    const alertCount = alerts.reduce((sum, r) => sum + r.count, 0);
    const criticalCount = alerts.filter(a => a.severity === 'high').reduce((sum, r) => sum + r.count, 0);

    return `
=== Reporte de Seguridad SecureGuard (${type}) ===
Fecha: ${new Date().toISOString()}

[Resumen]
Alertas Totales: ${alertCount}
Alertas Críticas: ${criticalCount}

[Top Dispositivos Riesgosos]
${topDevices.map(d => `- ${d.hostname}: Score ${d.risk_score}`).join('\n')}

[Detalle de Alertas]
${alerts.map(a => `- ${a.type} (${a.severity}): ${a.count}`).join('\n')}

---
Este es un reporte automático generado por SecureGuard.
`;
};

const sendReport = async (company, type) => {
    if (!company.report_recipients) return;
    const recipients = company.report_recipients.split(',').map(e => e.trim());
    if (!recipients.length) return;

    try {
        const content = await generateReportContent(company.id, type);
        const transporter = getTransporter();

        await transporter.sendMail({
            from: process.env.ALERT_FROM || 'reports@secureguard',
            to: recipients.join(','),
            subject: `[SecureGuard] Reporte ${type == 'daily' ? 'Diario' : type == 'weekly' ? 'Semanal' : 'Mensual'} - ${company.name}`,
            text: content
        });

        logger.info(`Report sent to ${company.name} (${type})`);

        // Update last sent time (schema update might be needed conceptually, but skipping for MVP to specific key in settings json or similar)
        // For MVP we just log it.
    } catch (err) {
        logger.error(`Failed to send report to ${company.name}: ${err.message}`);
    }
};

export const processScheduledReports = async () => {
    try {
        const companies = await dbAll(`SELECT id, name, report_frequency, report_recipients FROM companies WHERE report_frequency IS NOT NULL`);
        const now = new Date();
        const isMonday = now.getDay() === 1;
        const isFirstOfMonth = now.getDate() === 1;
        const hour = now.getHours();

        // Simple scheduler: Run at 8 AM
        if (hour !== 8) return;

        for (const company of companies) {
            const freq = company.report_frequency;
            if (freq === 'daily') await sendReport(company, 'daily');
            if (freq === 'weekly' && isMonday) await sendReport(company, 'weekly');
            if (freq === 'monthly' && isFirstOfMonth) await sendReport(company, 'monthly');
        }
    } catch (err) {
        logger.error('Error processing scheduled reports', err);
    }
};

export const scheduleReports = () => {
    // Run initially for debug/dev if needed, or just schedule
    setInterval(processScheduledReports, REPORT_POLL_INTERVAL_MS);
    logger.info('Report scheduler started (Hourly check)');
};
