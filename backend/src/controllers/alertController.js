import { dbAll, dbGet, dbRun } from '../config/db.js';
import { parseJson } from '../utils/parsers.js';
import { resolveCompanyScope, resolveUserScope } from '../middleware/auth.js';
import { logAuditEvent } from '../services/auditService.js';
import { processOutboxRow } from '../services/alertService.js';

export const listAlerts = async (req, res) => {
    try {
        const status = req.query.status;
        const companyId = resolveCompanyScope(req, req.query.companyId);
        const userScope = resolveUserScope(req);
        const filters = [];
        const params = [];
        if (status) {
            filters.push('a.status = ?');
            params.push(status);
        }
        if (companyId) {
            filters.push('d.company_id = ?');
            params.push(companyId);
        }
        if (userScope) {
            const userFilters = [];
            if (userScope.userId) {
                userFilters.push('d.assigned_user_id = ?');
                params.push(userScope.userId);
            }
            if (userScope.handle) {
                userFilters.push('d.username = ?');
                params.push(userScope.handle);
            }
            if (userFilters.length) {
                filters.push(`(${userFilters.join(' OR ')})`);
            }
        }
        const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
        const rows = await dbAll(
            `SELECT a.*, d.hostname FROM alerts a LEFT JOIN devices d ON a.device_id = d.id ${whereClause} ORDER BY a.ts DESC LIMIT 200`,
            params
        );
        const alerts = rows.map((row) => ({
            id: row.id,
            deviceId: row.device_id,
            hostname: row.hostname,
            ts: row.ts,
            severity: row.severity,
            type: row.type,
            status: row.status,
            ackBy: row.ack_by,
            ackAt: row.ack_at,
            score: row.score,
            assignedTo: row.assigned_to,
            assignedAt: row.assigned_at,
            occurrenceCount: Number(row.occurrence_count || 1),
            lastOccurrenceAt: row.last_occurrence_at || row.ts,
            details: parseJson(row.details_json, {})
        }));
        res.json({ alerts });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const updateAlertStatus = async (req, res) => {
    const { id } = req.params;
    const { status, user } = req.body;
    if (!status) return res.status(400).json({ error: 'missing_status' });
    try {
        const alertRow = await dbGet(
            `SELECT a.id, d.company_id FROM alerts a JOIN devices d ON a.device_id = d.id WHERE a.id = ?`,
            [id]
        );
        if (!alertRow) return res.status(404).json({ error: 'alert_not_found' });
        const companyScope = resolveCompanyScope(req, null);
        if (companyScope && alertRow.company_id !== companyScope) {
            return res.status(403).json({ error: 'forbidden' });
        }
        await dbRun(
            `UPDATE alerts SET status = ?, ack_by = ?, ack_at = ? WHERE id = ?`,
            [status, user || null, status === 'resolved' ? Date.now() : null, id]
        );
        await logAuditEvent({
            companyId: alertRow.company_id,
            actorId: req.user.sub,
            actorName: req.user.name,
            actorEmail: req.user.email,
            actorRole: req.user.role,
            action: 'alert_status',
            targetType: 'alert',
            targetId: id,
            metadata: { status },
            ip: req.ip,
            userAgent: req.headers['user-agent']
        });
        res.json({ status: 'ok' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const assignAlert = async (req, res) => {
    const { id } = req.params;
    const { assignedTo } = req.body || {};
    try {
        const existing = await dbGet(
            `SELECT a.status, d.company_id FROM alerts a JOIN devices d ON a.device_id = d.id WHERE a.id = ?`,
            [id]
        );
        if (!existing) return res.status(404).json({ error: 'alert_not_found' });
        const companyScope = resolveCompanyScope(req, null);
        if (companyScope && existing.company_id !== companyScope) {
            return res.status(403).json({ error: 'forbidden' });
        }
        const nextStatus = existing.status === 'active' && assignedTo ? 'investigating' : existing.status;
        await dbRun(
            `UPDATE alerts SET assigned_to = ?, assigned_at = ?, status = ? WHERE id = ?`,
            [assignedTo || null, assignedTo ? Date.now() : null, nextStatus, id]
        );
        await logAuditEvent({
            companyId: existing.company_id,
            actorId: req.user.sub,
            actorName: req.user.name,
            actorEmail: req.user.email,
            actorRole: req.user.role,
            action: 'alert_assign',
            targetType: 'alert',
            targetId: id,
            metadata: { assignedTo: assignedTo || null, status: nextStatus },
            ip: req.ip,
            userAgent: req.headers['user-agent']
        });
        res.json({ status: 'ok', assignedTo: assignedTo || null, nextStatus });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const listOutbox = async (req, res) => {
    try {
        const companyId = resolveCompanyScope(req, req.query.companyId);
        if (!companyId && req.user?.role !== 'SUPERADMIN') {
            return res.status(400).json({ error: 'missing_company_id' });
        }
        const status = req.query.status ? `${req.query.status}`.toLowerCase() : null;
        const channel = req.query.channel ? `${req.query.channel}`.toLowerCase() : null;
        const alertId = req.query.alertId ? `${req.query.alertId}` : null;
        const limit = Math.min(200, Math.max(1, Number(req.query.limit || 50)));
        const filters = [];
        const params = [];
        if (companyId) {
            filters.push('company_id = ?');
            params.push(companyId);
        }
        if (status) {
            filters.push('status = ?');
            params.push(status);
        }
        if (channel) {
            filters.push('channel = ?');
            params.push(channel);
        }
        if (alertId) {
            filters.push('alert_id = ?');
            params.push(alertId);
        }
        const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
        const rows = await dbAll(
            `SELECT id, company_id, alert_id, channel, status, attempt_count, last_error, next_attempt_at, created_at, updated_at
       FROM alert_outbox ${whereClause} ORDER BY updated_at DESC LIMIT ?`,
            [...params, limit]
        );
        const summaryRows = await dbAll(
            `SELECT status, COUNT(*) as count FROM alert_outbox ${whereClause} GROUP BY status`,
            params
        );
        const summary = summaryRows.reduce((acc, row) => {
            acc[row.status] = Number(row.count || 0);
            return acc;
        }, {});
        res.json({ outbox: rows, summary });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const retryOutbox = async (req, res) => {
    try {
        const outboxId = `${req.params.id || ''}`.trim();
        if (!outboxId) {
            return res.status(400).json({ error: 'missing_outbox_id' });
        }
        const outbox = await dbGet(`SELECT * FROM alert_outbox WHERE id = ?`, [outboxId]);
        if (!outbox) {
            return res.status(404).json({ error: 'outbox_not_found' });
        }
        const scopedCompanyId = resolveCompanyScope(req, outbox.company_id);
        if (outbox.company_id && scopedCompanyId && outbox.company_id !== scopedCompanyId) {
            return res.status(403).json({ error: 'forbidden' });
        }
        if (!outbox.company_id && req.user?.role !== 'SUPERADMIN') {
            return res.status(403).json({ error: 'forbidden' });
        }
        const allowed = new Set(['failed', 'retry', 'pending']);
        if (!allowed.has(outbox.status)) {
            return res.status(400).json({ error: 'invalid_outbox_status' });
        }
        const now = Date.now();
        await dbRun(
            `UPDATE alert_outbox SET status = ?, last_error = NULL, next_attempt_at = ?, updated_at = ? WHERE id = ?`,
            ['pending', now, now, outboxId]
        );
        await logAuditEvent({
            companyId: outbox.company_id,
            actorId: req.user.sub,
            actorName: req.user.name,
            actorEmail: req.user.email,
            actorRole: req.user.role,
            action: 'outbox_retry',
            targetType: 'alert_outbox',
            targetId: outboxId,
            metadata: { alertId: outbox.alert_id, channel: outbox.channel },
            ip: req.ip,
            userAgent: req.headers['user-agent']
        });

        // Trigger processing immediately for better UX
        // Ideally this runs in background but for a retry we can await it or fire and forget
        // processOutboxRow will just process it if called, but we updated status to pending.
        // We can fetch it again and process.
        const reloaded = await dbGet(`SELECT * FROM alert_outbox WHERE id = ?`, [outboxId]);
        if (reloaded) await processOutboxRow(reloaded);

        const updated = await dbGet(
            `SELECT id, company_id, alert_id, channel, status, attempt_count, last_error, next_attempt_at, created_at, updated_at
       FROM alert_outbox WHERE id = ?`,
            [outboxId]
        );
        return res.json({ outbox: updated });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};
