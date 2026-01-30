import { dbAll, dbGet, dbRun } from '../config/db.js';
import { resolveCompanyScope } from '../middleware/auth.js';
import { logAuditEvent } from '../services/auditService.js';
import { parseBoolean } from '../utils/parsers.js';

export const listDestinations = async (req, res) => {
    try {
        const companyId = resolveCompanyScope(req, req.query.companyId);
        if (!companyId) return res.status(400).json({ error: 'missing_company_id' });
        const limit = Number(req.query.limit || 100);
        const offset = Number(req.query.offset || 0);
        const search = req.query.search ? `%${req.query.search}%` : null;
        const category = req.query.category;
        const trustLevel = req.query.trustLevel;

        let query = `SELECT * FROM company_destinations WHERE company_id = ?`;
        const params = [companyId];
        if (search) {
            query += ` AND destination LIKE ?`;
            params.push(search);
        }
        if (category) {
            query += ` AND category = ?`;
            params.push(category);
        }
        if (trustLevel) {
            query += ` AND trust_level = ?`;
            params.push(trustLevel);
        }
        query += ` ORDER BY last_seen DESC LIMIT ? OFFSET ?`;
        params.push(limit, offset);

        const countQuery = `SELECT COUNT(*) as total FROM company_destinations WHERE company_id = ?` +
            (search ? ` AND destination LIKE ?` : '') +
            (category ? ` AND category = ?` : '') +
            (trustLevel ? ` AND trust_level = ?` : '');
        const countParams = [companyId];
        if (search) countParams.push(search);
        if (category) countParams.push(category);
        if (trustLevel) countParams.push(trustLevel);

        const [rows, countRow] = await Promise.all([
            dbAll(query, params),
            dbGet(countQuery, countParams)
        ]);

        res.json({ destinations: rows, total: countRow?.total || 0, limit, offset });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const updateDestination = async (req, res) => {
    // Logic to update trust_level or category
    const { destination } = req.body;
    // Assuming POST body has destination string, and either category or trust_level
    const companyId = resolveCompanyScope(req, req.body.companyId);
    if (!companyId || !destination) return res.status(400).json({ error: 'missing_fields' });

    const { category, trustLevel } = req.body;
    try {
        const existing = await dbGet(`SELECT * FROM company_destinations WHERE company_id = ? AND destination = ?`, [companyId, destination]);
        if (!existing) {
            // Could be an insert if we want to manually add allow/block
            await dbRun(
                `INSERT INTO company_destinations (company_id, destination, category, trust_level, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
                [companyId, destination, category || 'unknown', trustLevel || 'unknown', Date.now(), Date.now()]
            );
        } else {
            await dbRun(
                `UPDATE company_destinations SET category = COALESCE(?, category), trust_level = COALESCE(?, trust_level), updated_at = ? WHERE company_id = ? AND destination = ?`,
                [category || null, trustLevel || null, Date.now(), companyId, destination]
            );
        }
        await logAuditEvent({
            companyId,
            actorId: req.user.sub,
            actorName: req.user.name,
            actorEmail: req.user.email,
            actorRole: req.user.role,
            action: 'destination_update',
            targetType: 'company_destination',
            targetId: destination,
            metadata: { category, trustLevel },
            ip: req.ip,
            userAgent: req.headers['user-agent']
        });
        res.json({ status: 'ok' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
