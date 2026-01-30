import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { dbGet } from '../config/db.js';
import { safeEqualKey, isValidApiKey } from '../utils/security.js';

dotenv.config();

const API_KEY = process.env.API_KEY || (process.env.NODE_ENV !== 'production' ? 'changeme-api-key' : undefined);
const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV !== 'production' ? 'secureguard-dev-secret' : undefined);
const JWT_ISSUER = process.env.JWT_ISSUER || 'secureguard';
const JWT_AUDIENCE = process.env.JWT_AUDIENCE || 'secureguard-dashboard';

const MTLS_ENFORCE = `${process.env.MTLS_ENFORCE || 'false'}`.toLowerCase() === 'true';
const MTLS_HEADER = `${process.env.MTLS_HEADER || 'x-ssl-client-verify'}`.toLowerCase();
const MTLS_HEADER_VALUE = process.env.MTLS_HEADER_VALUE || 'SUCCESS';
const TRUST_PROXY = `${process.env.TRUST_PROXY || 'false'}`.toLowerCase() === 'true';
const TRUST_PROXY_IPS = (process.env.TRUST_PROXY_IPS || '127.0.0.1,::1')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

const normalizeIp = (value) => {
    if (!value) return '';
    return `${value}`.replace('::ffff:', '');
};

const isTrustedProxyIp = (req) => {
    if (!TRUST_PROXY) return false;
    if (TRUST_PROXY_IPS.includes('*')) return true;
    const remote = normalizeIp(req.socket?.remoteAddress || '');
    return TRUST_PROXY_IPS.includes(remote);
};

const requireMtls = (req, res, next) => {
    if (!MTLS_ENFORCE) return next();
    if (!TRUST_PROXY) {
        return res.status(500).json({ error: 'mtls_proxy_required' });
    }
    if (!isTrustedProxyIp(req)) {
        return res.status(403).json({ error: 'mtls_untrusted_proxy' });
    }
    const headerValue = req.headers[MTLS_HEADER];
    if (!headerValue || `${headerValue}`.toUpperCase() !== `${MTLS_HEADER_VALUE}`.toUpperCase()) {
        return res.status(401).json({ error: 'mtls_required' });
    }
    return next();
};

const resolveCompanyIdFromAgent = async (req) => {
    const body = req.body || {};
    if (body.companyId) return `${body.companyId}`;
    if (body.deviceId) {
        const device = await dbGet(`SELECT company_id FROM devices WHERE id = ?`, [body.deviceId]);
        if (device?.company_id) return device.company_id;
    }
    return null;
};

export const requireAgentAuth = async (req, res, next) => {
    const headerKey = `${req.headers['x-api-key'] || ''}`.trim();
    if (!headerKey) {
        return res.status(401).json({ error: 'invalid_api_key' });
    }
    try {
        const companyId = await resolveCompanyIdFromAgent(req);
        if (!companyId) {
            return res.status(401).json({ error: 'missing_company' });
        }
        const company = await dbGet(`SELECT api_key FROM companies WHERE id = ?`, [companyId]);
        if (!company) {
            return res.status(401).json({ error: 'invalid_company' });
        }
        const expectedKey = company.api_key || API_KEY;
        if (expectedKey && isValidApiKey(expectedKey) && !isValidApiKey(headerKey)) {
            return res.status(401).json({ error: 'invalid_api_key' });
        }
        if (!safeEqualKey(headerKey, expectedKey)) {
            return res.status(401).json({ error: 'invalid_api_key' });
        }
        return requireMtls(req, res, next);
    } catch (err) {
        return res.status(500).json({ error: 'agent_auth_failed' });
    }
};

export const authMiddleware = (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'missing_token' });
    }
    const token = authHeader.slice(7);
    try {
        const payload = jwt.verify(token, JWT_SECRET, {
            issuer: JWT_ISSUER,
            audience: JWT_AUDIENCE
        });
        req.user = payload;
        return next();
    } catch (err) {
        return res.status(401).json({ error: 'invalid_token' });
    }
};

export const requireRole = (roles) => (req, res, next) => {
    const role = req.user?.role;
    if (!role) {
        return res.status(403).json({ error: 'forbidden' });
    }
    if (role === 'SUPERADMIN') {
        return next();
    }
    if (!roles.includes(role)) {
        return res.status(403).json({ error: 'forbidden' });
    }
    return next();
};

import { normalizeEmail } from '../utils/validation.js';

export const resolveCompanyScope = (req, requestedCompanyId) => {
    if (!req.user) return requestedCompanyId || null;
    if (req.user.role === 'SUPERADMIN') return requestedCompanyId || null;
    if (req.user.role === 'ADMIN') return req.user.companyId || null;
    return req.user.companyId || null;
};

const resolveUserHandle = (req) => {
    if (!req.user || req.user.role !== 'USER') return null;
    const email = normalizeEmail(req.user.email || '');
    if (!email.includes('@')) return null;
    const handle = email.split('@')[0];
    return handle || null;
};

export const resolveUserScope = (req) => {
    if (!req.user || req.user.role !== 'USER') return null;
    return {
        userId: req.user.sub || null,
        handle: resolveUserHandle(req)
    };
};
