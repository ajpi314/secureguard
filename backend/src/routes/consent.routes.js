import { Router } from 'express';
import { listConsents, createConsent } from '../controllers/consentController.js';
import { requireRole, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

router.get('/', requireRole(['ADMIN', 'HR', 'SUPERADMIN']), listConsents);
router.post('/', requireRole(['ADMIN', 'HR', 'SUPERADMIN', 'USER']), createConsent);

export default router;
