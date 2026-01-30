import dotenv from 'dotenv';
dotenv.config();

const TRUST_PROXY = `${process.env.TRUST_PROXY || 'false'}`.toLowerCase() === 'true';
const TRUST_PROXY_IPS = (process.env.TRUST_PROXY_IPS || '127.0.0.1,::1')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

export const normalizeIp = (value) => {
    if (!value) return '';
    return `${value}`.replace('::ffff:', '');
};

export const isTrustedProxyIp = (req) => {
    if (!TRUST_PROXY) return false;
    if (TRUST_PROXY_IPS.includes('*')) return true;
    const remote = normalizeIp(req.socket?.remoteAddress || '');
    return TRUST_PROXY_IPS.includes(remote);
};

export const resolveRequestIp = (req) => {
    const remote = normalizeIp(req.socket?.remoteAddress || req.ip || '');
    const forwarded = `${req.headers['x-forwarded-for'] || ''}`.split(',')[0].trim();
    if (TRUST_PROXY && isTrustedProxyIp(req)) {
        return forwarded || remote || null;
    }
    return remote || null;
};

const createRateLimiter = ({ windowMs, max, keyPrefix }) => {
    const hits = new Map();
    return (req, res, next) => {
        const key = `${keyPrefix}:${resolveRequestIp(req) || 'unknown'}`;
        const now = Date.now();
        const entry = hits.get(key) || { count: 0, resetAt: now + windowMs };
        if (entry.resetAt <= now) {
            entry.count = 0;
            entry.resetAt = now + windowMs;
        }
        entry.count += 1;
        hits.set(key, entry);
        res.setHeader('X-RateLimit-Limit', `${max}`);
        res.setHeader('X-RateLimit-Remaining', `${Math.max(0, max - entry.count)}`);
        res.setHeader('X-RateLimit-Reset', `${Math.ceil(entry.resetAt / 1000)}`);
        if (entry.count > max) {
            const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
            res.setHeader('Retry-After', `${retryAfter}`);
            return res.status(429).json({ error: 'rate_limited', retryAfter });
        }
        return next();
    };
};

const RATE_LIMIT_WINDOW_SEC = Number(process.env.RATE_LIMIT_WINDOW_SEC || 60);
const RATE_LIMIT_MAX = Number(process.env.RATE_LIMIT_MAX || 300);
const RATE_LIMIT_LOGIN_WINDOW_SEC = Number(process.env.RATE_LIMIT_LOGIN_WINDOW_SEC || 60);
const RATE_LIMIT_LOGIN_MAX = Number(process.env.RATE_LIMIT_LOGIN_MAX || 15);
const RATE_LIMIT_AGENT_WINDOW_SEC = Number(process.env.RATE_LIMIT_AGENT_WINDOW_SEC || 60);
const RATE_LIMIT_AGENT_MAX = Number(process.env.RATE_LIMIT_AGENT_MAX || 10000);

export const generalLimiter = createRateLimiter({
    windowMs: Math.max(10, RATE_LIMIT_WINDOW_SEC) * 1000,
    max: Math.max(10, RATE_LIMIT_MAX),
    keyPrefix: 'general'
});
export const loginLimiter = createRateLimiter({
    windowMs: Math.max(10, RATE_LIMIT_LOGIN_WINDOW_SEC) * 1000,
    max: Math.max(5, RATE_LIMIT_LOGIN_MAX),
    keyPrefix: 'login'
});
export const agentLimiter = createRateLimiter({
    windowMs: Math.max(10, RATE_LIMIT_AGENT_WINDOW_SEC) * 1000,
    max: Math.max(100, RATE_LIMIT_AGENT_MAX),
    keyPrefix: 'agent'
});
