import express from 'express';
import { dbGet } from '../config/db.js';
import { redisClient } from '../services/cacheService.js';

const router = express.Router();

router.get('/health', async (req, res) => {
    const health = {
        status: 'ok',
        timestamp: new Date().toISOString(),
        services: {
            database: 'unknown',
            redis: 'unknown'
        }
    };

    // Check DB
    try {
        await dbGet('SELECT 1');
        health.services.database = 'connected';
    } catch (err) {
        health.services.database = 'disconnected';
        health.status = 'degraded';
    }

    // Check Redis
    try {
        if (redisClient && redisClient.isOpen) {
            await redisClient.ping();
            health.services.redis = 'connected';
        } else {
            health.services.redis = 'disabled_or_disconnected';
        }
    } catch (err) {
        health.services.redis = 'error';
        // Redis is optional, so we might not downgrade status to error, depends on criticality
        // For now, let's keep status ok if DB is ok, but note Redis issue
    }

    const statusCode = health.status === 'ok' ? 200 : 503;
    res.status(statusCode).json(health);
});

export default router;
