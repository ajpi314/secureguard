import { dbRun, dbGet } from '../config/db.js';
import { parseBoolean, parseJsonObject, parseJsonArray } from '../utils/parsers.js';
import { getCompanyPolicy, policyCache } from '../services/policyService.js';
import { logAuditEvent } from '../services/auditService.js';
import { cacheGet, cacheSet, cacheDel } from '../services/cacheService.js';

const numericMapping = {
    alertScoreThreshold: 'alert_score_threshold',
    alertSeverityHighThreshold: 'alert_severity_high_threshold',
    uploadSpikeMb: 'upload_spike_mb',
    afterHoursMb: 'after_hours_mb',
    uploadRatioMb: 'upload_ratio_mb',
    uploadRatioMultiplier: 'upload_ratio_multiplier',
    destFanoutCount: 'dest_fanout_count',
    connFanoutCount: 'conn_fanout_count',
    newDestFanoutCount: 'new_dest_fanout_count',
    newDestMinMb: 'new_dest_min_mb',
    newDestMb: 'new_dest_mb',
    rawIpMb: 'raw_ip_mb',
    suspiciousProcMb: 'suspicious_proc_mb',
    cloudAppThresholdMb: 'cloud_app_threshold_mb',
    baselineUploadMultiplier: 'baseline_upload_multiplier',
    baselineDestMultiplier: 'baseline_dest_multiplier',
    baselineRawIpMultiplier: 'baseline_raw_ip_multiplier',
    baselineLookbackDays: 'baseline_lookback_days',
    baselineMinSamples: 'baseline_min_samples',
    baselineRefreshMinutes: 'baseline_refresh_minutes',
    baselineHourMinSamples: 'baseline_hour_min_samples',
    timezoneOffsetMinutes: 'timezone_offset_minutes',
    minConnectionConfidence: 'min_connection_confidence',
    minDomainConfidence: 'min_domain_confidence',
    minEstatsCoverage: 'min_estats_coverage',
    minDnsCoverage: 'min_dns_coverage',
    destinationConsistentMinCount: 'destination_consistent_min_count',
    destinationConsistentMinDays: 'destination_consistent_min_days',
    destinationTrustTtlDays: 'destination_trust_ttl_days',
    qualityScoreScaleMin: 'quality_score_scale_min',
    riskyCategoryMb: 'risky_category_mb',
    uploadSmoothingAlpha: 'upload_smoothing_alpha'
};

const booleanMapping = {
    baselineByHourEnabled: 'baseline_hour_enabled',
    baselineByWeekdayEnabled: 'baseline_weekday_enabled'
};

const jsonMapping = {
    trustedCategories: 'trusted_categories_json',
    riskyCategories: 'risky_categories_json',
    suspiciousProcesses: 'suspicious_processes_json',
    cloudDomains: 'cloud_domains_json',
    roleBaselineMultipliers: 'role_baseline_multipliers_json'
};

export const getPolicy = async (req, res) => {
    const companyId = req.params.companyId || req.user?.companyId;
    if (!companyId) return res.status(400).json({ error: 'Company ID required' });

    try {
        const cacheKey = `policy:${companyId}`;
        const cached = await cacheGet(cacheKey);
        if (cached) {
            return res.json(cached);
        }

        const row = await dbGet('SELECT * FROM company_policies WHERE company_id = ?', [companyId]);
        if (!row) {
            return res.status(404).json({ error: 'Policy not found' });
        }

        // Parse JSON fields
        const policy = { ...row };
        ['trusted_categories_json', 'risky_categories_json', 'role_baseline_multipliers_json'].forEach(field => {
            if (policy[field]) policy[field] = JSON.parse(policy[field]);
        });

        await cacheSet(cacheKey, policy, 600);
        res.json(policy);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

export const updatePolicy = async (req, res) => {
    const targetCompanyId = req.params.companyId;
    if (req.user.role !== 'SUPERADMIN' && req.user.companyId !== targetCompanyId) {
        return res.status(403).json({ error: 'forbidden' });
    }

    const payload = req.body || {};
    const now = Date.now();

    const columns = [];
    const values = [];
    const invalidFields = [];

    Object.entries(numericMapping).forEach(([key, column]) => {
        if (payload[key] === undefined || payload[key] === null) return;
        const numericValue = Number(payload[key]);
        if (!Number.isFinite(numericValue)) {
            invalidFields.push(key);
            return;
        }
        columns.push(column);
        values.push(numericValue);
    });

    Object.entries(booleanMapping).forEach(([key, column]) => {
        if (payload[key] === undefined || payload[key] === null) return;
        const boolValue = parseBoolean(payload[key], null);
        if (boolValue === null) {
            invalidFields.push(key);
            return;
        }
        columns.push(column);
        values.push(boolValue ? 1 : 0);
    });

    Object.entries(jsonMapping).forEach(([key, column]) => {
        if (payload[key] === undefined || payload[key] === null) return;
        if (key === 'roleBaselineMultipliers') {
            const parsed = parseJsonObject(payload[key], null);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
                invalidFields.push(key);
                return;
            }
            columns.push(column);
            values.push(JSON.stringify(parsed));
            return;
        }
        const parsed = parseJsonArray(payload[key], null);
        if (!parsed || !Array.isArray(parsed)) {
            invalidFields.push(key);
            return;
        }
        columns.push(column);
        values.push(JSON.stringify(parsed));
    });

    if (invalidFields.length) {
        return res.status(400).json({ error: 'invalid_policy_fields', fields: invalidFields });
    }
    if (columns.length === 0) {
        return res.status(400).json({ error: 'no_policy_fields' });
    }

    try {
        await dbRun(
            `INSERT OR IGNORE INTO company_policies (company_id, created_at, updated_at)
       VALUES (?, ?, ?)`,
            [targetCompanyId, now, now]
        );
        const setClause = columns.map((col) => `${col} = ?`).join(', ');
        await dbRun(
            `UPDATE company_policies SET ${setClause}, updated_at = ? WHERE company_id = ?`,
            [...values, now, targetCompanyId]
        );

        // Invalidate cache
        policyCache.delete(targetCompanyId);
        await cacheDel(`policy:${targetCompanyId}`);

        await logAuditEvent({
            companyId: targetCompanyId,
            actorId: req.user.sub,
            actorName: req.user.name,
            actorEmail: req.user.email,
            actorRole: req.user.role,
            action: 'company_policy_update',
            targetType: 'company_policy',
            targetId: targetCompanyId,
            metadata: payload,
            ip: req.ip,
            userAgent: req.headers['user-agent']
        });

        const policy = await getCompanyPolicy(targetCompanyId);
        res.json({ companyId: targetCompanyId, policy });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
