import { Router } from 'express';
import {
    listCompanies,
    upsertCompany,
    rotateApiKey,
    getSchedule,
    updateSchedule,
    updateReportConfig,
    listAlertRecipients,
    addAlertRecipients,
    removeAlertRecipient,
    testWebhook
} from '../controllers/companyController.js';
import { getPolicy, updatePolicy } from '../controllers/policyController.js';
import { requireRole, authMiddleware } from '../middleware/auth.js';

const router = Router();

router.use(authMiddleware);

// List companies (Superadmin sees all or filtered, others see own)
router.get('/', requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN', 'USER']), listCompanies);

// Upsert company (Superadmin or Admin for own company)
router.post('/', requireRole(['ADMIN', 'SUPERADMIN']), upsertCompany);

// Rotate API Key (Superadmin or Admin for own company)
router.post('/:id/api-key', requireRole(['ADMIN', 'SUPERADMIN']), rotateApiKey);

// Policy Config (Alias to Policy Controller)
// Frontend calls /api/companies/:companyId/policy-config
// We need to map :companyId in params to what policyController expects.
// policyController.updatePolicy reads req.params.companyId.
// So we must use :companyId as the param name here.
router.get('/:companyId/policy-config', requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN', 'USER']), getPolicy);
router.put('/:companyId/policy-config', requireRole(['ADMIN', 'SUPERADMIN']), updatePolicy);

// Schedule
router.get('/:id/schedule', requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN']), getSchedule);
router.put('/:id/schedule', requireRole(['ADMIN', 'SUPERADMIN']), updateSchedule);

// Alert recipients
router.get('/:id/alert-recipients', requireRole(['ADMIN', 'ANALYST', 'HR', 'SUPERADMIN']), listAlertRecipients);
router.post('/:id/alert-recipients', requireRole(['ADMIN', 'SUPERADMIN']), addAlertRecipients);
router.delete('/:id/alert-recipients/:email', requireRole(['ADMIN', 'SUPERADMIN']), removeAlertRecipient);

// Automated Reports
router.put('/:id/reports', requireRole(['ADMIN', 'SUPERADMIN']), updateReportConfig);

// Webhook Test
router.post('/:id/webhook-test', requireRole(['ADMIN', 'SUPERADMIN']), testWebhook);

export default router;
