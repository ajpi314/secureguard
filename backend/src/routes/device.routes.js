
import { Router } from 'express';
import { listDevices, assignUser, updateSchedule } from '../controllers/deviceController.js';
import { requireRole, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

// List Devices: User needs to see devices (Dashboard)
router.get('/', requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN', 'USER']), listDevices);

// Management
router.put('/:id/assign', requireRole(['ADMIN', 'SUPERADMIN']), assignUser);
router.put('/:id/schedule', requireRole(['ADMIN', 'SUPERADMIN']), updateSchedule);

export default router;
