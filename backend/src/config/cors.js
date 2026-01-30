import dotenv from 'dotenv';

dotenv.config();

const CORS_ORIGINS = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
const CORS_ALLOW_ALL = CORS_ORIGINS.length === 0 || CORS_ORIGINS.includes('*');
const CORS_METHODS = process.env.CORS_METHODS || 'GET,POST,PUT,DELETE,OPTIONS';
const CORS_HEADERS = process.env.CORS_HEADERS || 'Authorization,Content-Type,X-API-Key';
const CORS_CREDENTIALS = `${process.env.CORS_CREDENTIALS || 'false'}`.toLowerCase() === 'true';

export const corsOptions = {
    origin: (origin, callback) => {
        if (!origin || CORS_ALLOW_ALL) return callback(null, true);
        if (CORS_ORIGINS.includes(origin)) return callback(null, true);
        return callback(new Error('cors_not_allowed'));
    },
    methods: CORS_METHODS,
    allowedHeaders: CORS_HEADERS,
    credentials: CORS_CREDENTIALS
};
