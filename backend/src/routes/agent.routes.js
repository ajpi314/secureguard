import { Router } from 'express';
import { getManifest } from '../controllers/agentController.js';

const router = Router();

router.get('/manifest', getManifest);

export default router;
