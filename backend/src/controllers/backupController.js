import { runBackup } from '../services/backupService.js';
import { resolveCompanyScope } from '../middleware/auth.js';
import { logAuditEvent } from '../services/auditService.js';

export const createBackup = async (req, res) => {
    try {
        const companyId = resolveCompanyScope(req, req.body.companyId);

        // Only SuperAdmin can backup full system (companyId=null)
        // Admin can backup their own company
        if (!companyId && req.user.role !== 'SUPERADMIN') {
            return res.status(403).json({ error: 'forbidden' });
        }

        // Trigger backup (async or await depending on implementation)
        // runBackup now returns void but logs to disk. 
        // We will await it for synchronous feedback.
        await runBackup();
        const filePath = "generated_in_backups_dir"; // Simplified for now as runBackup voids

        await logAuditEvent({
            companyId: companyId || null,
            actorId: req.user.sub,
            actorName: req.user.name,
            actorEmail: req.user.email,
            actorRole: req.user.role,
            action: 'system_backup',
            targetType: 'system',
            targetId: 'backup',
            metadata: { filePath, scope: companyId ? 'company' : 'full' }
        });

        res.json({ status: 'ok', message: 'Backup initiated successfully' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};
