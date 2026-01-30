import { dbAll, dbRun } from '../config/db.js';
import { resolveCompanyScope, resolveUserScope } from '../middleware/auth.js';
import { logAuditFromRequest } from '../services/auditService.js';

export const listAuditLogs = async (req, res) => {
    try {
        const companyId = resolveCompanyScope(req, req.query.companyId);
        const userScope = resolveUserScope(req);
        const limit = Math.min(200, Number(req.query.limit || 50));

        const filters = [];
        const params = [];
        if (companyId) {
            filters.push('company_id = ?');
            params.push(companyId);
        }
        // Usually audit logs are for admins, but user might see their own? For now restrict to company.

        // Additional filters like actor, action can be added

        const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
        const rows = await dbAll(
            `SELECT * FROM audit_logs ${whereClause} ORDER BY created_at DESC LIMIT ?`,
            [...params, limit]
        );
        res.json({ logs: rows });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const createAuditLog = async (req, res) => {
    // This endpoint allows frontend to log user actions (e.g. "Exported Report")
    const { action, targetType, targetId, metadata } = req.body;
    try {
        await logAuditFromRequest(req, {
            action, targetType, targetId, metadata
        });
        res.json({ status: 'ok' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
