import { Router } from 'express';
import { getPolicy, updatePolicy } from '../controllers/policyController.js';
import { requireRole, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/', requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN', 'USER']), getPolicy);
router.put('/:companyId', requireRole(['ADMIN', 'SUPERADMIN']), updatePolicy);

export default router;
