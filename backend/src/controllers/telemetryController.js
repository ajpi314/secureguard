import { v4 as uuidv4 } from 'uuid';
import { dbRun, dbGet, dbAll } from '../config/db.js';
import { validateTelemetryPayload } from '../utils/validation.js';
import { evaluateRisk } from '../services/detectionService.js';
import { upsertCompanyDestination } from '../services/destinationService.js';
import { notifyAlert } from '../services/alertService.js';
import { getCompanyPolicy } from '../services/policyService.js';
import { logAuditEvent } from '../services/auditService.js';
import { parseJson } from '../utils/parsers.js';
import { getConnectionConfidence, getDomainConfidence, clampConfidence } from '../utils/confidence.js';
import { resolveCompanyScope, resolveUserScope } from '../middleware/auth.js';
import { ALERT_COOLDOWN_MINUTES, ALERT_DEDUP_ENABLED } from '../config/constants.js';
import { CLOUD_DOMAINS, normalizeDestination, isIpAddress, classifyDestination } from '../utils/network.js';

const factorSignature = (factors) => {
    if (!Array.isArray(factors)) return '';
    return factors
        .map((factor) => factor?.code)
        .filter(Boolean)
        .sort()
        .join('|');
};

export const ingestTelemetry = async (req, res) => {
    const payload = req.body || {};
    const payloadErrors = validateTelemetryPayload(payload);
    if (payloadErrors.length) {
        return res.status(400).json({ error: 'invalid_payload', fields: payloadErrors });
    }
    const now = Date.now();
    const deviceId = payload.deviceId;
    const companyId = payload.companyId || 'org-default';
    const metrics = payload.metrics || {};
    const bytesSentDelta = Number(metrics.deltaSent || 0);
    const bytesRecvDelta = Number(metrics.deltaRecv || 0);

    // Normalize connections
    const connections = Array.isArray(payload.connections) ? payload.connections.map((conn) => {
        const isEstimated = Boolean(conn.isEstimated || conn.estimated);
        const dataConfidence = getConnectionConfidence(conn);
        const domainConfidence = getDomainConfidence(conn);
        const confidence = clampConfidence(conn.confidence ?? conn.Confidence ?? dataConfidence, dataConfidence);
        return {
            remoteIp: conn.remoteIp || conn.ip || '',
            domain: conn.domain || conn.Domain || null,
            domainSource: conn.domainSource || conn.DomainSource || null,
            port: conn.port || conn.Port || 0,
            bytesSent: Number(conn.bytesSent || conn.bytesSentTotal || 0),
            bytesRecv: Number(conn.bytesRecv || conn.bytesRecvTotal || 0),
            pid: Number(conn.pid || conn.Pid || 0),
            processName: conn.processName || conn.ProcessName || conn.name || null,
            isEstimated,
            dataConfidence,
            domainConfidence,
            confidence
        };
    }) : [];

    const topProcesses = Array.isArray(payload.topProcesses) ? payload.topProcesses : [];
    const activityTags = Array.isArray(payload.activityTags) ? payload.activityTags : [];
    const recentWorkFiles = Array.isArray(payload.recentWorkFiles) ? payload.recentWorkFiles : [];

    const computedStats = (() => {
        const total = connections.length;
        const estimated = connections.filter((conn) => conn.isEstimated).length;
        const resolved = connections.filter((conn) => conn.domain).length;
        return {
            total,
            estimated,
            estatsCoverage: total > 0 ? (total - estimated) / total : 1,
            dnsCoverage: total > 0 ? resolved / total : 1
        };
    })();
    const connectionStats = payload.connectionStats || computedStats;
    const normalizedStats = connectionStats
        ? {
            total: Number(connectionStats.total ?? computedStats.total),
            estimated: Number(connectionStats.estimated ?? computedStats.estimated),
            estatsCoverage: clampConfidence(connectionStats.estatsCoverage ?? computedStats.estatsCoverage, computedStats.estatsCoverage),
            dnsCoverage: clampConfidence(connectionStats.dnsCoverage ?? computedStats.dnsCoverage, computedStats.dnsCoverage)
        }
        : null;

    if (!deviceId) return res.status(400).json({ error: 'missing_device_id' });

    try {
        // [ATTENDANCE] Fetch previous state for attendance logic (Late Arrival / Extended Lunch)
        const previousDeviceState = await dbGet(`SELECT last_seen, status FROM devices WHERE id = ?`, [deviceId]);
        const previousLastSeen = previousDeviceState?.last_seen || null;

        await dbRun(
            `INSERT OR IGNORE INTO devices (id, company_id, hostname, username, os, agent_version, ip, last_seen, status, attendance_config) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                deviceId,
                companyId,
                payload.hostname || 'unknown',
                payload.username || 'unknown',
                payload.os || 'unknown',
                payload.agentVersion || 'unknown',
                payload.ip || null,
                now,
                'online',
                payload.attendanceConfig ? JSON.stringify(payload.attendanceConfig) : null
            ]
        );
        await dbRun(
            `UPDATE devices SET hostname = ?, username = ?, os = ?, agent_version = ?, ip = COALESCE(?, ip), last_seen = ?, status = ?, attendance_config = COALESCE(?, attendance_config) WHERE id = ?`,
            [
                payload.hostname || 'unknown',
                payload.username || 'unknown',
                payload.os || 'unknown',
                payload.agentVersion || 'unknown',
                payload.ip || null,
                now,
                payload.status || 'online',
                payload.attendanceConfig ? JSON.stringify(payload.attendanceConfig) : null,
                deviceId
            ]
        );

        await dbRun(
            `INSERT INTO telemetry (device_id, ts, bytes_sent_total, bytes_recv_total, bytes_sent_delta, bytes_recv_delta, top_processes_json, conns_json, activity_tags_json, recent_files_json, connection_stats_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                deviceId,
                now,
                payload.bytesSentTotal || 0,
                payload.bytesRecvTotal || 0,
                bytesSentDelta,
                bytesRecvDelta,
                JSON.stringify(topProcesses),
                JSON.stringify(connections),
                JSON.stringify(activityTags),
                JSON.stringify(recentWorkFiles),
                normalizedStats ? JSON.stringify(normalizedStats) : null
            ]
        );

        const detection = await evaluateRisk(
            deviceId,
            {
                ...payload,
                connections,
                connectionStats: normalizedStats,
                activityTags,
                recentWorkFiles
            },
            companyId,
            previousLastSeen // Pass explicitly
        );
        await dbRun(`UPDATE devices SET risk_score = ? WHERE id = ?`, [detection.score, deviceId]);

        for (const conn of connections) {
            const destination = normalizeDestination(conn.domain || conn.remoteIp);
            if (!destination) continue;
            if (isIpAddress(destination) && conn.isEstimated) continue;
            await upsertCompanyDestination({
                companyId,
                destination,
                category: classifyDestination(destination),
                bytesSent: Number(conn.bytesSent || 0),
                bytesRecv: Number(conn.bytesRecv || 0),
                now
            });
        }

        const policy = await getCompanyPolicy(companyId);
        let alertId = null; // Fix: Declare alertId in scope

        if (detection.score >= policy.alertScoreThreshold) {
            const highThreshold = Math.max(policy.alertSeverityHighThreshold, policy.alertScoreThreshold);
            const severity = detection.score >= highThreshold ? 'high' : detection.score >= policy.alertScoreThreshold ? 'medium' : 'low';
            const cooldownMs = Math.max(0, ALERT_COOLDOWN_MINUTES) * 60 * 1000;
            let deduped = false;

            if (ALERT_DEDUP_ENABLED && cooldownMs > 0) {
                const recentAlert = await dbGet(
                    `SELECT id, details_json FROM alerts WHERE device_id = ? AND ts >= ? AND status IN ('active', 'investigating') ORDER BY ts DESC LIMIT 1`,
                    [deviceId, now - cooldownMs]
                );
                if (recentAlert) {
                    const recentSig = factorSignature(parseJson(recentAlert.details_json, []));
                    const currentSig = factorSignature(detection.factors);
                    const reason = recentSig && currentSig && recentSig === currentSig ? 'same_factors' : 'cooldown';
                    await dbRun(
                        `UPDATE alerts
             SET ts = ?, score = ?, details_json = ?, occurrence_count = COALESCE(occurrence_count, 1) + 1, last_occurrence_at = ?
             WHERE id = ?`,
                        [now, detection.score, JSON.stringify(detection.factors), now, recentAlert.id]
                    );
                    await logAuditEvent({
                        companyId,
                        actorId: null,
                        actorName: 'secureguard-backend',
                        actorEmail: null,
                        actorRole: 'SYSTEM',
                        action: 'alert_deduped',
                        targetType: 'alert',
                        targetId: recentAlert.id,
                        metadata: {
                            deviceId,
                            score: detection.score,
                            cooldownMinutes: ALERT_COOLDOWN_MINUTES,
                            reason
                        }
                    });
                    alertId = recentAlert.id;
                    deduped = true;
                }
            }

            if (!deduped) {
                alertId = `al-${uuidv4()}`;
                const alertPayload = {
                    id: alertId,
                    deviceId,
                    hostname: payload.hostname,
                    severity,
                    type: 'network_anomaly',
                    details: detection.factors,
                    score: detection.score
                };
                await dbRun(
                    `INSERT INTO alerts (id, device_id, ts, severity, type, details_json, status, score, occurrence_count, last_occurrence_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        alertId,
                        deviceId,
                        now,
                        severity,
                        'network_anomaly',
                        JSON.stringify(detection.factors),
                        'active',
                        detection.score,
                        1,
                        now
                    ]
                );
                await notifyAlert(alertPayload, companyId);
                await logAuditEvent({
                    companyId,
                    actorId: null,
                    actorName: 'secureguard-backend',
                    actorEmail: null,
                    actorRole: 'SYSTEM',
                    action: 'alert_created',
                    targetType: 'alert',
                    targetId: alertId,
                    metadata: { deviceId, score: detection.score }
                });
            }
        }

        res.json({
            status: 'ok',
            riskScore: detection.score,
            factors: detection.factors,
            alertId
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getTelemetry = async (req, res) => {
    const deviceId = req.query.deviceId;
    const limit = Number(req.query.limit || 20);
    if (!deviceId) return res.status(400).json({ error: 'missing_device_id' });
    try {
        const companyId = resolveCompanyScope(req, req.query.companyId);
        const userScope = resolveUserScope(req);
        const deviceRow = await dbGet(
            `SELECT company_id, username, assigned_user_id FROM devices WHERE id = ?`,
            [deviceId]
        );
        if (!deviceRow) return res.status(404).json({ error: 'device_not_found' });
        if (companyId && deviceRow.company_id !== companyId) {
            return res.status(403).json({ error: 'forbidden' });
        }
        if (userScope) {
            const matchesAssigned = userScope.userId && deviceRow.assigned_user_id === userScope.userId;
            const matchesHandle = userScope.handle && deviceRow.username === userScope.handle;
            if (!matchesAssigned && !matchesHandle) {
                return res.status(403).json({ error: 'forbidden' });
            }
        }
        const rows = await dbAll(
            `SELECT * FROM telemetry WHERE device_id = ? ORDER BY ts DESC LIMIT ?`,
            [deviceId, limit]
        );
        const telemetry = rows.map((row) => ({
            ts: row.ts,
            bytesSentTotal: row.bytes_sent_total,
            bytesRecvTotal: row.bytes_recv_total,
            bytesSentDelta: row.bytes_sent_delta,
            bytesRecvDelta: row.bytes_recv_delta,
            topProcesses: parseJson(row.top_processes_json, []),
            connections: parseJson(row.conns_json, []),
            activityTags: parseJson(row.activity_tags_json, []),
            recentWorkFiles: parseJson(row.recent_files_json, []),
            connectionStats: parseJson(row.connection_stats_json, null)
        }));
        res.json({ telemetry });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const getTelemetrySummary = async (req, res) => {
    const companyId = resolveCompanyScope(req, req.query.companyId);
    const userScope = resolveUserScope(req);
    const windowMinutes = Number(req.query.windowMinutes || 60);
    const limit = Number(req.query.limit || 30);
    const since = Date.now() - windowMinutes * 60 * 1000;
    try {
        const params = [since];
        let companyClause = '';
        if (companyId) {
            companyClause = 'AND d.company_id = ?';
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
                companyClause = `${companyClause} AND (${userFilters.join(' OR ')})`;
            }
        }
        const rows = await dbAll(
            `SELECT t.ts, t.bytes_sent_delta, t.bytes_recv_delta
       FROM telemetry t
       JOIN devices d ON d.id = t.device_id
       WHERE t.ts >= ? ${companyClause}
       ORDER BY t.ts ASC`,
            params
        );
        const buckets = new Map();
        for (const row of rows) {
            const bucket = Math.floor(row.ts / 60000) * 60000;
            const current = buckets.get(bucket) || { ts: bucket, sent: 0, recv: 0 };
            current.sent += Number(row.bytes_sent_delta || 0);
            current.recv += Number(row.bytes_recv_delta || 0);
            buckets.set(bucket, current);
        }
        const series = Array.from(buckets.values())
            .sort((a, b) => a.ts - b.ts)
            .slice(-limit)
            .map((point) => ({
                ts: point.ts,
                sent: point.sent,
                recv: point.recv,
                total: point.sent + point.recv
            }));
        res.json({ series });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
