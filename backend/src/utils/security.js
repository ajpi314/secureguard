import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const PASSWORD_SALT = process.env.PASSWORD_SALT || 'secureguard-salt';
const PASSWORD_HASH_ITERATIONS = Number(process.env.PASSWORD_HASH_ITERATIONS || 120000);
const PASSWORD_HASH_KEYLEN = Number(process.env.PASSWORD_HASH_KEYLEN || 32);
const PASSWORD_HASH_DIGEST = process.env.PASSWORD_HASH_DIGEST || 'sha256';

export const safeEqualHex = (left, right) => {
    if (!left || !right) return false;
    const leftBuf = Buffer.from(left, 'hex');
    const rightBuf = Buffer.from(right, 'hex');
    if (leftBuf.length !== rightBuf.length) return false;
    return crypto.timingSafeEqual(leftBuf, rightBuf);
};

export const safeEqualText = (left, right) => {
    if (!left || !right) return false;
    const leftBuf = Buffer.from(left, 'utf8');
    const rightBuf = Buffer.from(right, 'utf8');
    if (leftBuf.length !== rightBuf.length) return false;
    return crypto.timingSafeEqual(leftBuf, rightBuf);
};

export const safeEqualKey = (left, right) => {
    if (isValidApiKey(left) && isValidApiKey(right)) {
        return safeEqualHex(left, right);
    }
    return safeEqualText(left, right);
};

export const hashPassword = (value) => {
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto
        .pbkdf2Sync(
            `${value}${PASSWORD_SALT}`,
            salt,
            Math.max(1, PASSWORD_HASH_ITERATIONS),
            Math.max(16, PASSWORD_HASH_KEYLEN),
            PASSWORD_HASH_DIGEST
        )
        .toString('hex');
    return `pbkdf2$${PASSWORD_HASH_ITERATIONS}$${salt}$${derived}`;
};

export const verifyPassword = (value, storedHash) => {
    if (!storedHash) return { valid: false, needsUpgrade: false };
    if (storedHash.startsWith('pbkdf2$')) {
        const parts = storedHash.split('$');
        if (parts.length !== 4) return { valid: false, needsUpgrade: false };
        const iterations = Number(parts[1]);
        const salt = parts[2];
        const expected = parts[3];
        if (!salt || !expected || !Number.isFinite(iterations)) {
            return { valid: false, needsUpgrade: false };
        }
        const derived = crypto
            .pbkdf2Sync(
                `${value}${PASSWORD_SALT}`,
                salt,
                Math.max(1, iterations),
                Math.max(16, PASSWORD_HASH_KEYLEN),
                PASSWORD_HASH_DIGEST
            )
            .toString('hex');
        const valid = safeEqualHex(derived, expected);
        const needsUpgrade = valid && iterations < PASSWORD_HASH_ITERATIONS;
        return { valid, needsUpgrade };
    }

    const legacy = crypto.createHash('sha256').update(`${value}${PASSWORD_SALT}`).digest('hex');
    const valid = safeEqualHex(legacy, storedHash);
    return { valid, needsUpgrade: valid };
};

// Circular dependency avoidance: validApiKey is simple enough to duplicate or import if needed.
// For simplicity I'm duplicating the regex check here or defining it here.
export const isValidApiKey = (value) => {
    const trimmed = `${value || ''}`.trim();
    if (!trimmed) return false;
    if (trimmed.length < 32 || trimmed.length > 128) return false;
    return /^[a-f0-9]+$/i.test(trimmed);
};

export const generateApiKey = () => crypto.randomBytes(32).toString('hex');
