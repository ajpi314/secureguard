import { v4 as uuidv4 } from 'uuid';
import { dbGet, dbRun, dbAll } from '../config/db.js';
import { generateApiKey, isValidApiKey } from '../utils/security.js';
import { parseEmailList, ensureText } from '../utils/validation.js';
import { logAuditFromRequest } from '../services/auditService.js';

const MAX_COMPANY_NAME_LENGTH = 100;
const MAX_PLAN_LENGTH = 50;

const logAuditEvent = async (req, details) => {
    try {
        await logAuditFromRequest(req, details);
    } catch (e) {
        console.error('Audit Log Failed:', e.message);
    }
};

export const listCompanies = async (req, res) => {
    try {
        const includeApiKey = req.user?.role === 'SUPERADMIN' && `${req.query.includeApiKey || ''}` === 'true';
        const selectFields = includeApiKey
            ? 'id, name, plan, alert_email, alert_recipients, api_key, webhook_url, webhook_type, created_at'
            : 'id, name, plan, alert_email, alert_recipients, webhook_url, webhook_type, report_frequency, report_recipients, created_at';

        // If not superadmin, they might be restricted to their own company,
        // but this endpoint seems designed for a super-view or single-view.
        // The original logic uses resolveCompanyScope (middleware/helper) but we can check req.user.companyId from authMiddleware
        // If the user is SUPERADMIN and requests a specific companyId, we use that.
        // If the user is ADMIN/ANALYST/HR, they are forced to their own companyId.

        let targetCompanyId = req.query.companyId;
        if (req.user.role !== 'SUPERADMIN') {
            targetCompanyId = req.user.companyId;
        }

        const rows = await dbAll(
            `SELECT ${selectFields} FROM companies ${targetCompanyId ? 'WHERE id = ?' : ''}`,
            targetCompanyId ? [targetCompanyId] : []
        );
        const companies = [];
        for (const row of rows) {
            let alertRecipients = row.alert_recipients;
            try {
                const recipientRows = await dbAll(
                    `SELECT email FROM company_alert_recipients WHERE company_id = ?`,
                    [row.id]
                );
                if (recipientRows.length) {
                    alertRecipients = recipientRows.map((entry) => entry.email).join(',');
                }
            } catch (e) {
                // fallback to stored column
            }
            companies.push({
                id: row.id,
                name: row.name,
                plan: row.plan,
                alertEmail: row.alert_email,
                alertRecipients,
                webhookUrl: row.webhook_url,
                webhookType: row.webhook_type,
                reportFrequency: row.report_frequency,
                reportRecipients: row.report_recipients,
                createdAt: row.created_at,
                apiKey: includeApiKey ? row.api_key : undefined
            });
        }
        res.json({ companies });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const upsertCompany = async (req, res) => {
    const { id, name, plan, alertEmail, alertRecipients, apiKey, webhookUrl, webhookType } = req.body || {};

    // Security check: Non-SuperAdmins can only update their own company
    if (req.user.role !== 'SUPERADMIN') {
        const targetId = id; // upsert usually provides ID
        if (targetId && targetId !== req.user.companyId) {
            return res.status(403).json({ error: 'forbidden_company_access' });
        }
        if (!id) {
            return res.status(403).json({ error: 'forbidden_create_company' });
        }
    }

    const nameValue = ensureText(name, MAX_COMPANY_NAME_LENGTH);
    if (!nameValue) return res.status(400).json({ error: 'missing_name' });
    const planValue = plan ? ensureText(plan, MAX_PLAN_LENGTH) : null;
    if (planValue === null) return res.status(400).json({ error: 'invalid_plan' });
    const companyId = id || `org-${uuidv4()}`;
    const now = Date.now();
    const { emails: alertEmailList, invalid: invalidAlertEmail } = parseEmailList(alertEmail);
    if (alertEmail && invalidAlertEmail.length) {
        return res.status(400).json({ error: 'invalid_alert_email' });
    }
    const { emails: recipientList, invalid: invalidRecipients } = parseEmailList(alertRecipients);
    if (alertRecipients && invalidRecipients.length) {
        return res.status(400).json({ error: 'invalid_alert_recipients' });
    }
    const normalizedAlertEmail = alertEmailList.length ? alertEmailList[0] : null;
    const normalizedAlertRecipients = recipientList.length
        ? recipientList.join(',')
        : (alertEmailList.length > 1 ? alertEmailList.join(',') : null);
    const trimmedApiKey = apiKey ? `${apiKey}`.trim() : null;
    if (trimmedApiKey && !isValidApiKey(trimmedApiKey)) {
        return res.status(400).json({ error: 'invalid_api_key' });
    }

    // Webhook Validation
    const normalizedWebhookUrl = webhookUrl ? `${webhookUrl}`.trim() : null;
    const normalizedWebhookType = webhookType ? `${webhookType}`.trim() : 'teams';

    try {
        const existing = await dbGet(`SELECT id, api_key FROM companies WHERE id = ?`, [companyId]);
        const nextApiKey = trimmedApiKey || existing?.api_key || generateApiKey();

        if (existing) {
            await dbRun(
                `UPDATE companies SET name = ?, plan = ?, alert_email = ?, alert_recipients = ?, api_key = ?, webhook_url = ?, webhook_type = ? WHERE id = ?`,
                [nameValue, planValue || 'MVP', normalizedAlertEmail, normalizedAlertRecipients, nextApiKey, normalizedWebhookUrl, normalizedWebhookType, companyId]
            );
        } else {
            if (req.user.role !== 'SUPERADMIN') return res.status(403).json({ error: 'forbidden_create' });

            await dbRun(
                `INSERT INTO companies (id, name, plan, alert_email, alert_recipients, api_key, webhook_url, webhook_type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [companyId, nameValue, planValue || 'MVP', normalizedAlertEmail, normalizedAlertRecipients, nextApiKey, normalizedWebhookUrl, normalizedWebhookType, now]
            );
        }

        await dbRun(`DELETE FROM company_alert_recipients WHERE company_id = ?`, [companyId]);
        if (recipientList.length) {
            for (const email of recipientList) {
                await dbRun(
                    `INSERT OR IGNORE INTO company_alert_recipients (company_id, email, added_at, added_by, added_by_email)
                     VALUES (?, ?, ?, ?, ?)`,
                    [companyId, email, now, req.user?.id || null, req.user?.email || null]
                );
            }
        }
        const company = await dbGet(
            `SELECT id, name, plan, alert_email, alert_recipients, api_key, webhook_url, webhook_type, created_at FROM companies WHERE id = ?`,
            [companyId]
        );
        await logAuditEvent(req, {
            companyId,
            action: 'company_upsert',
            targetType: 'company',
            targetId: companyId,
            metadata: { name: nameValue, plan: planValue || 'MVP', alertEmail: normalizedAlertEmail, alertRecipients: normalizedAlertRecipients, webhookType: normalizedWebhookType }
        });
        res.json({
            company: {
                id: company.id,
                name: company.name,
                plan: company.plan,
                alertEmail: company.alert_email,
                alertRecipients: company.alert_recipients,
                apiKey: company.api_key,
                webhookUrl: company.webhook_url,
                webhookType: company.webhook_type,
                createdAt: company.created_at
            }
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const rotateApiKey = async (req, res) => {
    const companyId = req.params.id;
    if (!companyId) return res.status(400).json({ error: 'missing_company_id' });

    // Security check
    if (req.user.role !== 'SUPERADMIN' && req.user.companyId !== companyId) {
        return res.status(403).json({ error: 'forbidden_access' });
    }

    try {
        const newKey = generateApiKey();
        await dbRun(`UPDATE companies SET api_key = ? WHERE id = ?`, [newKey, companyId]);
        await logAuditEvent(req, {
            companyId,
            action: 'company_rotate_key',
            targetType: 'company',
            targetId: companyId,
            metadata: { newKey_prefix: newKey.substring(0, 4) }
        });
        res.json({ companyId, apiKey: newKey });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getSchedule = async (req, res) => {
    const companyId = req.params.id;
    if (!companyId) return res.status(400).json({ error: 'missing_company_id' });
    try {
        const row = await dbGet(`SELECT schedule_json FROM companies WHERE id = ?`, [companyId]);

        let schedule = {};
        try {
            schedule = row?.schedule_json ? JSON.parse(row.schedule_json) : {};
        } catch (e) {
            schedule = {};
        }

        // [FIX] Force Default Schedule if 'days' is missing
        if (!schedule.days || !Array.isArray(schedule.days) || schedule.days.length === 0) {
            schedule = {
                timezone: 'UTC-4',
                toleranceMinutes: 15,
                lunchToleranceMinutes: 15,
                days: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(id => ({
                    id,
                    enabled: true,
                    shiftStart: '09:00',
                    shiftEnd: '18:00',
                    lunchStart: '13:00',
                    lunchDuration: 60
                }))
            };
            // Optional: Auto-save this default to DB so next fetch is fast? 
            // For now, just returning it is enough for UI.
        }

        res.json({ schedule });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const updateSchedule = async (req, res) => {
    const companyId = req.params.id;
    const { schedule } = req.body;
    if (!companyId) return res.status(400).json({ error: 'missing_company_id' });
    try {
        await dbRun(`UPDATE companies SET schedule_json = ? WHERE id = ?`, [JSON.stringify(schedule || {}), companyId]);
        await logAuditEvent(req, {
            companyId,
            action: 'company_update_schedule',
            targetType: 'company',
            targetId: companyId,
            metadata: { schedule_keys: Object.keys(schedule || {}) }
        });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const updateReportConfig = async (req, res) => {
    const companyId = req.params.id;
    const { frequency, recipients } = req.body;
    if (!companyId) return res.status(400).json({ error: 'missing_company_id' });

    // Security check
    if (req.user.role !== 'SUPERADMIN' && req.user.companyId !== companyId) {
        return res.status(403).json({ error: 'forbidden_access' });
    }

    try {
        await dbRun(
            `UPDATE companies SET report_frequency = ?, report_recipients = ? WHERE id = ?`,
            [frequency, recipients, companyId]
        );
        await logAuditEvent(req, {
            companyId,
            action: 'company_update_reports',
            targetType: 'company',
            targetId: companyId,
            metadata: { frequency, recipients }
        });
        res.json({ success: true });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const ensureCompanyAccess = (req, companyId) => {
    if (req.user.role === 'SUPERADMIN') return true;
    return req.user.companyId === companyId;
};

const syncCompanyAlertRecipients = async (companyId) => {
    const rows = await dbAll(
        `SELECT email FROM company_alert_recipients WHERE company_id = ? ORDER BY email`,
        [companyId]
    );
    const csv = rows.map((row) => row.email).join(',');
    await dbRun(`UPDATE companies SET alert_recipients = ? WHERE id = ?`, [csv || null, companyId]);
    return rows;
};

export const listAlertRecipients = async (req, res) => {
    const companyId = req.params.id;
    if (!companyId) return res.status(400).json({ error: 'missing_company_id' });
    if (!ensureCompanyAccess(req, companyId)) return res.status(403).json({ error: 'forbidden_company_access' });
    try {
        const rows = await dbAll(
            `SELECT email, added_at, added_by, added_by_email FROM company_alert_recipients WHERE company_id = ? ORDER BY email`,
            [companyId]
        );
        res.json({
            recipients: rows.map((row) => ({
                email: row.email,
                addedAt: row.added_at,
                addedBy: row.added_by,
                addedByEmail: row.added_by_email
            }))
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const addAlertRecipients = async (req, res) => {
    const companyId = req.params.id;
    const input = req.body || {};
    if (!companyId) return res.status(400).json({ error: 'missing_company_id' });
    if (!ensureCompanyAccess(req, companyId)) return res.status(403).json({ error: 'forbidden_company_access' });
    const list = Array.isArray(input.emails) ? input.emails : [input.email];
    const { emails, invalid } = parseEmailList(list.join(','));
    if (!emails.length || invalid.length) {
        return res.status(400).json({ error: 'invalid_alert_recipients', invalid });
    }
    const now = Date.now();
    try {
        for (const email of emails) {
            await dbRun(
                `INSERT OR IGNORE INTO company_alert_recipients (company_id, email, added_at, added_by, added_by_email)
                 VALUES (?, ?, ?, ?, ?)`,
                [companyId, email, now, req.user?.id || null, req.user?.email || null]
            );
        }
        const rows = await syncCompanyAlertRecipients(companyId);
        await logAuditEvent(req, {
            companyId,
            action: 'company_alert_recipient_add',
            targetType: 'company',
            targetId: companyId,
            metadata: { emails }
        });
        res.json({
            recipients: rows.map((row) => ({ email: row.email }))
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const removeAlertRecipient = async (req, res) => {
    const companyId = req.params.id;
    const email = `${req.params.email || ''}`.trim().toLowerCase();
    if (!companyId) return res.status(400).json({ error: 'missing_company_id' });
    if (!email) return res.status(400).json({ error: 'missing_email' });
    if (!ensureCompanyAccess(req, companyId)) return res.status(403).json({ error: 'forbidden_company_access' });
    try {
        await dbRun(
            `DELETE FROM company_alert_recipients WHERE company_id = ? AND email = ?`,
            [companyId, email]
        );
        const rows = await syncCompanyAlertRecipients(companyId);
        await logAuditEvent(req, {
            companyId,
            action: 'company_alert_recipient_remove',
            targetType: 'company',
            targetId: companyId,
            metadata: { email }
        });
        res.json({
            recipients: rows.map((row) => ({ email: row.email }))
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const testWebhook = async (req, res) => {
    const companyId = req.params.id;
    if (!companyId) return res.status(400).json({ error: 'missing_company_id' });
    if (!ensureCompanyAccess(req, companyId)) return res.status(403).json({ error: 'forbidden_company_access' });

    try {
        const company = await dbGet(`SELECT webhook_url, webhook_type FROM companies WHERE id = ?`, [companyId]);
        if (!company || !company.webhook_url) {
            return res.status(400).json({ error: 'no_webhook_configured' });
        }

        const payload = {
            "@type": "MessageCard",
            "@context": "http://schema.org/extensions",
            "themeColor": "0076D7",
            "summary": "Prueba de Conexión SecureGuard",
            "sections": [{
                "activityTitle": "✅ SecureGuard: Prueba de Conexión Exitosa",
                "activitySubtitle": "Configuración de Webhook Verificada",
                "facts": [
                    { "name": "Empresa", "value": companyId },
                    { "name": "Estado", "value": "Conectado" }
                ],
                "markdown": true
            }]
        };

        const response = await fetch(company.webhook_url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            const text = await response.text();
            throw new Error(`Teams devolvió error ${response.status}: ${text.substring(0, 100)}`);
        }

        await logAuditEvent(req, {
            companyId,
            action: 'company_webhook_test',
            targetType: 'company',
            targetId: companyId,
            metadata: { success: true }
        });

        res.json({ success: true, message: 'test_sent' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
