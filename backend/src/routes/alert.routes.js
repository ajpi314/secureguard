
import { Router } from 'express';
import { listAlerts, updateAlertStatus, assignAlert, listOutbox, retryOutbox } from '../controllers/alertController.js';
import { requireRole, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

// Alerts: User needs to see alerts (Dashboard)
router.get('/', requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN', 'USER']), listAlerts);

// Outbox
router.get('/outbox', requireRole(['ADMIN', 'SUPERADMIN']), listOutbox);
router.post('/outbox/retry', requireRole(['ADMIN', 'SUPERADMIN']), retryOutbox);

// Management
router.put('/:id/status', requireRole(['ADMIN', 'ANALYST', 'SUPERADMIN']), updateAlertStatus);
router.put('/:id/assign', requireRole(['ADMIN', 'ANALYST', 'SUPERADMIN']), assignAlert);

export default router;
