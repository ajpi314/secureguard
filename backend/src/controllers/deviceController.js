import { dbAll, dbGet, dbRun } from '../config/db.js';
import { parseJson } from '../utils/parsers.js';
import { resolveCompanyScope, resolveUserScope } from '../middleware/auth.js';
import { logAuditEvent } from '../services/auditService.js';
import { createAttendanceAlert } from '../services/attendanceService.js';
import { minutesSinceMidnight, timeStrToMinutes } from '../utils/parsers.js';
import { isWithinSchedule } from '../services/detectionService.js';
import { v4 as uuidv4 } from 'uuid';

export const listDevices = async (req, res) => {
    try {
        const companyId = resolveCompanyScope(req, req.query.companyId);
        const userScope = resolveUserScope(req);
        const filters = [];
        const params = [];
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
        const rows = await dbAll(`
      SELECT d.*, 
        (SELECT bytes_sent_total FROM telemetry t WHERE t.device_id = d.id ORDER BY ts DESC LIMIT 1) as last_bytes_sent,
        (SELECT bytes_recv_total FROM telemetry t WHERE t.device_id = d.id ORDER BY ts DESC LIMIT 1) as last_bytes_recv,
        (SELECT bytes_sent_delta FROM telemetry t WHERE t.device_id = d.id ORDER BY ts DESC LIMIT 1) as last_bytes_sent_delta,
        (SELECT bytes_recv_delta FROM telemetry t WHERE t.device_id = d.id ORDER BY ts DESC LIMIT 1) as last_bytes_recv_delta,
        (SELECT top_processes_json FROM telemetry t WHERE t.device_id = d.id ORDER BY ts DESC LIMIT 1) as last_top_processes,
        (SELECT conns_json FROM telemetry t WHERE t.device_id = d.id ORDER BY ts DESC LIMIT 1) as last_conns,
        (SELECT activity_tags_json FROM telemetry t WHERE t.device_id = d.id ORDER BY ts DESC LIMIT 1) as last_activity_tags,
        (SELECT recent_files_json FROM telemetry t WHERE t.device_id = d.id ORDER BY ts DESC LIMIT 1) as last_recent_files,
        (SELECT connection_stats_json FROM telemetry t WHERE t.device_id = d.id ORDER BY ts DESC LIMIT 1) as last_connection_stats,
        (SELECT ts FROM telemetry t WHERE t.device_id = d.id ORDER BY ts DESC LIMIT 1) as last_telemetry_ts,
        (SELECT details_json FROM alerts a WHERE a.device_id = d.id ORDER BY ts DESC LIMIT 1) as last_alert_details
      FROM devices d
      ${whereClause}
    `, params);
        const devices = rows.map((row) => {
            const telemetryTs = row.last_telemetry_ts;
            let lastTelemetryAt = null;
            if (telemetryTs !== null && telemetryTs !== undefined) {
                if (typeof telemetryTs === 'number') {
                    lastTelemetryAt = telemetryTs;
                } else {
                    const asNumber = Number(telemetryTs);
                    lastTelemetryAt = Number.isFinite(asNumber) ? asNumber : Date.parse(telemetryTs);
                }
            }
            return {
                id: row.id,
                companyId: row.company_id,
                hostname: row.hostname,
                username: row.username,
                os: row.os,
                agentVersion: row.agent_version,
                ip: row.ip,
                status: row.status,
                lastSeen: row.last_seen,
                riskScore: row.risk_score || 0,
                attendanceConfig: parseJson(row.attendance_config, null),
                attendanceStatus: parseJson(row.attendance_status, null),
                assignedUserId: row.assigned_user_id || null,
                assignedUserName: row.assigned_user_name || null,
                assignedUserEmail: row.assigned_user_email || null,
                assignedAt: row.assigned_at || null,
                assignedBy: row.assigned_by || null,
                assignedByEmail: row.assigned_by_email || null,
                bytesSentTotal: row.last_bytes_sent || 0,
                bytesRecvTotal: row.last_bytes_recv || 0,
                lastTelemetryAt: Number.isFinite(lastTelemetryAt) ? lastTelemetryAt : null,
                topProcesses: parseJson(row.last_top_processes, []),
                connections: parseJson(row.last_conns, []),
                activityTags: parseJson(row.last_activity_tags, []),
                recentWorkFiles: parseJson(row.last_recent_files, []),
                connectionStats: parseJson(row.last_connection_stats, null),
                riskFactors: parseJson(row.last_alert_details, [])
            };
        });
        res.json({ devices });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const assignUser = async (req, res) => {
    const { id } = req.params;
    const { userId } = req.body || {};
    if (!userId) return res.status(400).json({ error: 'missing_user_id' });
    try {
        const device = await dbGet(
            `SELECT id, company_id, assigned_user_id, assigned_user_name, assigned_user_email FROM devices WHERE id = ?`,
            [id]
        );
        if (!device) return res.status(404).json({ error: 'device_not_found' });
        const companyScope = resolveCompanyScope(req, null);
        if (companyScope && device.company_id !== companyScope) {
            return res.status(403).json({ error: 'forbidden' });
        }
        const user = await dbGet(
            `SELECT id, company_id, name, email, role FROM users WHERE id = ?`,
            [userId]
        );
        if (!user) return res.status(404).json({ error: 'user_not_found' });
        if (user.company_id !== device.company_id) {
            return res.status(400).json({ error: 'user_company_mismatch' });
        }
        const now = Date.now();
        await dbRun(
            `UPDATE devices SET assigned_user_id = ?, assigned_user_name = ?, assigned_user_email = ?, assigned_at = ?, assigned_by = ?, assigned_by_email = ? WHERE id = ?`,
            [
                user.id,
                user.name || user.email,
                user.email,
                now,
                req.user?.sub || null,
                req.user?.email || null,
                id
            ]
        );
        const auditId = `da-${uuidv4()}`;
        await dbRun(
            `INSERT INTO device_assignment_audit (id, device_id, company_id, previous_user_id, previous_user_email, previous_user_name, new_user_id, new_user_email, new_user_name, assigned_at, assigned_by, assigned_by_email)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                auditId,
                device.id,
                device.company_id,
                device.assigned_user_id || null,
                device.assigned_user_email || null,
                device.assigned_user_name || null,
                user.id,
                user.email,
                user.name || user.email,
                now,
                req.user?.sub || null,
                req.user?.email || null
            ]
        );
        await logAuditEvent({
            companyId: device.company_id,
            actorId: req.user.sub,
            actorName: req.user.name,
            actorEmail: req.user.email,
            actorRole: req.user.role,
            action: 'device_assign',
            targetType: 'device',
            targetId: device.id,
            metadata: { userId: user.id, userEmail: user.email },
            ip: req.ip,
            userAgent: req.headers['user-agent']
        });
        res.json({
            status: 'ok',
            deviceId: id,
            assignedUserId: user.id,
            assignedUserName: user.name || user.email,
            assignedUserEmail: user.email
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const updateSchedule = async (req, res) => {
    const { id } = req.params;
    const { shiftStart, shiftEnd, lunchStart, lunchDuration } = req.body || {};
    if (!shiftStart || !shiftEnd) return res.status(400).json({ error: 'missing_schedule' });
    try {
        const existing = await dbGet(`SELECT id, company_id FROM devices WHERE id = ?`, [id]);
        if (!existing) return res.status(404).json({ error: 'device_not_found' });
        const companyScope = resolveCompanyScope(req, null);
        if (companyScope && existing.company_id !== companyScope) {
            return res.status(403).json({ error: 'forbidden' });
        }
        const config = {
            shiftStart,
            shiftEnd,
            lunchStart: lunchStart || '13:00',
            lunchDuration: Number(lunchDuration || 60)
        };
        await dbRun(`UPDATE devices SET attendance_config = ? WHERE id = ?`, [JSON.stringify(config), id]);
        await logAuditEvent({
            companyId: existing.company_id,
            actorId: req.user.sub,
            actorName: req.user.name,
            actorEmail: req.user.email,
            actorRole: req.user.role,
            action: 'schedule_update',
            targetType: 'device',
            targetId: id,
            metadata: config,
            ip: req.ip,
            userAgent: req.headers['user-agent']
        });
        res.json({ status: 'ok', attendanceConfig: config });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const ingestAttendance = async (req, res) => {
    const { deviceId, type, arrivalAt, durationMinutes } = req.body || {};
    if (!deviceId || !type) return res.status(400).json({ error: 'missing_fields' });
    try {
        const device = await dbGet(`SELECT attendance_config FROM devices WHERE id = ?`, [deviceId]);
        if (!device) return res.status(404).json({ error: 'device_not_found' });
        const schedule = parseJson(device.attendance_config, null);
        if (!schedule) return res.status(400).json({ error: 'no_schedule' });

        const alerts = [];
        const status = { actualArrival: null, isLate: false, actualLunchDuration: null, isLunchExtended: false };
        if (type === 'arrival') {
            const arriveMinutes = arrivalAt ? timeStrToMinutes(arrivalAt) : minutesSinceMidnight();
            const scheduleStart = timeStrToMinutes(schedule.shiftStart);
            if (arriveMinutes != null && scheduleStart != null) {
                const delta = arriveMinutes - scheduleStart;
                status.actualArrival = arrivalAt || null;
                status.isLate = delta > 10;
                if (delta > 10) {
                    const alertId = await createAttendanceAlert({
                        deviceId,
                        severity: delta > 30 ? 'medium' : 'low',
                        type: 'late_arrival',
                        details: { minutesLate: delta, message: `Llegada tard\u00eda de ${delta} minutos` }
                    });
                    alerts.push(alertId);
                }
            }
        }
        if (type === 'lunch_end') {
            const allowed = Number(schedule.lunchDuration || 60);
            const duration = Number(durationMinutes || allowed);
            const delta = duration - allowed;
            status.actualLunchDuration = duration;
            status.isLunchExtended = delta > 15;
            if (delta > 15) {
                const alertId = await createAttendanceAlert({
                    deviceId,
                    severity: delta > 30 ? 'medium' : 'low',
                    type: 'extended_lunch',
                    details: { duration, allowed, message: `Almuerzo excedido por ${delta} minutos` }
                });
                alerts.push(alertId);
            }
        }

        const existingStatus = await dbGet(`SELECT attendance_status FROM devices WHERE id = ?`, [deviceId]);
        const mergedStatus = { ...parseJson(existingStatus?.attendance_status, {}), ...status };
        await dbRun(`UPDATE devices SET attendance_status = ? WHERE id = ?`, [JSON.stringify(mergedStatus), deviceId]);

        res.json({ status: 'ok', alerts });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
