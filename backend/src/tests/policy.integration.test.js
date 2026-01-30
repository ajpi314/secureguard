
import { jest } from '@jest/globals';
import request from 'supertest';

// 1. Mock DB before importing app
await jest.unstable_mockModule('../config/db.js', () => ({
    dbGet: jest.fn(),
    dbRun: jest.fn(),
    dbAll: jest.fn()
}));

// 2. Mock Auth Middleware to bypass real JWT verification
await jest.unstable_mockModule('../middleware/auth.js', () => ({
    authMiddleware: (req, res, next) => {
        req.user = {
            sub: 'admin-123',
            companyId: 'org-default',
            role: 'SUPERADMIN',
            email: 'admin@test.com'
        };
        next();
    },
    requireRole: (roles) => (req, res, next) => next(),
    resolveCompanyScope: (req, id) => id || 'org-default',
    requireAgentAuth: (req, res, next) => next(),
    resolveUserScope: (req) => null
}));

// 3. Mock Cache Service to avoid Redis/Memory issues
await jest.unstable_mockModule('../services/cacheService.js', () => ({
    cacheGet: jest.fn(),
    cacheSet: jest.fn(),
    cacheDel: jest.fn(),
    redisClient: {
        connect: jest.fn(),
        on: jest.fn(),
        get: jest.fn(),
        set: jest.fn(),
        del: jest.fn()
    }
}));

// 4. Mock Audit Service
await jest.unstable_mockModule('../services/auditService.js', () => ({
    logAuditEvent: jest.fn(),
    logAuditFromRequest: jest.fn()
}));

const { dbGet, dbRun } = await import('../config/db.js');
const { default: app } = await import('../app.js');

describe('Policy Integration API', () => {

    beforeEach(() => {
        jest.clearAllMocks();
    });

    test('should persist suspiciousProcesses and cloudDomains via PUT /api/company-policies/:id/policy-config', async () => {
        const companyId = 'org-default';
        const payload = {
            suspiciousProcesses: ['notepad.exe', 'calc.exe'],
            cloudDomains: ['mega.nz'],
            uploadSpikeMb: 50
        };

        // Mock DB existing check for Update
        dbGet.mockResolvedValue({ company_id: companyId });

        // Mock dbRun success
        dbRun.mockResolvedValue({ changes: 1 });

        // Mock subsequent GET for response logic (use persistent mock to avoid consuming issues)
        dbGet.mockResolvedValue({
            company_id: companyId,
            suspicious_processes_json: JSON.stringify(payload.suspiciousProcesses),
            cloud_domains_json: JSON.stringify(payload.cloudDomains),
            upload_spike_mb: 50
        });

        const res = await request(app)
            .put(`/api/company-policies/${companyId}`)
            .send(payload);

        expect(res.status).toBe(200);
        expect(res.body.policy.suspiciousProcesses).toEqual(['notepad.exe', 'calc.exe']);
        expect(res.body.policy.cloudDomains).toEqual(['mega.nz']);

        // Verify DB calls
        // 1. Update/Insert call
        const updateCall = dbRun.mock.calls.find(call => call[0].includes('UPDATE'));
        expect(updateCall).toBeDefined();

        // Verify JSON stringification happened
        const args = updateCall[1];
        const suspProcArg = args.find(arg => typeof arg === 'string' && arg.includes('notepad.exe'));
        expect(suspProcArg).toBeTruthy();
    });

    test('should accept CSV string and convert to array', async () => {
        // Mock success for this test too
        dbRun.mockResolvedValue({ changes: 1 });
        dbGet.mockResolvedValue({
            company_id: 'org-default',
            suspicious_processes_json: '["not-an-array"]'
        });

        const res = await request(app)
            .put('/api/company-policies/org-default')
            .send({
                suspiciousProcesses: "not-an-array"
            });

        expect(res.status).toBe(200);
        expect(res.body.policy.suspiciousProcesses).toEqual(['not-an-array']);
    });

    test('should return 400 if no valid fields provided', async () => {
        const res = await request(app)
            .put('/api/company-policies/org-default')
            .send({
                unknownField: 123
            });

        expect(res.status).toBe(400); // Controller checks for >0 valid columns
    });
});
