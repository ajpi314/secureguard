import { dbAll, dbRun } from '../config/db.js';
import { isIpAddress } from '../utils/network.js';

export const loadCompanyDestinations = async (companyId, destinations) => {
    if (!companyId || destinations.length === 0) return new Map();
    const unique = Array.from(new Set(destinations));
    // Not using placeholders strictly because of array length, but for safety in SQLite we usually map
    if (unique.length === 0) return new Map();

    const placeholders = unique.map(() => '?').join(',');
    const rows = await dbAll(
        `SELECT * FROM company_destinations WHERE company_id = ? AND destination IN (${placeholders})`,
        [companyId, ...unique]
    );
    const map = new Map();
    rows.forEach((row) => {
        map.set(row.destination, {
            trustLevel: row.trust_level || 'unknown',
            category: row.category || 'unknown',
            firstSeen: row.first_seen || null,
            lastSeen: row.last_seen || null,
            seenCount: Number(row.seen_count || 0),
            bytesSentTotal: Number(row.bytes_sent_total || 0),
            bytesRecvTotal: Number(row.bytes_recv_total || 0)
        });
    });
    return map;
};

export const upsertCompanyDestination = async ({
    companyId,
    destination,
    category,
    bytesSent,
    bytesRecv,
    now
}) => {
    if (!companyId || !destination) return;
    // SQLite INSERT OR IGNORE then UPDATE pattern
    await dbRun(
        `INSERT OR IGNORE INTO company_destinations (company_id, destination, category, trust_level, first_seen, last_seen, bytes_sent_total, bytes_recv_total, seen_count)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [companyId, destination, category, 'unknown', now, now, bytesSent, bytesRecv, 1]
    );
    await dbRun(
        `UPDATE company_destinations
     SET last_seen = ?, bytes_sent_total = COALESCE(bytes_sent_total, 0) + ?, bytes_recv_total = COALESCE(bytes_recv_total, 0) + ?, category = COALESCE(category, ?), seen_count = COALESCE(seen_count, 0) + 1
     WHERE company_id = ? AND destination = ?`,
        [now, bytesSent, bytesRecv, category, companyId, destination]
    );
};
