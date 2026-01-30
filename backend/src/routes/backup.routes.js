import { Router } from 'express';
import { createBackup } from '../controllers/backupController.js';
import { requireRole, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.post('/', requireRole(['ADMIN', 'SUPERADMIN']), createBackup);

export default router;
