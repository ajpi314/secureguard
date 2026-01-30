import { Router } from 'express';
import { getCloudReport } from '../controllers/reportController.js';
import { requireRole, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

// VERSIÓN PERMISSIVE: HR tiene acceso a reports (como en producción original)
router.get('/cloud', requireRole(['ADMIN', 'ANALYST', 'SUPERADMIN', 'USER', 'HR']), getCloudReport);

export default router;
