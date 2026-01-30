import { v4 as uuidv4 } from 'uuid';
import { dbRun, dbGet } from '../config/db.js';
import { notifyAlert } from './alertService.js';
import { parseJson } from '../utils/parsers.js';

export const createAttendanceAlert = async ({ deviceId, severity, type, details }) => {
    const alertId = `al-${uuidv4()}`;
    const now = Date.now();
    const device = await dbGet(`SELECT hostname, company_id FROM devices WHERE id = ?`, [deviceId]);
    await dbRun(
        `INSERT INTO alerts (id, device_id, ts, severity, type, details_json, status, score, occurrence_count, last_occurrence_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [alertId, deviceId, now, severity, type, JSON.stringify(details), 'active', 30, 1, now]
    );
    await notifyAlert(
        {
            id: alertId,
            deviceId,
            hostname: device?.hostname || deviceId,
            severity,
            type,
            details
        },
        device?.company_id || null
    );
    return alertId;
};
