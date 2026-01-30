export const normalizeEmail = (value) => `${value || ''}`.trim().toLowerCase();

export const ensureText = (value, max) => {
    const trimmed = `${value || ''}`.trim();
    if (!trimmed) return '';
    if (trimmed.length > max) return null;
    return trimmed;
};

export const isValidEmail = (value) => {
    const MAX_EMAIL_LENGTH = 254; // default
    const trimmed = `${value || ''}`.trim();
    if (!trimmed || trimmed.length > MAX_EMAIL_LENGTH) return false;
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
};

export const parseEmailList = (value) => {
    const raw = `${value || ''}`.trim();
    if (!raw) return { emails: [], invalid: [] };
    const parts = raw.split(/[,;\s]+/).filter(Boolean);
    const normalized = parts.map((item) => normalizeEmail(item)).filter(Boolean);
    const invalid = normalized.filter((item) => !isValidEmail(item));
    return { emails: [...new Set(normalized)], invalid };
};

export const MAX_DEVICE_ID_LENGTH = 128;
export const MAX_HOSTNAME_LENGTH = 128;
export const MAX_USERNAME_LENGTH = 128;

export const validateTelemetryPayload = (payload) => {
    const errors = [];
    if (!payload || typeof payload !== 'object') {
        return ['payload'];
    }
    const deviceId = `${payload.deviceId || ''}`.trim();
    if (!deviceId) errors.push('deviceId');
    if (deviceId && deviceId.length > MAX_DEVICE_ID_LENGTH) errors.push('deviceId');
    const hostname = payload.hostname ? `${payload.hostname}` : '';
    if (hostname && hostname.length > MAX_HOSTNAME_LENGTH) errors.push('hostname');
    const username = payload.username ? `${payload.username}` : '';
    if (username && username.length > MAX_USERNAME_LENGTH) errors.push('username');

    const bytesSentTotal = Number(payload.bytesSentTotal);
    if (!Number.isFinite(bytesSentTotal) || bytesSentTotal < 0) errors.push('bytesSentTotal');
    const bytesRecvTotal = Number(payload.bytesRecvTotal);
    if (!Number.isFinite(bytesRecvTotal) || bytesRecvTotal < 0) errors.push('bytesRecvTotal');

    if (payload.topProcesses !== undefined && !Array.isArray(payload.topProcesses)) {
        errors.push('topProcesses');
    }
    if (payload.connections !== undefined && !Array.isArray(payload.connections)) {
        errors.push('connections');
    }
    if (Array.isArray(payload.connections)) {
        for (const conn of payload.connections) {
            if (!conn || typeof conn !== 'object') {
                errors.push('connections');
                break;
            }
            const hasDestination = conn.remoteIp || conn.ip || conn.domain || conn.Domain;
            if (!hasDestination) {
                errors.push('connections.destination');
                break;
            }
            if (conn.port !== undefined && !Number.isFinite(Number(conn.port))) {
                errors.push('connections.port');
                break;
            }
        }
    }
    if (Array.isArray(payload.topProcesses)) {
        for (const proc of payload.topProcesses) {
            if (!proc || typeof proc !== 'object') {
                errors.push('topProcesses');
                break;
            }
            const hasId = proc.pid !== undefined || proc.Pid !== undefined;
            const hasName = proc.name || proc.Name;
            if (!hasId && !hasName) {
                errors.push('topProcesses.entry');
                break;
            }
        }
    }
    if (payload.connectionStats && typeof payload.connectionStats === 'object') {
        const stats = payload.connectionStats;
        const estats = stats.estatsCoverage;
        const dns = stats.dnsCoverage;
        if (estats !== undefined && (!Number.isFinite(Number(estats)) || estats < 0 || estats > 1)) {
            errors.push('connectionStats.estatsCoverage');
        }
        if (dns !== undefined && (!Number.isFinite(Number(dns)) || dns < 0 || dns > 1)) {
            errors.push('connectionStats.dnsCoverage');
        }
    }
    return errors;
};
