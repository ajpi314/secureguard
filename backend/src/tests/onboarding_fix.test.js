
import { jest } from '@jest/globals';
import request from 'supertest';

// 1. Mock DB mocks initialized
const mockDbRun = jest.fn();
const mockDbGet = jest.fn();
const mockDbAll = jest.fn();

// Register mocks BEFORE importing app
await jest.unstable_mockModule('../config/db.js', () => ({
    dbRun: mockDbRun,
    dbGet: mockDbGet,
    dbAll: mockDbAll
}));

// 2. Mock Auth (Dynamic)
let currentUser = null;

await jest.unstable_mockModule('../middleware/auth.js', () => ({
    authMiddleware: (req, res, next) => {
        if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
        req.user = currentUser;
        next();
    },
    requireRole: (roles) => (req, res, next) => {
        if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
        if (currentUser.role === 'SUPERADMIN') return next();
        if (!roles.includes(currentUser.role) && !roles.includes('USER')) return res.status(403).json({ error: 'forbidden' });
        next();
    },
    resolveCompanyScope: (req, id) => {
        if (currentUser.role === 'SUPERADMIN') return id || req.body.companyId;
        return currentUser.companyId;
    },
    resolveUserScope: (req) => {
        if (currentUser.role === 'USER') return currentUser.id;
        return null;
    },
    requireAgentAuth: (req, res, next) => next()
}));

// 3. Mock Services
await jest.unstable_mockModule('../services/cacheService.js', () => ({
    cacheGet: jest.fn(),
    cacheSet: jest.fn(),
    cacheDel: jest.fn(),
    redisClient: { connect: jest.fn(), on: jest.fn(), get: jest.fn(), set: jest.fn() }
}));

await jest.unstable_mockModule('../services/auditService.js', () => ({
    logAuditEvent: jest.fn(),
    logAuditFromRequest: jest.fn()
}));

await jest.unstable_mockModule('../services/alertService.js', () => ({
    deliverWelcomeEmail: jest.fn().mockResolvedValue({ status: 'mocked' }),
    notifySystemFailure: jest.fn(),
    deliverPasswordResetEmail: jest.fn().mockResolvedValue({ status: 'mocked' }),
    notifyAlert: jest.fn().mockResolvedValue({ status: 'mocked' }),
    processOutboxRow: jest.fn(),
    processOutboxBatch: jest.fn(),
    scheduleAlertOutbox: jest.fn(),
    getTransporter: jest.fn()
}));

// IMPORT APP LAST
const { default: app } = await import('../app.js');

describe('Onboarding Flow Integration (Fixed)', () => {

    beforeEach(() => {
        jest.clearAllMocks();
        currentUser = null;
    });

    test('Full Onboarding Journey', async () => {
        // STEP 1: Superadmin creates a Company
        currentUser = { role: 'SUPERADMIN', sub: 'admin-1', email: 'admin@sg.local' };

        const newCompany = {
            name: 'New Corp',
            plan: 'enterprise',
            adminEmail: 'boss@newcorp.com'
        };

        // upsertCompany: dbGet(null) -> dbRun(insert) -> dbRun(del recipients) -> dbGet(created)
        mockDbRun.mockResolvedValue({ changes: 1 });
        mockDbGet
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({
                id: 'comp-new-1',
                name: newCompany.name,
                plan: newCompany.plan,
                created_at: Date.now()
            });

        const resCompany = await request(app).post('/api/companies').send(newCompany);
        expect(resCompany.status).toBe(200);

        // STEP 2: Superadmin creates HR
        const newHR = {
            email: 'hr@newcorp.com',
            name: 'HR Manager',
            role: 'HR',
            companyId: 'comp-new-1'
        };

        // createUser: dbGet(null) -> dbRun(insert)
        mockDbGet.mockResolvedValueOnce(null);
        mockDbRun.mockResolvedValue({ changes: 1 });

        const resUserA = await request(app).post('/api/users').send(newHR);
        expect(resUserA.status).toBe(200);

        // STEP 3: Switch to HR
        currentUser = {
            role: 'HR',
            sub: 'user-hr-1',
            email: 'hr@newcorp.com',
            companyId: 'comp-new-1'
        };

        // STEP 4: HR creates Employee
        const newEmployee = {
            email: 'worker@newcorp.com',
            name: 'Worker',
            role: 'USER',
            companyId: 'comp-new-1'
        };

        // createUser: dbGet(null) -> dbRun(insert)
        mockDbGet.mockResolvedValueOnce(null);
        mockDbRun.mockResolvedValue({ changes: 1 });

        const resUserB = await request(app).post('/api/users').send(newEmployee);
        expect(resUserB.status).toBe(200);

        // Verify isolation logic
        const insertCalls = mockDbRun.mock.calls;
        const lastCall = insertCalls[insertCalls.length - 1];
        const params = lastCall[1];
        expect(params).toContain('comp-new-1');
    });

    test('HR User cannot create a User for DIFFERENT company', async () => {
        currentUser = {
            role: 'HR',
            sub: 'user-hr-1',
            email: 'hr@comp-A.com',
            companyId: 'comp-A'
        };

        const maliciousUser = {
            email: 'hacker@comp-B.com',
            name: 'Hacker',
            role: 'USER',
            companyId: 'comp-B'
        };

        mockDbGet.mockResolvedValueOnce(null); // Email check
        mockDbRun.mockResolvedValue({ changes: 1 });

        await request(app).post('/api/users').send(maliciousUser);

        const insertCalls = mockDbRun.mock.calls;
        const lastCall = insertCalls[insertCalls.length - 1];
        const params = lastCall[1];

        expect(params).toContain('comp-A');
        expect(params).not.toContain('comp-B');
    });
});
