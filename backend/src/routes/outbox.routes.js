import { Router } from 'express';
import { listOutbox, retryOutbox } from '../controllers/alertController.js';
import { requireRole, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/', requireRole(['ADMIN', 'ANALYST', 'SUPERADMIN', 'USER', 'HR']), listOutbox);
router.post('/:id/retry', requireRole(['ADMIN', 'ANALYST', 'SUPERADMIN']), retryOutbox);

export default router;
