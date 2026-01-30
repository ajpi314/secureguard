import { dbGet, dbRun } from '../config/db.js';
import { parseBoolean, parseJsonObject, parseJsonArray, parseCsvList } from '../utils/parsers.js';

// Cache for policies
export const policyCache = new Map();

import { CLOUD_DOMAINS } from '../utils/network.js';

// Default Policy Values (should ideally be in constants or a config file)
const DEFAULT_SUSPICIOUS_PROCESSES = ['powershell.exe', 'cmd.exe', 'curl.exe', 'wget.exe', 'netcat.exe', 'ncat.exe'];
const DEFAULT_CLOUD_DOMAINS = CLOUD_DOMAINS.map(d => d.match);

const defaults = {
    alertScoreThreshold: 60,
    alertSeverityHighThreshold: 80,
    uploadSpikeMb: 100,
    afterHoursMb: 50,
    uploadRatioMb: 50,
    uploadRatioMultiplier: 5,
    destFanoutCount: 10,
    connFanoutCount: 50,
    newDestFanoutCount: 5,
    newDestMinMb: 1,
    newDestMb: 5,
    rawIpMb: 10,
    suspiciousProcMb: 5,
    cloudAppThresholdMb: 50,
    baselineUploadMultiplier: 5,
    baselineDestMultiplier: 3,
    baselineRawIpMultiplier: 3,
    baselineLookbackDays: 30,
    baselineMinSamples: 20,
    baselineRefreshMinutes: 60,
    baselineByHourEnabled: true,
    baselineByWeekdayEnabled: true,
    baselineHourMinSamples: 5,
    timezoneOffsetMinutes: 0,
    minConnectionConfidence: 0.5,
    minDomainConfidence: 0.5,
    minEstatsCoverage: 0.8,
    minDnsCoverage: 0.8,
    destinationConsistentMinCount: 5,
    destinationConsistentMinDays: 3,
    destinationTrustTtlDays: 30,
    trustedCategories: [],
    riskyCategories: ['gambling', 'adult', 'malware', 'streaming', 'messaging_gaming'],
    suspiciousProcesses: [...DEFAULT_SUSPICIOUS_PROCESSES, 'taskmgr.exe', 'net.exe', 'sc.exe', 'whoami.exe'],
    sensitiveFiles: ['system32', 'syswow64', 'cmd.exe', 'powershell.exe', 'regedit.exe', 'appdata', 'programdata', 'windows'],
    cloudDomains: DEFAULT_CLOUD_DOMAINS,
    roleBaselineMultipliers: {},
    qualityScoreScaleMin: 0.5,
    riskyCategoryMb: 1,
    uploadSmoothingAlpha: 0.3
};

const pick = (val, def) => (val !== null && val !== undefined ? Number(val) : def);
const pickBoolean = (val, def) => (val !== null && val !== undefined ? Boolean(val) : def);
const pickText = (val, def) => (val !== null && val !== undefined ? String(val) : def);

const mergePolicy = (row) => {
    if (!row) return { ...defaults };
    return {
        alertScoreThreshold: pick(row.alert_score_threshold, defaults.alertScoreThreshold),
        alertSeverityHighThreshold: pick(row.alert_severity_high_threshold, defaults.alertSeverityHighThreshold),
        uploadSpikeMb: pick(row.upload_spike_mb, defaults.uploadSpikeMb),
        afterHoursMb: pick(row.after_hours_mb, defaults.afterHoursMb),
        uploadRatioMb: pick(row.upload_ratio_mb, defaults.uploadRatioMb),
        uploadRatioMultiplier: pick(row.upload_ratio_multiplier, defaults.uploadRatioMultiplier),
        destFanoutCount: pick(row.dest_fanout_count, defaults.destFanoutCount),
        connFanoutCount: pick(row.conn_fanout_count, defaults.connFanoutCount),
        newDestFanoutCount: pick(row.new_dest_fanout_count, defaults.newDestFanoutCount),
        newDestMinMb: pick(row.new_dest_min_mb, defaults.newDestMinMb),
        newDestMb: pick(row.new_dest_mb, defaults.newDestMb),
        rawIpMb: pick(row.raw_ip_mb, defaults.rawIpMb),
        suspiciousProcMb: pick(row.suspicious_proc_mb, defaults.suspiciousProcMb),
        cloudAppThresholdMb: pick(row.cloud_app_threshold_mb, defaults.cloudAppThresholdMb),
        baselineUploadMultiplier: pick(row.baseline_upload_multiplier, defaults.baselineUploadMultiplier),
        baselineDestMultiplier: pick(row.baseline_dest_multiplier, defaults.baselineDestMultiplier),
        baselineRawIpMultiplier: pick(row.baseline_raw_ip_multiplier, defaults.baselineRawIpMultiplier),
        baselineLookbackDays: pick(row.baseline_lookback_days, defaults.baselineLookbackDays),
        baselineMinSamples: pick(row.baseline_min_samples, defaults.baselineMinSamples),
        baselineRefreshMinutes: pick(row.baseline_refresh_minutes, defaults.baselineRefreshMinutes),
        baselineByHourEnabled: pickBoolean(row.baseline_hour_enabled, defaults.baselineByHourEnabled),
        baselineByWeekdayEnabled: pickBoolean(row.baseline_weekday_enabled, defaults.baselineByWeekdayEnabled),
        baselineHourMinSamples: pick(row.baseline_hour_min_samples, defaults.baselineHourMinSamples),
        timezoneOffsetMinutes: pick(row.timezone_offset_minutes, defaults.timezoneOffsetMinutes),
        minConnectionConfidence: pick(row.min_connection_confidence, defaults.minConnectionConfidence),
        minDomainConfidence: pick(row.min_domain_confidence, defaults.minDomainConfidence),
        minEstatsCoverage: pick(row.min_estats_coverage, defaults.minEstatsCoverage),
        minDnsCoverage: pick(row.min_dns_coverage, defaults.minDnsCoverage),
        destinationConsistentMinCount: pick(row.destination_consistent_min_count, defaults.destinationConsistentMinCount),
        destinationConsistentMinDays: pick(row.destination_consistent_min_days, defaults.destinationConsistentMinDays),
        destinationTrustTtlDays: pick(row.destination_trust_ttl_days, defaults.destinationTrustTtlDays),
        trustedCategories: parseJsonArray(pickText(row.trusted_categories_json, defaults.trustedCategories), defaults.trustedCategories),
        riskyCategories: parseJsonArray(pickText(row.risky_categories_json, defaults.riskyCategories), defaults.riskyCategories),
        suspiciousProcesses: parseJsonArray(pickText(row.suspicious_processes_json, defaults.suspiciousProcesses), defaults.suspiciousProcesses),
        sensitiveFiles: parseJsonArray(pickText(row.sensitive_files_json, defaults.sensitiveFiles), defaults.sensitiveFiles),
        cloudDomains: parseJsonArray(pickText(row.cloud_domains_json, defaults.cloudDomains), defaults.cloudDomains),
        roleBaselineMultipliers: parseJsonObject(pickText(row.role_baseline_multipliers_json, defaults.roleBaselineMultipliers), defaults.roleBaselineMultipliers),
        qualityScoreScaleMin: pick(row.quality_score_scale_min, defaults.qualityScoreScaleMin),
        riskyCategoryMb: pick(row.risky_category_mb, defaults.riskyCategoryMb),
        uploadSmoothingAlpha: pick(row.upload_smoothing_alpha, defaults.uploadSmoothingAlpha)
    };
};


export const getCompanyPolicy = async (companyId) => {
    if (!companyId) return { ...defaults };
    const cached = policyCache.get(companyId);
    if (cached && cached.expiresAt > Date.now()) return cached.policy;

    const row = await dbGet(`SELECT * FROM company_policies WHERE company_id = ?`, [companyId]);
    const policy = mergePolicy(row);

    policyCache.set(companyId, {
        policy,
        expiresAt: Date.now() + 5 * 60 * 1000 // 5 minutes cache
    });
    return policy;
};
