import { Alert } from '../types';

export const parseTimestamp = (value: any): number | null => {
    if (value === null || value === undefined) return null;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (value instanceof Date && !Number.isNaN(value.getTime())) return value.getTime();
    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed) return null;
        const asNumber = Number(trimmed);
        if (Number.isFinite(asNumber)) return asNumber;
        const parsed = Date.parse(trimmed);
        return Number.isNaN(parsed) ? null : parsed;
    }
    return null;
};

export const formatTime = (value: any, options?: Intl.DateTimeFormatOptions) => {
    const ts = parseTimestamp(value);
    if (!ts) return '-';
    return new Date(ts).toLocaleTimeString([], options);
};

export const formatDateTime = (value: any) => {
    const ts = parseTimestamp(value);
    if (!ts) return 'N/A';
    return new Date(ts).toLocaleString();
};

export const formatIso = (value: any) => {
    const ts = parseTimestamp(value);
    if (!ts) return new Date().toISOString();
    return new Date(ts).toISOString();
};

export const clampConfidence = (value: any, fallback: number) => {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return fallback;
    return Math.min(1, Math.max(0, numeric));
};

export const SLA_MINUTES_BY_SEVERITY: Record<string, number> = {
    critical: 60,
    high: 240,
    medium: 480,
    low: 1440
};

export const getSlaMinutes = (severity?: string) => SLA_MINUTES_BY_SEVERITY[severity || ''] || 240;

export const getSlaInfo = (alert: Alert, t: any) => {
    const slaMinutes = alert.slaMinutes ?? getSlaMinutes(alert.severity);
    const createdAt = alert.createdAt ? new Date(alert.createdAt) : null;
    if (!createdAt || Number.isNaN(createdAt.getTime())) {
        return { slaMinutes, label: '-', isOverdue: false, remainingMinutes: null, dueAt: null };
    }
    const dueAt = new Date(createdAt.getTime() + slaMinutes * 60000);
    const remainingMinutes = Math.round((dueAt.getTime() - Date.now()) / 60000);

    if (alert.status === 'resolved') {
        return { slaMinutes, label: t('statusResolved'), isOverdue: false, remainingMinutes, dueAt };
    }

    const absMinutes = Math.abs(remainingMinutes);
    const hours = Math.floor(absMinutes / 60);
    const minutes = absMinutes % 60;
    const timeLabel = `${hours}h ${minutes}m`;
    const isOverdue = remainingMinutes < 0;
    const label = isOverdue ? `${t('slaOverdue')} ${timeLabel}` : `${t('slaDueIn')} ${timeLabel}`;
    return { slaMinutes, label, isOverdue, remainingMinutes, dueAt };
};

export const getSlaProgress = (alert: Alert) => {
    const slaMinutes = alert.slaMinutes ?? getSlaMinutes(alert.severity);
    const createdAt = alert.createdAt ? new Date(alert.createdAt) : null;
    if (!createdAt || Number.isNaN(createdAt.getTime())) return null;
    const totalMs = slaMinutes * 60000;
    if (totalMs <= 0) return null;
    const elapsedMs = Date.now() - createdAt.getTime();
    return Math.min(100, Math.max(0, (elapsedMs / totalMs) * 100));
};

export function formatBytes(bytes: number, decimals: number = 1): string {
    if (bytes === 0) return '0 B';
    const k = 1000;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB', 'ZB', 'YB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

export function formatDate(value: any) {
    return formatDateTime(value);
}
