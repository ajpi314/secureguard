
import { Router } from 'express';
import { listUsers, listDeletedUsers, createUser, deleteUser } from '../controllers/userController.js';
import { requireRole, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

// Allow USER and HR to see users (needed for dashboard people list)
router.get('/', requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN', 'USER']), listUsers);
router.get('/deleted', requireRole(['ADMIN', 'HR', 'SUPERADMIN']), listDeletedUsers);
router.post('/', requireRole(['ADMIN', 'HR', 'SUPERADMIN']), createUser);
router.delete('/:id', requireRole(['ADMIN', 'HR', 'SUPERADMIN']), deleteUser);

export default router;
