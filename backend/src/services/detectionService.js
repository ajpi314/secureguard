import { dbAll, dbGet } from '../config/db.js';
import { parseJson } from '../utils/parsers.js';
import { isIpAddress, normalizeDestination, classifyDestination, CLOUD_DOMAINS } from '../utils/network.js';
import { clampConfidence, getConnectionConfidence, getDomainConfidence } from '../utils/confidence.js';
import { getCompanyPolicy } from './policyService.js';
import { getDeviceBaseline, getCompanyBaseline, getBaselineBucketMetric, resolveTimeBuckets, resolveTimeBuckets as getBuckets } from './baselineService.js'; // getBuckets is alias
import { loadCompanyDestinations } from './destinationService.js';
import {
    BYTES_IN_MB,
    DAY_IN_MS,
    UPLOAD_SMOOTHING_ALPHA,
    BASELINE_MIN_SAMPLES,
    BASELINE_HOUR_MIN_SAMPLES,
    TIMEZONE_OFFSET_MINUTES,
    MIN_CONNECTION_CONFIDENCE,
    MIN_DOMAIN_CONFIDENCE,
    MIN_ESTAT_COVERAGE,
    MIN_DNS_COVERAGE,
    DESTINATION_CONSISTENT_MIN_COUNT,
    DESTINATION_CONSISTENT_MIN_DAYS,
    DESTINATION_TRUST_TTL_DAYS,
    QUALITY_SCORE_SCALE_MIN,
    AFTER_HOURS_RULE_ENABLED
} from '../config/constants.js';

// Helper for schedule
const minutesSinceMidnight = (date = new Date()) => date.getHours() * 60 + date.getMinutes();
export const isWithinSchedule = (attendanceConfig) => {
    if (!attendanceConfig?.shiftStart || !attendanceConfig?.shiftEnd) return true;
    const [startH, startM] = attendanceConfig.shiftStart.split(':').map(Number);
    const [endH, endM] = attendanceConfig.shiftEnd.split(':').map(Number);
    const nowMinutes = minutesSinceMidnight();
    const startMinutes = startH * 60 + startM;
    const endMinutes = endH * 60 + endM;
    if (endMinutes >= startMinutes) {
        return nowMinutes >= startMinutes && nowMinutes <= endMinutes;
    }
    return nowMinutes >= startMinutes || nowMinutes <= endMinutes;
};

export const evaluateRisk = async (deviceId, payload, companyId, previousLastSeen = null) => {
    const now = Date.now();
    const factors = [];
    const policy = await getCompanyPolicy(companyId);
    const deviceBaseline = await getDeviceBaseline(deviceId, companyId, policy);
    const companyBaseline = await getCompanyBaseline(companyId, policy);
    const bytesSentTotal = Number(payload.bytesSentTotal || 0);
    const connections = Array.isArray(payload.connections) ? payload.connections : [];
    const topProcesses = Array.isArray(payload.topProcesses) ? payload.topProcesses : [];
    const attendanceConfig = payload.attendanceConfig;
    const activityTags = Array.isArray(payload.activityTags) ? payload.activityTags : [];
    const recentWorkFiles = Array.isArray(payload.recentWorkFiles) ? payload.recentWorkFiles : [];
    const connectionStats = payload.connectionStats || {};
    let assignedRole = null;
    try {
        const deviceRow = await dbGet(`SELECT assigned_user_id FROM devices WHERE id = ?`, [deviceId]);
        if (deviceRow?.assigned_user_id) {
            const userRow = await dbGet(`SELECT role FROM users WHERE id = ?`, [deviceRow.assigned_user_id]);
            assignedRole = userRow?.role || null;
        }
    } catch {
        assignedRole = null;
    }
    const totalConnections = Number(connectionStats.total ?? connections.length);
    const estimatedConnections = Number(
        connectionStats.estimated ?? connections.filter((conn) => conn.isEstimated).length
    );
    const estatsCoverage = clampConfidence(
        connectionStats.estatsCoverage ?? (totalConnections > 0 ? (totalConnections - estimatedConnections) / totalConnections : 1),
        1
    );
    const dnsCoverage = clampConfidence(
        connectionStats.dnsCoverage ?? (totalConnections > 0 ? connections.filter((conn) => conn.domain).length / totalConnections : 1),
        1
    );
    const qualityScaleMin = clampConfidence(
        policy.qualityScoreScaleMin ?? QUALITY_SCORE_SCALE_MIN,
        QUALITY_SCORE_SCALE_MIN
    );
    const minEstatsCoverage = clampConfidence(
        policy.minEstatsCoverage ?? MIN_ESTAT_COVERAGE,
        MIN_ESTAT_COVERAGE
    );
    const minDnsCoverage = clampConfidence(
        policy.minDnsCoverage ?? MIN_DNS_COVERAGE,
        MIN_DNS_COVERAGE
    );
    const estatsOk = estatsCoverage >= minEstatsCoverage;
    const dnsOk = dnsCoverage >= minDnsCoverage;
    const estatsScale = estatsOk
        ? 1
        : Math.min(1, Math.max(qualityScaleMin, estatsCoverage / Math.max(minEstatsCoverage, 0.01)));
    const dnsScale = dnsOk
        ? 1
        : Math.min(1, Math.max(qualityScaleMin, dnsCoverage / Math.max(minDnsCoverage, 0.01)));

    const windowStart = now - 10 * 60 * 1000;
    const windowRows = await dbAll(
        `SELECT bytes_sent_total, bytes_sent_delta, bytes_recv_delta, ts FROM telemetry WHERE device_id = ? AND ts >= ? ORDER BY ts ASC`,
        [deviceId, windowStart]
    );
    const destinationRows = await dbAll(
        `SELECT conns_json FROM telemetry WHERE device_id = ? AND ts >= ?`,
        [deviceId, windowStart]
    );
    const processRows = await dbAll(
        `SELECT top_processes_json FROM telemetry WHERE device_id = ? AND ts >= ?`,
        [deviceId, windowStart]
    );

    const knownRows = await dbAll(`SELECT domain FROM known_destinations WHERE device_id = ?`, [deviceId]);
    const knownSet = new Set(knownRows.map((row) => row.domain));

    const destinationBytes = {};
    const destinationRecvBytes = {};
    const destinationSet = new Set();
    const connectionKeys = new Set();
    const cloudUsage = {};
    let ipOnlyBytes = 0;
    let cloudBytes = 0;
    let riskyCategoryBytes = 0;
    const minConnConfidence = clampConfidence(
        policy.minConnectionConfidence ?? MIN_CONNECTION_CONFIDENCE,
        MIN_CONNECTION_CONFIDENCE
    );
    const minDomainConfidence = clampConfidence(
        policy.minDomainConfidence ?? MIN_DOMAIN_CONFIDENCE,
        MIN_DOMAIN_CONFIDENCE
    );
    const trustedCategories = new Set(
        (policy.trustedCategories || []).map((entry) => `${entry}`.trim().toLowerCase()).filter(Boolean)
    );
    const riskyCategories = new Set(
        (policy.riskyCategories || []).map((entry) => `${entry}`.trim().toLowerCase()).filter(Boolean)
    );
    const consistentMinCount = Math.max(1, Number(policy.destinationConsistentMinCount || DESTINATION_CONSISTENT_MIN_COUNT));
    const consistentMinDays = Math.max(1, Number(policy.destinationConsistentMinDays || DESTINATION_CONSISTENT_MIN_DAYS));

    for (const row of destinationRows) {
        const conns = parseJson(row.conns_json, []);
        if (!Array.isArray(conns)) continue;
        for (const conn of conns) {
            const connConfidence = getConnectionConfidence(conn);
            if (connConfidence < minConnConfidence) continue;
            const domainConfidence = getDomainConfidence(conn);
            const destination = normalizeDestination(
                domainConfidence >= minDomainConfidence ? conn.domain || conn.Domain : conn.remoteIp || conn.ip || ''
            );
            if (!destination) continue;
            const isEstimated = Boolean(conn.isEstimated || conn.estimated);
            const bytesSent = isEstimated ? 0 : Number(conn.bytesSent || conn.bytesSentTotal || 0);
            const bytesRecv = isEstimated ? 0 : Number(conn.bytesRecv || conn.bytesRecvTotal || 0);
            if (!Number.isFinite(bytesSent) && !Number.isFinite(bytesRecv)) continue;
            destinationBytes[destination] = (destinationBytes[destination] || 0) + (Number.isFinite(bytesSent) ? bytesSent : 0);
            destinationRecvBytes[destination] = (destinationRecvBytes[destination] || 0) + (Number.isFinite(bytesRecv) ? bytesRecv : 0);
            destinationSet.add(destination);
            connectionKeys.add(`${destination}:${conn.port || 0}`);
            if (isIpAddress(destination) && !isEstimated) {
                ipOnlyBytes += Number.isFinite(bytesSent) ? bytesSent : 0;
            }
            // Dynamic Cloud Domains from Policy
            const cloudDomains = policy.cloudDomains || [];
            const match = cloudDomains.find((domain) => destination.includes(domain));
            if (match) {
                // Use the matching string as the key
                cloudUsage[match] = (cloudUsage[match] || 0) + (Number.isFinite(bytesSent) ? bytesSent : 0);
                if (!isEstimated) {
                    cloudBytes += Number.isFinite(bytesSent) ? bytesSent : 0;
                }
            }
        }
    }

    const destinationList = Array.from(destinationSet);
    const companyDestinationMap = await loadCompanyDestinations(companyId, destinationList);
    let untrustedDestinationCount = 0;
    const blockedDestinations = [];
    const destinationMeta = new Map();
    const trustTtlDaysRaw = Number(policy.destinationTrustTtlDays ?? DESTINATION_TRUST_TTL_DAYS);
    const trustTtlMs = Number.isFinite(trustTtlDaysRaw) && trustTtlDaysRaw > 0 ? trustTtlDaysRaw * DAY_IN_MS : 0;

    for (const destination of destinationList) {
        const info = companyDestinationMap.get(destination);
        const category = (info?.category || classifyDestination(destination) || 'unknown').toLowerCase();
        const trust = info?.trustLevel || 'unknown';
        const seenCount = Number(info?.seenCount || 0);
        const firstSeen = Number(info?.firstSeen || 0) || null;
        const lastSeen = Number(info?.lastSeen || 0) || null;
        const daysSeen = firstSeen && lastSeen ? Math.max(1, Math.ceil((lastSeen - firstSeen) / DAY_IN_MS)) : 0;
        const trustExpired = Boolean(trustTtlMs && lastSeen && now - lastSeen > trustTtlMs);
        const isConsistent = !trustExpired && (seenCount >= consistentMinCount || daysSeen >= consistentMinDays);
        const isTrustedCategory = trustedCategories.has(category);
        const isRiskyCategory = riskyCategories.has(category);
        const effectiveTrust =
            trust === 'blocked'
                ? 'blocked'
                : trust === 'trusted' && !trustExpired
                    ? 'trusted'
                    : isConsistent || isTrustedCategory
                        ? 'trusted'
                        : trust;
        destinationMeta.set(destination, {
            category,
            trust,
            effectiveTrust,
            isConsistent,
            isTrustedCategory,
            isRiskyCategory,
            seenCount,
            daysSeen
        });
        if (!isIpAddress(destination) && effectiveTrust !== 'trusted') untrustedDestinationCount += 1;
        if (effectiveTrust === 'blocked' && destinationBytes[destination] > BYTES_IN_MB) {
            blockedDestinations.push(destination);
        }
        if (isRiskyCategory) {
            riskyCategoryBytes += Number(destinationBytes[destination] || 0);
        }
    }

    const destinationCount = destinationList.filter((destination) => !isIpAddress(destination)).length;
    const connectionCount = connectionKeys.size;
    const newDestinations = destinationList.filter((destination) => {
        if (companyDestinationMap.has(destination)) return false;
        if (isIpAddress(destination)) return false;
        const meta = destinationMeta.get(destination);
        if (meta?.effectiveTrust === 'trusted' || meta?.isTrustedCategory) return false;
        return Number(destinationBytes[destination] || 0) > policy.newDestMinMb * BYTES_IN_MB;
    });
    const windowUploadDelta = windowRows.reduce((sum, row) => sum + Number(row.bytes_sent_delta || 0), 0);
    const windowRecvDelta = windowRows.reduce((sum, row) => sum + Number(row.bytes_recv_delta || 0), 0);

    let suspiciousProcessBytes = 0;
    let suspiciousProcessName = null;

    // Dynamic Suspicious Processes from Policy
    const suspiciousProcesses = (policy.suspiciousProcesses || []).map(p => p.toLowerCase());

    for (const row of processRows) {
        const processes = parseJson(row.top_processes_json, []);
        if (!Array.isArray(processes)) continue;
        for (const proc of processes) {
            const procConfidence = clampConfidence(proc.dataConfidence ?? proc.DataConfidence ?? proc.confidence, 1);
            if (procConfidence < minConnConfidence) continue;
            const procName = `${proc.name || proc.Name || ''}`.toLowerCase();
            if (!suspiciousProcesses.includes(procName)) continue;
            const sent = Number(proc.bytesSent || proc.BytesSent || 0);
            suspiciousProcessBytes += sent;
            if (!suspiciousProcessName || sent > 0) {
                suspiciousProcessName = proc.name || proc.Name || suspiciousProcessName;
            }
        }
    }

    if (dnsOk && cloudBytes > policy.cloudAppThresholdMb * BYTES_IN_MB) {
        const cloudList = Object.entries(cloudUsage)
            .map(([name, bytes]) => `${name} ${(Number(bytes) / BYTES_IN_MB).toFixed(1)} MB`)
            .join(', ');
        factors.push({
            code: 'cloud_app',
            score: 25,
            message: `Uso de apps cloud: ${cloudList}`,
            requiresDns: true
        });
    }
    if (dnsOk && riskyCategoryBytes > policy.riskyCategoryMb * BYTES_IN_MB) {
        factors.push({
            code: 'risky_category',
            score: 60,
            message: `[RIESGO] Destino en categorias riesgosas ${(riskyCategoryBytes / BYTES_IN_MB).toFixed(1)} MB`,
            requiresDns: true
        });
    }

    const earliest = windowRows.length > 0 ? Number(windowRows[0].bytes_sent_total || 0) : bytesSentTotal;
    const deltaUpload = Math.max(0, bytesSentTotal - earliest);
    const uploadWindowBytes = Math.max(deltaUpload, windowUploadDelta);
    const downloadWindowBytes = Math.max(0, windowRecvDelta);
    const uploadDeltas = windowRows
        .map((row) => Number(row.bytes_sent_delta || 0))
        .filter((value) => Number.isFinite(value) && value >= 0);
    const smoothingAlpha = clampConfidence(
        policy.uploadSmoothingAlpha ?? UPLOAD_SMOOTHING_ALPHA,
        UPLOAD_SMOOTHING_ALPHA
    );
    let uploadSignalBytes = uploadWindowBytes;
    if (uploadDeltas.length > 1) {
        let ema = uploadDeltas[0];
        for (let i = 1; i < uploadDeltas.length; i += 1) {
            ema = smoothingAlpha * uploadDeltas[i] + (1 - smoothingAlpha) * ema;
        }
        const samplesPer10m = 60; // Simplified estimation for now
        uploadSignalBytes = Math.max(ema * samplesPer10m, uploadWindowBytes * 0.7);
    }

    const baselineMinSamples = Math.max(10, Number(policy.baselineMinSamples || BASELINE_MIN_SAMPLES));
    const baselineHourMinSamples = Math.max(2, Number(policy.baselineHourMinSamples || BASELINE_HOUR_MIN_SAMPLES));
    const deviceBaselineReady = deviceBaseline && Number(deviceBaseline.sampleCount || 0) >= baselineMinSamples;
    const companyBaselineReady = companyBaseline && Number(companyBaseline.sampleCount || 0) >= baselineMinSamples;
    const bucketInfo = resolveTimeBuckets(now, policy.timezoneOffsetMinutes ?? TIMEZONE_OFFSET_MINUTES);
    const hourIdx = bucketInfo ? bucketInfo.hour : null;
    const weekdayIdx = bucketInfo ? bucketInfo.weekday : null;
    const resolveBaselineMetric = (metricKey) => {
        const candidates = [];
        const includeBaseline = (baseline, ready) => {
            if (!baseline) return;
            if (ready) candidates.push(Number(baseline[metricKey] || 0));
            if (policy.baselineByHourEnabled && hourIdx !== null) {
                const value = getBaselineBucketMetric(baseline.hourly, metricKey, hourIdx, baselineHourMinSamples);
                if (value !== null) candidates.push(value);
            }
            if (policy.baselineByWeekdayEnabled && weekdayIdx !== null) {
                const value = getBaselineBucketMetric(baseline.weekday, metricKey, weekdayIdx, baselineHourMinSamples);
                if (value !== null) candidates.push(value);
            }
        };
        includeBaseline(deviceBaseline, deviceBaselineReady);
        includeBaseline(companyBaseline, companyBaselineReady);
        return Math.max(...candidates, 0);
    };
    const baselineUpload = resolveBaselineMetric('avgUpload10m');
    const baselineDestinations = resolveBaselineMetric('avgDestinations10m');
    const baselineRawIp = resolveBaselineMetric('avgRawIp10m');
    const roleMultipliers = policy.roleBaselineMultipliers || {};
    const roleKey = assignedRole ? `${assignedRole}` : '';
    const roleMultiplierRaw =
        roleMultipliers[roleKey] ??
        roleMultipliers[roleKey.toUpperCase?.() || roleKey] ??
        roleMultipliers[roleKey.toLowerCase?.() || roleKey] ??
        1;
    const roleMultiplier = Number.isFinite(Number(roleMultiplierRaw)) && Number(roleMultiplierRaw) > 0 ? Number(roleMultiplierRaw) : 1;
    const adjustedBaselineUpload = baselineUpload * roleMultiplier;
    const adjustedBaselineDestinations = baselineDestinations * roleMultiplier;
    const adjustedBaselineRawIp = baselineRawIp * roleMultiplier;

    const uploadSpikeThresholdBytes = Math.max(
        policy.uploadSpikeMb * BYTES_IN_MB,
        adjustedBaselineUpload * policy.baselineUploadMultiplier
    );
    const destinationFanoutThreshold = Math.max(
        policy.destFanoutCount,
        Math.ceil(adjustedBaselineDestinations * policy.baselineDestMultiplier)
    );
    const rawIpThresholdBytes = Math.max(
        policy.rawIpMb * BYTES_IN_MB,
        adjustedBaselineRawIp * policy.baselineRawIpMultiplier
    );

    if (!estatsOk || !dnsOk) {
        factors.push({
            code: 'data_quality',
            score: 0,
            message: `Calidad de datos baja: EStats ${(estatsCoverage * 100).toFixed(0)}% (min ${(minEstatsCoverage * 100).toFixed(0)}%), DNS ${(dnsCoverage * 100).toFixed(0)}% (min ${(minDnsCoverage * 100).toFixed(0)}%)`
        });
    }

    if (uploadSignalBytes > uploadSpikeThresholdBytes) {
        factors.push({
            code: 'upload_spike',
            score: 50,
            message: `Subida de ${(uploadWindowBytes / BYTES_IN_MB).toFixed(1)} MB en 10 minutos`
        });
    }
    if (AFTER_HOURS_RULE_ENABLED && attendanceConfig && !isWithinSchedule(attendanceConfig) && uploadSignalBytes > policy.afterHoursMb * BYTES_IN_MB) {
        factors.push({
            code: 'after_hours_transfer',
            score: 20,
            message: `Actividad fuera de jornada con ${(uploadWindowBytes / BYTES_IN_MB).toFixed(1)} MB`
        });
    }
    if (uploadSignalBytes > policy.uploadRatioMb * BYTES_IN_MB && downloadWindowBytes > 0 && uploadSignalBytes > downloadWindowBytes * policy.uploadRatioMultiplier) {
        factors.push({
            code: 'upload_ratio',
            score: 15,
            message: `Subida dominante (${(uploadWindowBytes / BYTES_IN_MB).toFixed(1)} MB vs ${(downloadWindowBytes / BYTES_IN_MB).toFixed(1)} MB)`
        });
    }
    if (dnsOk && untrustedDestinationCount >= destinationFanoutThreshold) {
        factors.push({
            code: 'destination_fanout',
            score: 20,
            message: `Conexiones a ${untrustedDestinationCount} destinos (no confiables) en 10 minutos`,
            requiresDns: true
        });
    }
    if (estatsOk && connectionCount >= policy.connFanoutCount) {
        factors.push({
            code: 'connection_fanout',
            score: 15,
            message: `Fan-out de conexiones (${connectionCount} sockets)`,
            requiresEstats: true
        });
    }
    if (dnsOk && newDestinations.length >= policy.newDestFanoutCount) {
        factors.push({
            code: 'new_destination_fanout',
            score: 20,
            message: `Multiples destinos nuevos (${newDestinations.length})`,
            requiresDns: true
        });
    }
    if (estatsOk && ipOnlyBytes > rawIpThresholdBytes) {
        factors.push({
            code: 'raw_ip_transfer',
            score: 20,
            message: `Trafico a IPs sin dominio (${(ipOnlyBytes / BYTES_IN_MB).toFixed(1)} MB)`,
            requiresEstats: true
        });
    }
    if (suspiciousProcessBytes > policy.suspiciousProcMb * BYTES_IN_MB) {
        factors.push({
            code: 'suspicious_process_volume',
            score: 30,
            message: `Proceso sospechoso ${suspiciousProcessName || ''} con ${(suspiciousProcessBytes / BYTES_IN_MB).toFixed(1)} MB`,
            requiresEstats: true
        });
    }
    if (dnsOk && blockedDestinations.length > 0) {
        factors.push({
            code: 'blocked_destination',
            score: 40,
            message: `Destino bloqueado detectado (${blockedDestinations.slice(0, 3).join(', ')})`,
            requiresDns: true
        });
    }
    // Dynamic Sensitive Files/Folders from Policy
    const sensitiveFiles = (policy.sensitiveFiles || []).map(f => f.toLowerCase());

    if (recentWorkFiles.length > 0) {
        if (activityTags.includes('work_files_after_hours')) {
            factors.push({
                code: 'work_files_after_hours',
                score: 25,
                message: `Archivos de trabajo fuera de horario (${recentWorkFiles.length})`
            });
        }

        let sensitiveCount = 0;
        let sensitiveExample = null;
        for (const file of recentWorkFiles) {
            const path = (file.path || file || '').toLowerCase();
            const isSensitive = sensitiveFiles.some(s => path.includes(s));
            // Check for root drives explicitly if requested (simple heuristic)
            const isRoot = /^[a-z]:\\$/.test(path);

            if (isSensitive || isRoot) {
                sensitiveCount++;
                sensitiveExample = file.path || file;
            }
        }

        if (sensitiveCount > 0) {
            factors.push({
                code: 'sensitive_file_access',
                score: 85,
                message: `[CRITICO] Acceso a sistema/sensible detectado: ${sensitiveExample} (y ${sensitiveCount - 1} mas)`
            });
        }
    }

    let hasUncommonPort = false;
    const commonPorts = new Set([80, 443, 8080, 8443, 53]);
    for (const conn of connections) {
        const connConfidence = getConnectionConfidence(conn);
        if (connConfidence < minConnConfidence) continue;
        const domainConfidence = getDomainConfidence(conn);
        const destination = normalizeDestination(
            domainConfidence >= minDomainConfidence ? conn.domain || conn.Domain : conn.remoteIp || conn.ip || ''
        );
        if (!destination) continue;
        const bytes = destinationBytes[destination] || 0;
        const destinationInfo = destinationMeta.get(destination) || companyDestinationMap.get(destination) || {};
        const trust = destinationInfo.effectiveTrust || destinationInfo.trustLevel || destinationInfo.trust || 'unknown';
        if (dnsOk && !isIpAddress(destination) && trust !== 'trusted' && bytes > policy.newDestMb * BYTES_IN_MB) {
            factors.push({
                code: 'new_destination',
                score: 30,
                message: `Destino nuevo ${destination} con ${(bytes / BYTES_IN_MB).toFixed(1)} MB`,
                requiresDns: true
            });
        }
        // Note: We don't do DB insert for new destinations here anymore as it's better handled in destinationService or upsert logic
        if (conn.port && !commonPorts.has(Number(conn.port))) {
            hasUncommonPort = true;
        }
    }
    if (hasUncommonPort) {
        factors.push({
            code: 'uncommon_port',
            score: 15,
            message: 'Puerto poco comun detectado',
            requiresEstats: true
        });
    }

    const suspect = topProcesses.find((p) => suspiciousProcesses.includes((p.name || '').toLowerCase()));
    if (suspect) {
        const procName = (suspect.name || '').toLowerCase();
        const isAdminTool = procName.includes('cmd') || procName.includes('powershell') || procName.includes('terminal');

        factors.push({
            code: isAdminTool ? 'admin_tool_usage' : 'suspicious_process',
            score: isAdminTool ? 75 : 50,
            message: isAdminTool ? `[ALERTA] Uso de herramienta administrativa: ${suspect.name}` : `Proceso sospechoso: ${suspect.name}`,
            requiresEstats: true
        });
    }

    // [ATTENDANCE ALERTS]
    if (attendanceConfig && isWithinSchedule(attendanceConfig)) { // Only check if currently supposed to be working or entering work
        const tolerance = attendanceConfig.toleranceMinutes || 15;
        const lunchTolerance = attendanceConfig.lunchToleranceMinutes || 15;
        const [shiftStartH, shiftStartM] = attendanceConfig.shiftStart.split(':').map(Number);

        // 1. Late Arrival
        // Trigger if:
        // - First seen today (previousLastSeen is null or from previous day)
        // - Current time > shiftStart + tolerance
        // - Current time is NOT deep into the shift (e.g. only check within first 4 hours to avoid alerting on afternoon power-on)
        const shiftStartMinutes = shiftStartH * 60 + shiftStartM;
        const nowMinutes = minutesSinceMidnight(new Date(now));
        const todayStartTs = new Date(now).setHours(0, 0, 0, 0);

        const isFirstSeenToday = !previousLastSeen || previousLastSeen < todayStartTs;
        const isLate = nowMinutes > (shiftStartMinutes + tolerance);
        // Safety: Don't alert if we are > 4 hours past start (maybe they were just offline) OR if it's lunch time
        const isTooLateToCheck = nowMinutes > (shiftStartMinutes + 240);

        if (isFirstSeenToday && isLate && !isTooLateToCheck) {
            factors.push({
                code: 'late_arrival',
                score: 15,
                message: `Llegada tardía detectada (${Math.floor(nowMinutes - shiftStartMinutes)} min tarde)`,
            });
        }

        // 2. Extended Lunch
        // Trigger if:
        // - We have a previousLastSeen from today
        // - The gap between now and last seen is > lunchDuration + tolerance
        // - The gap overlaps with the configured lunch window
        if (previousLastSeen && previousLastSeen > todayStartTs && attendanceConfig.lunchStart) {
            const gapMinutes = (now - previousLastSeen) / 60000;
            const authorizedLunch = (attendanceConfig.lunchDuration || 60) + lunchTolerance;

            if (gapMinutes > authorizedLunch) {
                const [lunchH, lunchM] = attendanceConfig.lunchStart.split(':').map(Number);
                const lunchStartMinutes = lunchH * 60 + lunchM;
                const lunchEndMinutes = lunchStartMinutes + (attendanceConfig.lunchDuration || 60); // approximate end

                // Check if the gap includes the lunch period
                // A simple heuristic: if the previous seen was before/during lunch and now is after lunch
                const prevDate = new Date(previousLastSeen);
                const prevMinutes = minutesSinceMidnight(prevDate);

                // Overlap check: Did the potential break cover the lunch start?
                const gapCoveredLunch = prevMinutes <= (lunchStartMinutes + 30) && nowMinutes >= lunchStartMinutes;

                if (gapCoveredLunch) {
                    factors.push({
                        code: 'extended_lunch',
                        score: 15, // Medium-Low severity
                        message: `Almuerzo extendido detectado (${Math.floor(gapMinutes)} min > ${attendanceConfig.lunchDuration} min)`,
                    });
                }
            }
        }
    }

    const uniqueCodes = new Set();
    let score = 0;
    const deduped = [];
    const applyQualityScale = (factor) => {
        if (!factor) return factor;
        let scale = 1;
        if (factor.requiresEstats) scale = Math.min(scale, estatsScale);
        if (factor.requiresDns) scale = Math.min(scale, dnsScale);
        if (scale >= 0.999 || factor.score === 0) return factor;
        const scaledScore = Math.max(1, Math.round(factor.score * scale));
        return { ...factor, score: scaledScore, scoreScale: Number(scale.toFixed(2)) };
    };
    factors.forEach((f) => {
        if (uniqueCodes.has(f.code)) return;
        uniqueCodes.add(f.code);
        const scaled = applyQualityScale(f);
        deduped.push(scaled);
        score += scaled.score;
    });

    const overallScale = Math.min(estatsScale, dnsScale);
    let finalScore = score;
    if (overallScale < 0.999) {
        finalScore = Math.max(0, Math.round(score * overallScale));
        if (finalScore !== score) {
            deduped.push({
                code: 'data_quality_scale',
                score: 0,
                message: `Score ajustado por calidad de datos (x${overallScale.toFixed(2)})`
            });
        }
    }

    // [ATTENDANCE ALERTS]
    if (attendanceConfig && isWithinSchedule(attendanceConfig)) { // Only check if currently supposed to be working or entering work
        const tolerance = attendanceConfig.toleranceMinutes || 15;
        const lunchTolerance = attendanceConfig.lunchToleranceMinutes || 15;
        const [shiftStartH, shiftStartM] = attendanceConfig.shiftStart.split(':').map(Number);

        // 1. Late Arrival
        // Trigger if:
        // - First seen today (previousLastSeen is null or from previous day)
        // - Current time > shiftStart + tolerance
        // - Current time is NOT deep into the shift (e.g. only check within first 4 hours to avoid alerting on afternoon power-on)
        const shiftStartMinutes = shiftStartH * 60 + shiftStartM;
        const nowMinutes = minutesSinceMidnight(new Date(now));
        const todayStartTs = new Date(now).setHours(0, 0, 0, 0);

        const isFirstSeenToday = !previousLastSeen || previousLastSeen < todayStartTs;
        const isLate = nowMinutes > (shiftStartMinutes + tolerance);
        // Safety: Don't alert if we are > 4 hours past start (maybe they were just offline) OR if it's lunch time
        const isTooLateToCheck = nowMinutes > (shiftStartMinutes + 240);

        if (isFirstSeenToday && isLate && !isTooLateToCheck) {
            factors.push({
                code: 'late_arrival',
                score: 15,
                message: `Llegada tardía detectada (${Math.floor(nowMinutes - shiftStartMinutes)} min tarde)`,
            });
        }

        // 2. Extended Lunch
        // Trigger if:
        // - We have a previousLastSeen from today
        // - The gap between now and last seen is > lunchDuration + tolerance
        // - The gap overlaps with the configured lunch window
        if (previousLastSeen && previousLastSeen > todayStartTs && attendanceConfig.lunchStart) {
            const gapMinutes = (now - previousLastSeen) / 60000;
            const authorizedLunch = (attendanceConfig.lunchDuration || 60) + lunchTolerance;

            if (gapMinutes > authorizedLunch) {
                const [lunchH, lunchM] = attendanceConfig.lunchStart.split(':').map(Number);
                const lunchStartMinutes = lunchH * 60 + lunchM;
                const lunchEndMinutes = lunchStartMinutes + (attendanceConfig.lunchDuration || 60); // approximate end

                // Check if the gap includes the lunch period
                // A simple heuristic: if the previous seen was before/during lunch and now is after lunch
                const prevDate = new Date(previousLastSeen);
                const prevMinutes = minutesSinceMidnight(prevDate);

                // Overlap check: Did the potential break cover the lunch start?
                const gapCoveredLunch = prevMinutes <= (lunchStartMinutes + 30) && nowMinutes >= lunchStartMinutes;

                if (gapCoveredLunch) {
                    factors.push({
                        code: 'extended_lunch',
                        score: 15, // Medium-Low severity
                        message: `Almuerzo extendido detectado (${Math.floor(gapMinutes)} min > ${attendanceConfig.lunchDuration} min)`,
                    });
                }
            }
        }
    }

    return { score: finalScore, factors: deduped };
};
