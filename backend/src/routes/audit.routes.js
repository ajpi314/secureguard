
import { Router } from 'express';
import { listAuditLogs, createAuditLog } from '../controllers/auditController.js';
import { requireRole, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

// Allow USER to see audit logs (dashboard activity feed)
router.get('/', requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN', 'USER']), listAuditLogs);
router.post('/', requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN', 'USER']), createAuditLog);

export default router;
