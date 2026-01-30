export const clampConfidence = (val, max) => {
    const v = Number(val);
    const m = Number(max);
    if (!Number.isFinite(v)) return 0;
    return Math.min(Math.max(v, 0), Number.isFinite(m) ? m : 1);
};

export const getConnectionConfidence = (conn) => {
    if (!conn) return 0;
    // Heuristic based on fields presence
    if (conn.pid && conn.processName && conn.remoteIp) return 1.0;
    if (conn.remoteIp && conn.port) return 0.8;
    return 0.5;
};

export const getDomainConfidence = (conn) => {
    if (!conn) return 0;
    if (conn.domainSource === 'agent_dns') return 1.0;
    if (conn.domainSource === 'reverse_dns') return 0.8;
    if (conn.domain) return 0.6;
    return 0.0;
};
