import { dbAll } from '../config/db.js';
import { resolveCompanyScope } from '../middleware/auth.js';
import { BYTES_IN_MB } from '../config/constants.js';
import { CLOUD_DOMAINS } from '../utils/network.js';

export const getCloudReport = async (req, res) => {
    const companyId = resolveCompanyScope(req, req.query.companyId);
    const days = Number(req.query.days || 30);
    const since = Date.now() - days * 24 * 60 * 60 * 1000;

    try {
        const params = [since];
        let companyClause = '';
        if (companyId) {
            companyClause = 'AND d.company_id = ?';
            params.push(companyId);
        }
        // Join telemetry with devices to filter by company
        const rows = await dbAll(`
        SELECT t.conns_json 
        FROM telemetry t 
        JOIN devices d ON t.device_id = d.id 
        WHERE t.ts >= ? ${companyClause}
     `, params);

        const cloudUsage = {};
        let totalCloudBytes = 0;

        for (const row of rows) {
            // Need to parse conns_json. 
            // Performance note: Parsing JSON for every row in a report can be slow. 
            // In production, we should aggregate this in background jobs or use JSON operators in DB if available (pg has ->>).
            // Given sqlite/MVP, we iterate.
            let conns = [];
            try { conns = JSON.parse(row.conns_json); } catch { }
            if (!Array.isArray(conns)) continue;

            for (const conn of conns) {
                const destination = (conn.domain || conn.remoteIp || '').toLowerCase();
                const bytes = Number(conn.bytesSent || conn.bytesSentTotal || 0); // Upload focus for cloud report usually
                if (bytes <= 0) continue;

                const match = CLOUD_DOMAINS.find(entry => destination.includes(entry.match));
                if (match) {
                    cloudUsage[match.name] = (cloudUsage[match.name] || 0) + bytes;
                    totalCloudBytes += bytes;
                }
            }
        }

        const report = Object.entries(cloudUsage)
            .map(([name, bytes]) => ({ name, bytes, mb: Math.round(bytes / BYTES_IN_MB) }))
            .sort((a, b) => b.bytes - a.bytes);

        res.json({ report, totalCloudBytes, days });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
