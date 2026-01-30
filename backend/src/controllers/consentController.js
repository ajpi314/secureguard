import { dbGet, dbRun, dbAll } from '../config/db.js';
import { resolveCompanyScope } from '../middleware/auth.js';
import { v4 as uuidv4 } from 'uuid';

export const listConsents = async (req, res) => {
    try {
        const companyId = resolveCompanyScope(req, req.query.companyId);
        if (!companyId && req.user.role !== 'SUPERADMIN') return res.status(403).json({ error: 'forbidden' });

        const params = [];
        let where = '';
        if (companyId) {
            where = 'WHERE company_id = ?';
            params.push(companyId);
        }

        const rows = await dbAll(`SELECT * FROM consents ${where} ORDER BY accepted_at DESC LIMIT 100`, params);
        res.json({ consents: rows });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const createConsent = async (req, res) => {
    const { userId, consentType, consentVersion } = req.body;
    if (!userId || !consentType || !consentVersion) return res.status(400).json({ error: 'missing_fields' });

    // In a real app we might verify the user exists or is related to the requester (e.g. self)
    // Here we allow an admin to record consent for a user, or a user to record their own.
    // For now, assuming Admin records it or User self-records.

    try {
        const user = await dbGet(`SELECT company_id, id FROM users WHERE id = ?`, [userId]);
        if (!user) return res.status(404).json({ error: 'user_not_found' });

        // Scope check
        const companyScope = resolveCompanyScope(req, null);
        if (companyScope && user.company_id !== companyScope) return res.status(403).json({ error: 'forbidden' });

        const id = `consent-${uuidv4()}`;
        const now = Date.now();

        await dbRun(
            `INSERT OR IGNORE INTO consents (id, user_id, company_id, consent_type, consent_version, accepted_at, ip, user_agent)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [id, userId, user.company_id, consentType, consentVersion, now, req.ip, req.headers['user-agent']]
        );
        res.json({ status: 'ok', id });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
