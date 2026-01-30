import { v4 as uuidv4 } from 'uuid';
import { dbRun } from '../config/db.js';
import { resolveRequestIp } from '../middleware/rateLimit.js';

export const logAuditEvent = async ({ companyId, actorId, actorName, actorEmail, actorRole, action, targetType, targetId, metadata, ip, userAgent }) => {
    try {
        const id = `aud-${uuidv4()}`;
        await dbRun(
            `INSERT INTO audit_logs (id, company_id, actor_id, actor_name, actor_email, actor_role, action, target_type, target_id, metadata_json, ip, user_agent, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                id,
                companyId,
                actorId,
                actorName,
                actorEmail,
                actorRole,
                action,
                targetType,
                targetId,
                metadata ? JSON.stringify(metadata) : null,
                ip,
                userAgent,
                Date.now()
            ]
        );
    } catch (err) {
        console.error('Failed to log audit event', err);
    }
};

export const logAuditFromRequest = async (req, { action, targetType, targetId, metadata, companyId }) => {
    const user = req.user || {};
    return logAuditEvent({
        companyId: companyId || user.companyId || req.query.companyId || 'unknown',
        actorId: user.sub,
        actorName: user.name,
        actorEmail: user.email,
        actorRole: user.role,
        action,
        targetType,
        targetId,
        metadata,
        ip: resolveRequestIp(req),
        userAgent: req.headers['user-agent']
    });
};
