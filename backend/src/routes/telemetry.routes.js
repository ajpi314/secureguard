
import { Router } from 'express';
import { ingestTelemetry, getTelemetry, getTelemetrySummary } from '../controllers/telemetryController.js';
import { requireAgentAuth, authMiddleware, requireRole } from '../middleware/auth.js';
import { agentLimiter } from '../middleware/rateLimit.js';

const router = Router();

// Agent Ingestion
router.post('/', agentLimiter, requireAgentAuth, ingestTelemetry);

// Dashboard Views: User needs to see telemetry charts
router.get('/', authMiddleware, requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN', 'USER']), getTelemetry);
router.get('/summary', authMiddleware, requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN', 'USER']), getTelemetrySummary);

export default router;
