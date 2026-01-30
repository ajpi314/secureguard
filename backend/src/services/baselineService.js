import { dbAll, dbRun, dbGet } from '../config/db.js';
import { parseJson } from '../utils/parsers.js';
import { normalizeDestination, isIpAddress, CLOUD_DOMAINS } from '../utils/network.js';
import { clampConfidence, getConnectionConfidence, getDomainConfidence } from '../utils/confidence.js';
import {
    BASELINE_MIN_SAMPLES,
    BASELINE_HOUR_MIN_SAMPLES,
    BASELINE_LOOKBACK_DAYS,
    BASELINE_REFRESH_MINUTES,
    BASELINE_MAX_ROWS,
    TIMEZONE_OFFSET_MINUTES,
    MIN_CONNECTION_CONFIDENCE,
    MIN_DOMAIN_CONFIDENCE
} from '../config/constants.js';

// Simple in-memory cache for baselines
const companyBaselineCache = new Map();

const estimateSamplesPer10m = (rows) => {
    if (!rows || rows.length < 2) return 60;
    const timestamps = rows.map((row) => Number(row.ts || 0)).filter((value) => Number.isFinite(value));
    if (timestamps.length < 2) return 60;
    const maxTs = Math.max(...timestamps);
    const minTs = Math.min(...timestamps);
    const spacing = Math.max(1000, (maxTs - minTs) / (timestamps.length - 1));
    const samplesPer10m = Math.round((10 * 60 * 1000) / spacing);
    return Math.min(Math.max(samplesPer10m, 6), 600);
};

export const resolveTimeBuckets = (ts, offsetMinutes) => {
    const ms = Number(ts);
    if (!Number.isFinite(ms)) return null;
    const offsetMs = Number.isFinite(offsetMinutes) ? offsetMinutes * 60 * 1000 : 0;
    const date = new Date(ms + offsetMs);
    return { hour: date.getUTCHours(), weekday: date.getUTCDay() };
};

const computeBaselineFromRows = (rows, policy) => {
    const samplesPer10m = estimateSamplesPer10m(rows);
    const timezoneOffsetMinutes = Number(policy.timezoneOffsetMinutes ?? TIMEZONE_OFFSET_MINUTES);
    const minConnConfidence = clampConfidence(
        policy.minConnectionConfidence ?? MIN_CONNECTION_CONFIDENCE,
        MIN_CONNECTION_CONFIDENCE
    );
    const minDomainConfidence = clampConfidence(
        policy.minDomainConfidence ?? MIN_DOMAIN_CONFIDENCE,
        MIN_DOMAIN_CONFIDENCE
    );
    const initBuckets = (count) => ({
        sampleCount: Array(count).fill(0),
        upload: Array(count).fill(0),
        destinations: Array(count).fill(0),
        rawIp: Array(count).fill(0),
        cloud: Array(count).fill(0)
    });
    const hourly = initBuckets(24);
    const weekday = initBuckets(7);
    let sumUpload = 0;
    let sumDestinations = 0;
    let sumRawIp = 0;
    let sumCloud = 0;

    for (const row of rows) {
        const uploadDelta = Number(row.bytes_sent_delta || 0);
        if (Number.isFinite(uploadDelta)) {
            sumUpload += uploadDelta;
        }
        const conns = parseJson(row.conns_json, []);
        const destSet = new Set();
        let rawIpBytes = 0;
        let cloudBytes = 0;
        if (Array.isArray(conns)) {
            for (const conn of conns) {
                const connConfidence = getConnectionConfidence(conn);
                if (connConfidence < minConnConfidence) continue;
                const domainConfidence = getDomainConfidence(conn);
                const destination = normalizeDestination(
                    domainConfidence >= minDomainConfidence ? conn.domain || conn.Domain : conn.remoteIp || conn.ip || ''
                );
                if (!destination) continue;
                destSet.add(destination);
                const isEstimated = Boolean(conn.isEstimated || conn.estimated);
                const bytesSent = isEstimated ? 0 : Number(conn.bytesSent || conn.bytesSentTotal || 0);
                if (isIpAddress(destination) && !isEstimated) {
                    rawIpBytes += Number.isFinite(bytesSent) ? bytesSent : 0;
                }
                const match = CLOUD_DOMAINS.find((entry) => destination.includes(entry.match));
                if (match && !isEstimated) {
                    cloudBytes += Number.isFinite(bytesSent) ? bytesSent : 0;
                }
            }
        }
        sumDestinations += destSet.size;
        sumRawIp += rawIpBytes;
        sumCloud += cloudBytes;

        const buckets = resolveTimeBuckets(row.ts, timezoneOffsetMinutes);
        if (buckets) {
            const hourIdx = buckets.hour;
            const weekdayIdx = buckets.weekday;
            hourly.sampleCount[hourIdx] += 1;
            hourly.upload[hourIdx] += Number.isFinite(uploadDelta) ? uploadDelta : 0;
            hourly.destinations[hourIdx] += destSet.size;
            hourly.rawIp[hourIdx] += rawIpBytes;
            hourly.cloud[hourIdx] += cloudBytes;
            weekday.sampleCount[weekdayIdx] += 1;
            weekday.upload[weekdayIdx] += Number.isFinite(uploadDelta) ? uploadDelta : 0;
            weekday.destinations[weekdayIdx] += destSet.size;
            weekday.rawIp[weekdayIdx] += rawIpBytes;
            weekday.cloud[weekdayIdx] += cloudBytes;
        }
    }

    const sampleCount = rows.length;
    // This logic is a bit simplified compared to the monolithic one but captures the essence
    const avgUpload10m = Math.round((sumUpload / sampleCount) * samplesPer10m);
    const avgDestinations10m = (sumDestinations / sampleCount) * samplesPer10m;
    const avgRawIp10m = Math.round((sumRawIp / sampleCount) * samplesPer10m);
    const avgCloud10m = Math.round((sumCloud / sampleCount) * samplesPer10m);

    const finalize = (bucket) => {
        const avg = (arr) =>
            arr.map((value, idx) =>
                bucket.sampleCount[idx] ? Math.round((value / bucket.sampleCount[idx]) * samplesPer10m) : 0
            );
        return {
            sampleCount: bucket.sampleCount,
            avgUpload10m: avg(bucket.upload),
            avgDestinations10m: avg(bucket.destinations),
            avgRawIp10m: avg(bucket.rawIp),
            avgCloud10m: avg(bucket.cloud)
        };
    };

    return {
        sampleCount,
        avgUpload10m,
        avgDestinations10m,
        avgRawIp10m,
        avgCloud10m,
        hourly: finalize(hourly),
        weekday: finalize(weekday)
    };
};

export const getBaselineBucketMetric = (profile, metricKey, bucketIndex, minSamples) => {
    if (!profile || bucketIndex === null || bucketIndex === undefined) return null;
    if (!Array.isArray(profile.sampleCount) || profile.sampleCount[bucketIndex] < minSamples) return null;
    const metric = profile[metricKey];
    if (!Array.isArray(metric)) return null;
    const value = Number(metric[bucketIndex] || 0);
    return Number.isFinite(value) ? value : null;
};

export const getDeviceBaseline = async (deviceId, companyId, policy) => {
    if (!deviceId) return null;
    const now = Date.now();
    const refreshMinutes = Math.max(10, Number(policy.baselineRefreshMinutes || BASELINE_REFRESH_MINUTES));
    const existing = await dbGet(`SELECT * FROM device_baselines WHERE device_id = ?`, [deviceId]);
    if (existing && existing.updated_at && now - Number(existing.updated_at) < refreshMinutes * 60 * 1000) {
        return {
            sampleCount: Number(existing.sample_count || 0),
            avgUpload10m: Number(existing.avg_upload_10m || 0),
            avgDestinations10m: Number(existing.avg_destinations_10m || 0),
            avgRawIp10m: Number(existing.avg_raw_ip_10m || 0),
            avgCloud10m: Number(existing.avg_cloud_10m || 0),
            hourly: parseJson(existing.hourly_json, null),
            weekday: parseJson(existing.weekday_json, null),
            updatedAt: Number(existing.updated_at || 0)
        };
    }

    const lookbackDays = Math.max(1, Number(policy.baselineLookbackDays || BASELINE_LOOKBACK_DAYS));
    const since = now - lookbackDays * 24 * 60 * 60 * 1000;
    const rows = await dbAll(
        `SELECT ts, bytes_sent_delta, conns_json FROM telemetry WHERE device_id = ? AND ts >= ? ORDER BY ts DESC LIMIT ?`,
        [deviceId, since, Math.max(200, BASELINE_MAX_ROWS)]
    );
    if (!rows || rows.length < Math.max(10, Number(policy.baselineMinSamples || BASELINE_MIN_SAMPLES))) {
        return null;
    }

    const computed = computeBaselineFromRows(rows, policy);
    const sampleCount = computed.sampleCount;

    await dbRun(
        `INSERT OR IGNORE INTO device_baselines (device_id, company_id, lookback_days, sample_count, avg_upload_10m, avg_destinations_10m, avg_raw_ip_10m, avg_cloud_10m, hourly_json, weekday_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            deviceId,
            companyId,
            lookbackDays,
            sampleCount,
            computed.avgUpload10m,
            computed.avgDestinations10m,
            computed.avgRawIp10m,
            computed.avgCloud10m,
            JSON.stringify(computed.hourly || {}),
            JSON.stringify(computed.weekday || {}),
            now
        ]
    );
    await dbRun(
        `UPDATE device_baselines
     SET company_id = ?, lookback_days = ?, sample_count = ?, avg_upload_10m = ?, avg_destinations_10m = ?, avg_raw_ip_10m = ?, avg_cloud_10m = ?, hourly_json = ?, weekday_json = ?, updated_at = ?
     WHERE device_id = ?`,
        [
            companyId,
            lookbackDays,
            sampleCount,
            computed.avgUpload10m,
            computed.avgDestinations10m,
            computed.avgRawIp10m,
            computed.avgCloud10m,
            JSON.stringify(computed.hourly || {}),
            JSON.stringify(computed.weekday || {}),
            now,
            deviceId
        ]
    );

    return {
        sampleCount,
        avgUpload10m: computed.avgUpload10m,
        avgDestinations10m: computed.avgDestinations10m,
        avgRawIp10m: computed.avgRawIp10m,
        avgCloud10m: computed.avgCloud10m,
        hourly: computed.hourly || null,
        weekday: computed.weekday || null,
        updatedAt: now
    };
};

export const getCompanyBaseline = async (companyId, policy) => {
    if (!companyId) return null;
    const now = Date.now();
    const refreshMinutes = Math.max(10, Number(policy.baselineRefreshMinutes || BASELINE_REFRESH_MINUTES));
    const cached = companyBaselineCache.get(companyId);
    if (cached && cached.expiresAt > now) return cached.baseline;

    const existing = await dbGet(`SELECT * FROM company_baselines WHERE company_id = ?`, [companyId]);
    if (existing && existing.updated_at && now - Number(existing.updated_at) < refreshMinutes * 60 * 1000) {
        const baseline = {
            sampleCount: Number(existing.sample_count || 0),
            avgUpload10m: Number(existing.avg_upload_10m || 0),
            avgDestinations10m: Number(existing.avg_destinations_10m || 0),
            avgRawIp10m: Number(existing.avg_raw_ip_10m || 0),
            avgCloud10m: Number(existing.avg_cloud_10m || 0),
            hourly: parseJson(existing.hourly_json, null),
            weekday: parseJson(existing.weekday_json, null),
            updatedAt: Number(existing.updated_at || 0)
        };
        companyBaselineCache.set(companyId, {
            baseline,
            expiresAt: now + refreshMinutes * 60 * 1000
        });
        return baseline;
    }

    const lookbackDays = Math.max(1, Number(policy.baselineLookbackDays || BASELINE_LOOKBACK_DAYS));
    const since = now - lookbackDays * 24 * 60 * 60 * 1000;
    const rows = await dbAll(
        `SELECT t.ts, t.bytes_sent_delta, t.conns_json
     FROM telemetry t
     JOIN devices d ON d.id = t.device_id
     WHERE d.company_id = ? AND t.ts >= ?
     ORDER BY t.ts DESC
     LIMIT ?`,
        [companyId, since, Math.max(200, BASELINE_MAX_ROWS)]
    );
    if (!rows || rows.length < Math.max(10, Number(policy.baselineMinSamples || BASELINE_MIN_SAMPLES))) {
        return null;
    }

    const computed = computeBaselineFromRows(rows, policy);
    const sampleCount = computed.sampleCount;

    await dbRun(
        `INSERT OR IGNORE INTO company_baselines (company_id, lookback_days, sample_count, avg_upload_10m, avg_destinations_10m, avg_raw_ip_10m, avg_cloud_10m, hourly_json, weekday_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            companyId,
            lookbackDays,
            sampleCount,
            computed.avgUpload10m,
            computed.avgDestinations10m,
            computed.avgRawIp10m,
            computed.avgCloud10m,
            JSON.stringify(computed.hourly || {}),
            JSON.stringify(computed.weekday || {}),
            now
        ]
    );
    await dbRun(
        `UPDATE company_baselines
     SET lookback_days = ?, sample_count = ?, avg_upload_10m = ?, avg_destinations_10m = ?, avg_raw_ip_10m = ?, avg_cloud_10m = ?, hourly_json = ?, weekday_json = ?, updated_at = ?
     WHERE company_id = ?`,
        [
            lookbackDays,
            sampleCount,
            computed.avgUpload10m,
            computed.avgDestinations10m,
            computed.avgRawIp10m,
            computed.avgCloud10m,
            JSON.stringify(computed.hourly || {}),
            JSON.stringify(computed.weekday || {}),
            now,
            companyId
        ]
    );

    const baseline = {
        sampleCount,
        avgUpload10m: computed.avgUpload10m,
        avgDestinations10m: computed.avgDestinations10m,
        avgRawIp10m: computed.avgRawIp10m,
        avgCloud10m: computed.avgCloud10m,
        hourly: computed.hourly || null,
        weekday: computed.weekday || null,
        updatedAt: now
    };
    companyBaselineCache.set(companyId, {
        baseline,
        expiresAt: now + refreshMinutes * 60 * 1000
    });
    return baseline;
};
