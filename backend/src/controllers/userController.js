import { v4 as uuidv4 } from 'uuid';
import { dbAll, dbGet, dbRun } from '../config/db.js';
import { resolveCompanyScope, resolveUserScope } from '../middleware/auth.js';
import { logAuditEvent } from '../services/auditService.js';
import { deliverWelcomeEmail } from '../services/alertService.js';
import { hashPassword } from '../utils/security.js';

// Note: normalizeEmail and ensureText might be in utils/validation or utils/security
// Checking utils/validation usage from previous steps - normalizeEmail was there.
// I will import from validation.js if security.js doesn't have it.
// Actually checking what I wrote in utils/validation.js.
// I wrote `normalizeEmail`, `ensureText`, `isValidEmail` in `utils/validation.js`.
// I will correct imports.

import { normalizeEmail, ensureText, isValidEmail } from '../utils/validation.js';
import { MAX_NAME_LENGTH, MAX_EMAIL_LENGTH } from '../config/constants.js';

export const listUsers = async (req, res) => {
    try {
        const companyId = resolveCompanyScope(req, req.query.companyId);
        const filters = [];
        const params = [];
        if (companyId) {
            filters.push('company_id = ?');
            params.push(companyId);
        }
        const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
        const rows = await dbAll(
            `SELECT id, company_id, name, email, role, created_at, last_login FROM users ${whereClause} ORDER BY created_at DESC`,
            params
        );
        res.json({ users: rows });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const listDeletedUsers = async (req, res) => {
    try {
        const companyId = resolveCompanyScope(req, req.query.companyId);
        if (!companyId && req.user.role !== 'SUPERADMIN') {
            return res.status(403).json({ error: 'forbidden' });
        }
        const filters = [];
        const params = [];
        if (companyId) {
            filters.push('company_id = ?');
            params.push(companyId);
        }
        const whereClause = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
        const rows = await dbAll(
            `SELECT * FROM user_audit ${whereClause} ORDER BY deleted_at DESC`,
            params
        );
        res.json({ deletedUsers: rows });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const createUser = async (req, res) => {
    const { name, email, role, companyId, password } = req.body;
    const safeName = ensureText(name || '', MAX_NAME_LENGTH);
    const safeEmail = normalizeEmail(email || '');
    if (!safeName || !isValidEmail(safeEmail) || !role) {
        return res.status(400).json({ error: 'invalid_fields' });
    }
    const targetCompanyId = req.user.role === 'SUPERADMIN' ? companyId || req.user.companyId : req.user.companyId;
    if (!targetCompanyId) return res.status(400).json({ error: 'missing_company_id' });

    if (req.user.role !== 'SUPERADMIN' && req.user.role !== 'ADMIN' && req.user.role !== 'HR') {
        // Check permissions more granularly if needed
        if (role === 'ADMIN' && req.user.role !== 'ADMIN') return res.status(403).json({ error: 'forbidden' });
    }

    try {
        const existing = await dbGet(`SELECT id FROM users WHERE email = ?`, [safeEmail]);
        if (existing) return res.status(409).json({ error: 'email_taken' });

        const id = `user-${uuidv4()}`;
        const now = Date.now();
        const finalPassword = password || 'User1234!'; // Default or force change
        const passwordHash = await hashPassword(finalPassword); // Async wrapper if needed, or sync

        await dbRun(
            `INSERT INTO users (id, company_id, name, email, role, password_hash, created_at, last_login)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, targetCompanyId, safeName, safeEmail, role, passwordHash, now, null]
        );

        await logAuditEvent({
            companyId: targetCompanyId,
            actorId: req.user.sub,
            actorName: req.user.name,
            actorEmail: req.user.email,
            actorRole: req.user.role,
            action: 'user_create',
            targetType: 'user',
            targetId: id,
            metadata: { name: safeName, email: safeEmail, role },
            ip: req.ip,
            userAgent: req.headers['user-agent']
        });

        // Send Welcome Email (Fire and forget to not block response)
        deliverWelcomeEmail(safeEmail, safeName, role, finalPassword)
            .catch(err => console.error('Welcome email error:', err));


        res.json({ status: 'ok', id, email: safeEmail });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const deleteUser = async (req, res) => {
    const { id } = req.params;
    try {
        const user = await dbGet(`SELECT * FROM users WHERE id = ?`, [id]);
        if (!user) return res.status(404).json({ error: 'user_not_found' });

        const companyScope = resolveCompanyScope(req, null);
        if (companyScope && user.company_id !== companyScope) {
            return res.status(403).json({ error: 'forbidden' });
        }
        // Prevent self-delete
        if (user.id === req.user.sub) {
            return res.status(400).json({ error: 'cannot_delete_self' });
        }

        // Archive
        const auditId = `ua-${uuidv4()}`;
        await dbRun(
            `INSERT INTO user_audit (id, user_id, company_id, name, email, role, deleted_at, deleted_by, deleted_by_email)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                auditId,
                user.id,
                user.company_id,
                user.name,
                user.email,
                user.role,
                Date.now(),
                req.user.name || req.user.email,
                req.user.email
            ]
        );

        await dbRun(`DELETE FROM users WHERE id = ?`, [id]);

        // Unassign devices
        await dbRun(`UPDATE devices SET assigned_user_id = NULL, assigned_user_name = NULL, assigned_user_email = NULL, assigned_at = NULL WHERE assigned_user_id = ?`, [id]);

        await logAuditEvent({
            companyId: user.company_id,
            actorId: req.user.sub,
            actorName: req.user.name,
            actorEmail: req.user.email,
            actorRole: req.user.role,
            action: 'user_delete',
            targetType: 'user',
            targetId: id,
            metadata: { deletedUserEmail: user.email },
            ip: req.ip,
            userAgent: req.headers['user-agent']
        });

        res.json({ status: 'ok' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
