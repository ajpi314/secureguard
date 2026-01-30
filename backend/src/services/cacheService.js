import { createClient } from 'redis';
import { logger } from '../utils/logger.js';

const redisUrl = process.env.REDIS_URL || `redis://${process.env.REDIS_HOST || 'localhost'}:${process.env.REDIS_PORT || 6379}`;
export let redisClient = null;
let isConnected = false;

// Initialize Redis Client with fail-safe logic
const initRedis = async () => {
    if (redisClient) return;

    // If explicitly disabled via ENV, don't try
    if (process.env.DISABLE_CACHE === 'true') return;

    redisClient = createClient({ url: redisUrl });

    redisClient.on('error', (err) => {
        // Prevent crashing on connection error
        if (!isConnected) {
            // Only log significant errors if we expected to be connected
            // For local dev without redis, this might spam if we retry aggressively, 
            // but createClient usually handles reconnection.
            // We can just log warn.
            logger.warn('Redis Cache Error (Cache disabled): ' + err.message);
        } else {
            logger.error('Redis Error:', err);
        }
    });

    redisClient.on('connect', () => {
        logger.info('Connected to Redis Cache');
        isConnected = true;
    });

    try {
        await redisClient.connect();
    } catch (err) {
        logger.warn('Could not connect to Redis. Caching disabled.');
    }
};

// Fire and forget initialization
initRedis();

export const cacheGet = async (key) => {
    if (!isConnected || !redisClient) return null;
    try {
        const data = await redisClient.get(key);
        return data ? JSON.parse(data) : null;
    } catch (err) {
        return null;
    }
};

export const cacheSet = async (key, value, ttlSeconds = 300) => {
    if (!isConnected || !redisClient) return;
    try {
        await redisClient.set(key, JSON.stringify(value), { EX: ttlSeconds });
    } catch (err) {
        logger.warn('Cache Set Failed', err.message);
    }
};

export const cacheDel = async (keyPattern) => {
    if (!isConnected || !redisClient) return;
    // Simple delete for exact key
    try {
        await redisClient.del(keyPattern);
    } catch (err) {
        // ignore
    }
};
