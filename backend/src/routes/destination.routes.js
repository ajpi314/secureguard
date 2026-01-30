
import { Router } from 'express';
import { listDestinations, updateDestination } from '../controllers/destinationController.js';
import { requireRole, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

// Destinations: User needs to see destinations (Dashboard map/list)
router.get('/', requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN', 'USER']), listDestinations);

// Management
router.put('/:id', requireRole(['ADMIN', 'SUPERADMIN']), updateDestination);

export default router;
