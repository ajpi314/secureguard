import jwt from 'jsonwebtoken';
import { dbGet, dbRun, dbAll } from '../config/db.js';
import { hashPassword, verifyPassword } from '../utils/security.js';
import { normalizeEmail, isValidEmail } from '../utils/validation.js';
import { resolveRequestIp } from '../middleware/rateLimit.js';

const JWT_SECRET = process.env.JWT_SECRET || (process.env.NODE_ENV !== 'production' ? 'secureguard-dev-secret' : undefined);
const JWT_ISSUER = process.env.JWT_ISSUER || 'secureguard';
const JWT_AUDIENCE = process.env.JWT_AUDIENCE || 'secureguard-dashboard';
const SESSION_TTL_HOURS = Number(process.env.SESSION_TTL_HOURS || 8);

import { logAuditEvent } from '../services/auditService.js';

const toUserPayload = (row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    companyId: row.company_id
});

export const login = async (req, res, next) => {
    const { email, password } = req.body || {};
    if (!email || !password) return res.status(400).json({ error: 'missing_credentials' });
    try {
        const normalized = normalizeEmail(email);
        if (!isValidEmail(normalized)) return res.status(400).json({ error: 'invalid_email' });

        const user = await dbGet(`SELECT * FROM users WHERE lower(email) = ?`, [normalized]);
        if (!user) return res.status(401).json({ error: 'invalid_credentials' });
        const passwordCheck = verifyPassword(password, user.password_hash);
        if (!passwordCheck.valid) return res.status(401).json({ error: 'invalid_credentials' });
        if (passwordCheck.needsUpgrade) {
            await dbRun(`UPDATE users SET password_hash = ? WHERE id = ?`, [hashPassword(password), user.id]);
        }
        await dbRun(`UPDATE users SET last_login = ? WHERE id = ?`, [Date.now(), user.id]);
        const sessionHours = Math.max(1, Number(SESSION_TTL_HOURS || 8));
        const token = jwt.sign(
            {
                sub: user.id,
                companyId: user.company_id,
                role: user.role,
                email: user.email,
                name: user.name
            },
            JWT_SECRET,
            {
                expiresIn: `${sessionHours}h`,
                issuer: JWT_ISSUER,
                audience: JWT_AUDIENCE
            }
        );

        // Audit successful login
        await logAuditEvent({
            companyId: user.company_id,
            actorId: user.id,
            actorName: user.name,
            actorEmail: user.email,
            actorRole: user.role,
            action: 'login',
            targetType: 'session',
            targetId: user.id,
            metadata: { sessionHours },
            ip: resolveRequestIp(req),
            userAgent: req.headers['user-agent'] || 'unknown'
        });

        res.json({ token, user: toUserPayload(user) });
    } catch (err) {
        next(err);
    }
};

import { v4 as uuidv4 } from 'uuid';
import { deliverPasswordResetEmail } from '../services/alertService.js';

export const forgotPassword = async (req, res) => {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'missing_email' });

    try {
        const normalized = normalizeEmail(email);
        const user = await dbGet(`SELECT id FROM users WHERE lower(email) = ?`, [normalized]);

        // Always return success to prevent enumeration
        if (user) {
            const token = uuidv4();
            const expires = Date.now() + 3600000; // 1 hour
            await dbRun(`UPDATE users SET reset_token = ?, reset_token_expires = ? WHERE id = ?`, [token, expires, user.id]);
            await deliverPasswordResetEmail(normalized, token);
        } else {
            // Fake delay to match database processing time
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        res.json({ message: 'reset_email_sent' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

export const resetPassword = async (req, res) => {
    const { token, newPassword } = req.body;
    if (!token || !newPassword) return res.status(400).json({ error: 'missing_data' });

    try {
        const user = await dbGet(`SELECT id FROM users WHERE reset_token = ?`, [token]);
        if (!user) return res.status(400).json({ error: 'invalid_token' });

        const row = await dbGet(`SELECT reset_token_expires FROM users WHERE id = ?`, [user.id]);
        if (Date.now() > row.reset_token_expires) {
            return res.status(400).json({ error: 'token_expired' });
        }

        const hashed = hashPassword(newPassword);
        await dbRun(`UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expires = NULL WHERE id = ?`, [hashed, user.id]);

        res.json({ message: 'password_reset_success' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
