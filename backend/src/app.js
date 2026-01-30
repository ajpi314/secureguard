import express from 'express';
import { corsOptions } from './config/cors.js';
import cors from 'cors';
import path from 'path';
import helmet from 'helmet';
import compression from 'compression';
// import rateLimit from 'express-rate-limit';
import mongoSanitize from 'express-mongo-sanitize';
import xss from 'xss-clean';
import { v4 as uuidv4 } from 'uuid';

// Route Imports
import authRoutes from './routes/auth.routes.js';
import companyRoutes from './routes/company.routes.js';
import policyRoutes from './routes/policy.routes.js';
import telemetryRoutes from './routes/telemetry.routes.js';
import deviceRoutes from './routes/device.routes.js';
import alertRoutes from './routes/alert.routes.js';
import outboxRoutes from './routes/outbox.routes.js';
import destinationRoutes from './routes/destination.routes.js';
import userRoutes from './routes/user.routes.js';
import reportRoutes from './routes/report.routes.js';
import consentRoutes from './routes/consent.routes.js';
import auditRoutes from './routes/audit.routes.js';
import agentRoutes from './routes/agent.routes.js';
import backupRoutes from './routes/backup.routes.js';

const app = express();
app.set('trust proxy', 1); // Trust first proxy (Nginx)

const ENABLE_SWAGGER = process.env.ENABLE_SWAGGER === 'true' || process.env.NODE_ENV !== 'production';
const scriptSrc = ["'self'"];
const styleSrc = ["'self'"];
if (ENABLE_SWAGGER) {
    scriptSrc.push("'unsafe-inline'");
    styleSrc.push("'unsafe-inline'");
}

// Security & Speed Middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc,
            styleSrc,
            imgSrc: ["'self'", "data:", "blob:"],
            connectSrc: ["'self'"]
        }
    }
}));
app.use(compression());
app.disable('x-powered-by'); // fail-safe (helmet does this too)
app.use(cors(corsOptions));
app.use(express.json({ limit: '50mb' }));

// Data Sanitization against NoSQL Injection
app.use(mongoSanitize());

// Data Sanitization against XSS
app.use(xss());

// Rate Limiting (DISABLED TEMPORARILY FOR STABILITY)
/*
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 50000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later.' },
    skip: (req) => req.baseUrl === '/api/telemetry' || req.path.startsWith('/telemetry'),
    validate: { trustProxy: false },
    keyGenerator: (req) => req.ip || '127.0.0.1'
});
app.use('/api', limiter);

// Stricter Auth Rate Limit (Login/Reset: 10 reqs per hour)
const isDev = process.env.NODE_ENV !== 'production';

// Stricter Auth Rate Limit
const authLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: isDev ? 10000 : Number(process.env.RATE_LIMIT_LOGIN_MAX || 50),
    message: { error: 'Too many login attempts, please try again later.' },
    validate: { trustProxy: false },
    keyGenerator: (req) => req.ip || '127.0.0.1'
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
app.use('/api/auth/reset-password', authLimiter);

// Telemetry Rate Limit
const telemetryLimiter = rateLimit({
    windowMs: Number(process.env.RATE_LIMIT_TELEMETRY_WINDOW_MINUTES || 1) * 60 * 1000,
    max: Number(process.env.RATE_LIMIT_TELEMETRY_MAX || 5000),
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many telemetry requests, please try again later.' },
    validate: { trustProxy: false },
    keyGenerator: (req) => req.headers['x-api-key'] || req.body?.companyId || req.ip || 'unknown'
});
app.use('/api/telemetry', telemetryLimiter);
*/

import swaggerUi from 'swagger-ui-express';
import { specs } from './config/swagger.js';
if (ENABLE_SWAGGER) {
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(specs));
}

import { logger } from './utils/logger.js';

// Downloads
app.use('/downloads', express.static(path.resolve(process.env.DOWNLOADS_DIR || './data/downloads')));

// Structured Request Logger Middleware (Observability)
app.use((req, res, next) => {
    // Correlation ID (from header or new)
    const correlationId = req.headers['x-correlation-id'] || uuidv4();
    req.correlationId = correlationId;
    res.setHeader('x-correlation-id', correlationId);

    // Track duration
    const start = Date.now();

    // Log Response on Finish
    res.on('finish', () => {
        const durationMs = Date.now() - start;
        logger.info(`${req.method} ${req.originalUrl}`, {
            correlationId,
            ip: req.ip,
            status: res.statusCode,
            durationMs,
            userAgent: req.get('user-agent')
        });
    });

    next();
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/companies', companyRoutes);
app.use('/api/company-policies', policyRoutes);
app.use('/api/telemetry', telemetryRoutes);
app.use('/api/devices', deviceRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/outbox', outboxRoutes);
app.use('/api/destinations', destinationRoutes);
app.use('/api/users', userRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/consents', consentRoutes);
app.use('/api/audit', auditRoutes);
app.use('/api/agent', agentRoutes);
app.use('/api/admin/backup', backupRoutes);

// Health Check
// Health Check
import healthRoutes from './routes/health.routes.js';
app.use('/api', healthRoutes);

// [SYSTEM AUTOMATIONS]
import { startBackupService } from './services/backupService.js';
import { startCleanupService } from './services/cleanupService.js';

if (process.env.NODE_ENV === 'production' || process.env.ENABLE_AUTOMATIONS === 'true') {
    startBackupService();
    startCleanupService();
}

// [PRODUCTION] Serve Dashboard Static Files
const dashboardPath = path.resolve(process.env.DASHBOARD_DIR || '../dashboard/dist');
app.use(express.static(dashboardPath));

// [PRODUCTION] SPA Fallback: Serve index.html for unknown non-API routes
app.get('*', (req, res) => {
    if (req.path.startsWith('/api')) {
        return res.status(404).json({ error: 'Endpoint not found' });
    }
    res.sendFile(path.join(dashboardPath, 'index.html'));
});

// [CHAOS] Resilience Handler: Friendly 500 Messages
// Instead of crashing or showing stack traces, we show a calm "Wait a moment" message.
app.use((err, req, res, next) => {
    // Log the actual error for admins
    console.error('🔥 CRITICAL ERROR:', err.stack || err.message);

    // If headers sent, we can't do anything (stream already flushed)
    if (res.headersSent) {
        return next(err);
    }

    // Friendly User Message
    res.status(500).json({
        error: 'Espere un momento, estamos reconectando con el sistema central.',
        retryAfter: 5, // Suggest 5 seconds retry
        status: 'maintenance'
    });
});

export default app;
