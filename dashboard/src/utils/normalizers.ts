import { ProcessInfo, NetworkConn, Device, Alert, CompanyPolicyConfig, AuditEvent, OutboxEntry, OutboxSummary, AttendanceConfig, AttendanceStatus } from '../types';
import { clampConfidence, formatTime, formatDateTime, formatIso, parseTimestamp, getSlaMinutes } from './formatters';
import { MOCK_COMPANY_POLICY_CONFIGS } from '../constants/mockData';

const DEFAULT_ATTENDANCE_CONFIG: AttendanceConfig = { shiftStart: '09:00', shiftEnd: '18:00', lunchStart: '13:00', lunchDuration: 60 };
const DEFAULT_ATTENDANCE_STATUS: AttendanceStatus = { actualArrival: '--', isLate: false, actualLunchDuration: 0, isLunchExtended: false };

export const normalizeProcesses = (raw: any[]): ProcessInfo[] => (raw || []).map((p: any) => {
    const sent = Number(p.bytesSent || p.BytesSent || 0);
    const recv = Number(p.bytesRecv || p.BytesRecv || 0);
    const dataConfidence = clampConfidence(p.dataConfidence ?? p.DataConfidence, sent || recv ? 1 : 0.2);
    return {
        pid: Number(p.pid || p.Pid || 0),
        name: p.name || p.Name || 'unknown',
        bytesSent: sent,
        bytesRecv: recv,
        workingSet: Number(p.workingSet || p.WorkingSet || p.WorkingSet64 || 0),
        isSuspicious: Boolean(p.isSuspicious ?? p.IsSuspicious),
        category: p.category || 'System',
        dataConfidence,
        dataSource: p.dataSource || p.DataSource || (sent || recv ? 'estats' : 'memory')
    };
});

export const normalizeConnections = (raw: any[], ts?: number): NetworkConn[] => (raw || []).map((c: any) => {
    const isEstimated = Boolean(c.isEstimated ?? c.estimated ?? c.Estimated);
    const dataConfidence = clampConfidence(c.dataConfidence ?? c.DataConfidence, isEstimated ? 0.2 : 1);
    const domainConfidence = clampConfidence(c.domainConfidence ?? c.DomainConfidence, c.domain || c.Domain ? 1 : 0);
    const confidence = clampConfidence(c.confidence - c.Confidence, Math.round((dataConfidence * 0.7 + domainConfidence * 0.3) * 100) / 100);
    return {
        remoteIp: c.remoteIp || c.RemoteIp || c.ip || '-',
        domain: c.domain || c.Domain || c.remoteIp || c.RemoteIp || c.ip || '-',
        port: Number(c.port || c.Port || 0),
        bytesSent: Number(c.bytesSent || c.BytesSent || 0),
        bytesRecv: Number(c.bytesRecv || c.BytesRecv || 0),
        isNew: Boolean(c.isNew),
        timestamp: formatTime(ts),
        pid: Number(c.pid || c.Pid || 0) || undefined,
        processName: c.processName || c.ProcessName || c.name || undefined,
        isEstimated,
        dataConfidence,
        domainConfidence,
        confidence,
        domainSource: c.domainSource || c.DomainSource || undefined
    };
});

export const normalizeRiskFactors = (raw: any): string[] => {
    if (!Array.isArray(raw)) return [];
    return raw.map((item) => {
        if (typeof item === 'string') return item;
        if (item?.message) return item.message;
        if (item?.code) return item.code;
        return '';
    }).filter(Boolean);
};

export const normalizeDevice = (raw: any): Device => {
    const attendanceConfig = raw.attendanceConfig || DEFAULT_ATTENDANCE_CONFIG;
    const attendanceStatus = raw.attendanceStatus || DEFAULT_ATTENDANCE_STATUS;
    const workHours = attendanceConfig?.shiftStart && attendanceConfig?.shiftEnd
        ? `${attendanceConfig.shiftStart} - ${attendanceConfig.shiftEnd}`
        : 'Standard';
    const riskScore = Number(raw.riskScore || 0);
    return {
        id: raw.id,
        organizationId: raw.companyId || raw.organizationId || 'org-default',
        hostname: raw.hostname || 'unknown',
        user: raw.username || raw.user || 'unknown',
        userRole: raw.userRole || 'Empleado',
        attendanceConfig,
        attendanceStatus,
        assignedUserId: raw.assignedUserId || raw.assigned_user_id || undefined,
        assignedUserName: raw.assignedUserName || raw.assigned_user_name || undefined,
        assignedUserEmail: raw.assignedUserEmail || raw.assigned_user_email || undefined,
        assignedAt: raw.assignedAt || raw.assigned_at || undefined,
        assignedBy: raw.assignedBy || raw.assigned_by || undefined,
        assignedByEmail: raw.assignedByEmail || raw.assigned_by_email || undefined,
        ip: raw.ip || '-',
        location: raw.location || 'N/A',
        status: raw.status || 'offline',
        lastSeen: raw.lastSeen ? formatDateTime(raw.lastSeen) : (raw.lastSeenText || 'N/A'),
        riskScore,
        riskFactors: normalizeRiskFactors(raw.riskFactors || raw.lastAlertFactors),
        os: raw.os || 'unknown',
        agentVersion: raw.agentVersion || 'unknown',
        cpu: Number(raw.cpu || 0),
        ram: Number(raw.ram || 0),
        disk: Number(raw.disk || 0),
        networkUp: Number(raw.networkUp || 0),
        networkDown: Number(raw.networkDown || 0),
        bytesSentTotal: Number(raw.bytesSentTotal || 0),
        bytesRecvTotal: Number(raw.bytesRecvTotal || 0),
        topProcesses: normalizeProcesses(raw.topProcesses || []),
        connections: normalizeConnections(raw.connections || [], raw.lastTelemetryAt || raw.lastTelemetryTs),
        connectionStats: raw.connectionStats || raw.lastConnectionStats || null,
        activityTags: Array.isArray(raw.activityTags) ? raw.activityTags : [],
        recentWorkFiles: Array.isArray(raw.recentWorkFiles) ? raw.recentWorkFiles : [],
        workHours,
        trustScore: Math.max(0, 100 - riskScore),
        riskTrend: riskScore >= 60 ? 'up' : 'stable',
        department: raw.department || 'N/A',
        encryptionStatus: raw.encryptionStatus ?? true,
        firewallStatus: raw.firewallStatus ?? true,
        lastScan: raw.lastScan || 'Auto',
        currentWindow: raw.currentWindow || '-',
        idleTime: Number(raw.idleTime ?? 0),
        productivityScore: Number(raw.productivityScore ?? 100),
        recentActivity: raw.recentActivity || [],
        fileLogs: raw.fileLogs || [],
        screenshots: raw.screenshots || [],
        playbooks: raw.playbooks || [],
        vulnerabilities: raw.vulnerabilities || [],
        aiInsights: raw.aiInsights || [],
        tags: Array.isArray(raw.tags) ? raw.tags : []
    };
};

export const normalizeAlert = (raw: any): Alert => {
    const ts = raw.ts || raw.createdAt || Date.now();
    const details = raw.details || raw.detailsJson || raw.details_json;
    const detailText = Array.isArray(details)
        ? details.map((item: any) => item?.message || item?.code || '').filter(Boolean).join(' | ')
        : typeof details === 'object'
            ? JSON.stringify(details)
            : (details || '');
    const occurrenceCount = Number(raw.occurrenceCount ?? raw.occurrence_count ?? 1);
    const lastOccurrenceAt = parseTimestamp(raw.lastOccurrenceAt ?? raw.last_occurrence_at ?? ts);
    return {
        id: raw.id,
        deviceId: raw.deviceId || raw.device_id,
        hostname: raw.hostname || '-',
        type: raw.type || 'unknown',
        severity: raw.severity || 'low',
        timestamp: formatTime(ts),
        details: detailText,
        status: raw.status || 'active',
        aiConfidence: raw.aiConfidence ?? 100,
        score: Number(raw.score || 0),
        assignedTo: raw.assignedTo || raw.assigned_to,
        resolvedAt: raw.ackAt ? formatTime(raw.ackAt) : raw.resolvedAt,
        createdAt: formatIso(ts),
        slaMinutes: raw.slaMinutes,
        occurrenceCount: Number.isFinite(occurrenceCount) ? occurrenceCount : 1,
        lastOccurrenceAt: lastOccurrenceAt ?? undefined
    };
};

export const normalizePolicyConfig = (raw: any): CompanyPolicyConfig => {
    const fallback = MOCK_COMPANY_POLICY_CONFIGS['org-default'];
    const pick = (value: any, defaultValue: number) => {
        const num = Number(value);
        return Number.isFinite(num) ? num : defaultValue;
    };
    const pickBool = (value: any, defaultValue: boolean) => {
        if (typeof value === 'boolean') return value;
        if (typeof value === 'number') return value === 1;
        if (typeof value === 'string') {
            const normalized = value.trim().toLowerCase();
            if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
            if (['false', '0', 'no', 'off'].includes(normalized)) return false;
        }
        return defaultValue;
    };
    const pickList = (value: any, defaultValue: string[]) => {
        if (Array.isArray(value)) return value.map(String).map(v => v.trim()).filter(Boolean);
        if (typeof value === 'string') {
            return value.split(',').map(v => v.trim()).filter(Boolean);
        }
        return defaultValue;
    };
    const pickObject = (value: any, defaultValue: Record<string, number>) => {
        if (value && typeof value === 'object' && !Array.isArray(value)) return value;
        if (typeof value === 'string') {
            try {
                const parsed = JSON.parse(value);
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) return parsed;
            } catch { }
        }
        return defaultValue;
    };
    return {
        alertScoreThreshold: pick(raw?.alertScoreThreshold, fallback.alertScoreThreshold),
        alertSeverityHighThreshold: pick(raw?.alertSeverityHighThreshold, fallback.alertSeverityHighThreshold),
        uploadSpikeMb: pick(raw?.uploadSpikeMb, fallback.uploadSpikeMb),
        afterHoursMb: pick(raw?.afterHoursMb, fallback.afterHoursMb),
        uploadRatioMb: pick(raw?.uploadRatioMb, fallback.uploadRatioMb),
        uploadRatioMultiplier: pick(raw?.uploadRatioMultiplier, fallback.uploadRatioMultiplier),
        destFanoutCount: pick(raw?.destFanoutCount, fallback.destFanoutCount),
        connFanoutCount: pick(raw?.connFanoutCount, fallback.connFanoutCount),
        newDestFanoutCount: pick(raw?.newDestFanoutCount, fallback.newDestFanoutCount),
        newDestMinMb: pick(raw?.newDestMinMb, fallback.newDestMinMb),
        newDestMb: pick(raw?.newDestMb, fallback.newDestMb),
        rawIpMb: pick(raw?.rawIpMb, fallback.rawIpMb),
        suspiciousProcMb: pick(raw?.suspiciousProcMb, fallback.suspiciousProcMb),
        cloudAppThresholdMb: pick(raw?.cloudAppThresholdMb, fallback.cloudAppThresholdMb),
        baselineUploadMultiplier: pick(raw?.baselineUploadMultiplier, fallback.baselineUploadMultiplier),
        baselineDestMultiplier: pick(raw?.baselineDestMultiplier, fallback.baselineDestMultiplier),
        baselineRawIpMultiplier: pick(raw?.baselineRawIpMultiplier, fallback.baselineRawIpMultiplier),
        baselineLookbackDays: pick(raw?.baselineLookbackDays, fallback.baselineLookbackDays),
        baselineMinSamples: pick(raw?.baselineMinSamples, fallback.baselineMinSamples),
        baselineRefreshMinutes: pick(raw?.baselineRefreshMinutes, fallback.baselineRefreshMinutes),
        baselineByHourEnabled: pickBool(raw?.baselineByHourEnabled, fallback.baselineByHourEnabled),
        baselineByWeekdayEnabled: pickBool(raw?.baselineByWeekdayEnabled, fallback.baselineByWeekdayEnabled),
        baselineHourMinSamples: pick(raw?.baselineHourMinSamples, fallback.baselineHourMinSamples),
        timezoneOffsetMinutes: pick(raw?.timezoneOffsetMinutes, fallback.timezoneOffsetMinutes),
        minConnectionConfidence: clampConfidence(raw?.minConnectionConfidence, fallback.minConnectionConfidence),
        minDomainConfidence: clampConfidence(raw?.minDomainConfidence, fallback.minDomainConfidence),
        minEstatsCoverage: clampConfidence(raw?.minEstatsCoverage, fallback.minEstatsCoverage),
        minDnsCoverage: clampConfidence(raw?.minDnsCoverage, fallback.minDnsCoverage),
        destinationConsistentMinCount: pick(raw?.destinationConsistentMinCount, fallback.destinationConsistentMinCount),
        destinationConsistentMinDays: pick(raw?.destinationConsistentMinDays, fallback.destinationConsistentMinDays),
        destinationTrustTtlDays: pick(raw?.destinationTrustTtlDays, fallback.destinationTrustTtlDays),
        trustedCategories: pickList(raw?.trustedCategories, fallback.trustedCategories),
        riskyCategories: pickList(raw?.riskyCategories, fallback.riskyCategories),
        roleBaselineMultipliers: pickObject(raw?.roleBaselineMultipliers, fallback.roleBaselineMultipliers),
        qualityScoreScaleMin: clampConfidence(raw?.qualityScoreScaleMin, fallback.qualityScoreScaleMin),
        riskyCategoryMb: pick(raw?.riskyCategoryMb, fallback.riskyCategoryMb),
        uploadSmoothingAlpha: clampConfidence(raw?.uploadSmoothingAlpha, fallback.uploadSmoothingAlpha)
    };
};

export const normalizeAuditEvent = (raw: any): AuditEvent => {
    const createdAt = parseTimestamp(raw.createdAt || raw.created_at || raw.ts || raw.time);
    const actor = raw.actorName || raw.actorEmail || raw.actor || raw.actor_id || 'system';
    const meta = raw.meta || raw.metadata || raw.metadata_json;
    const metaText = typeof meta === 'string' ? meta : meta ? JSON.stringify(meta) : undefined;
    return {
        id: raw.id || `audit-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        ts: createdAt || Date.now(),
        actor,
        action: raw.action || 'unknown',
        meta: metaText
    };
};

export const normalizeOutboxEntry = (raw: any): OutboxEntry => {
    const createdAt = parseTimestamp(raw.createdAt || raw.created_at);
    const updatedAt = parseTimestamp(raw.updatedAt || raw.updated_at);
    const nextAttemptAt = parseTimestamp(raw.nextAttemptAt || raw.next_attempt_at);
    return {
        id: raw.id || raw.outboxId || `outbox-${Date.now()}-${Math.random().toString(16).slice(2)}`,
        companyId: raw.companyId || raw.company_id || null,
        alertId: raw.alertId || raw.alert_id || null,
        channel: raw.channel || 'email',
        status: raw.status || 'pending',
        attemptCount: Number(raw.attemptCount ?? raw.attempt_count ?? 0),
        lastError: raw.lastError || raw.last_error || null,
        nextAttemptAt,
        createdAt,
        updatedAt
    };
};

export const normalizeOutboxSummary = (raw: any): OutboxSummary => {
    const base: OutboxSummary = {
        pending: 0,
        processing: 0,
        retry: 0,
        failed: 0,
        sent: 0,
        skipped: 0
    };
    if (!raw || typeof raw !== 'object') return base;
    Object.keys(base).forEach((key) => {
        base[key as keyof OutboxSummary] = Number(raw[key] || 0);
    });
    return base;
};

export const normalizeUser = (raw: any): any => { // Using explicit type User if available or any for now to avoid circular deps
    return {
        id: raw.id,
        name: raw.name || raw.email || 'Unknown',
        email: raw.email,
        role: raw.role || 'USER',
        organizationId: raw.companyId || raw.company_id || 'org-default',
        lastLogin: raw.lastLogin ? formatDateTime(raw.lastLogin) : 'Nunca',
        mfaEnabled: Boolean(raw.mfaEnabled),
        consentAccepted: Boolean(raw.consentAccepted)
    };
};
