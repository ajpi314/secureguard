
import { jest } from '@jest/globals';
import request from 'supertest';

// 1. Mock DB
const mockDbAll = jest.fn();
const mockDbGet = jest.fn();
const mockDbRun = jest.fn();

await jest.unstable_mockModule('../config/db.js', () => ({
    dbAll: mockDbAll,
    dbGet: mockDbGet,
    dbRun: mockDbRun
}));

// 2. Mock Auth Middleware (DYNAMIC)
let currentUser = null;

await jest.unstable_mockModule('../middleware/auth.js', () => ({
    authMiddleware: (req, res, next) => {
        if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
        req.user = currentUser;
        next();
    },
    requireRole: (roles) => (req, res, next) => {
        if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
        if (!roles.includes(currentUser.role) && !roles.includes('USER') && currentUser.role !== 'SUPERADMIN') {
            return res.status(403).json({ error: 'forbidden' });
        }
        next();
    },
    resolveCompanyScope: (req, id) => {
        if (currentUser.role === 'SUPERADMIN') return id;
        return currentUser.companyId;
    },
    resolveUserScope: (req) => {
        if (currentUser.role === 'USER') return currentUser.id;
        return null;
    },
    requireAgentAuth: (req, res, next) => next()
}));

// 3. Mock Cache & Audit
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

const { default: app } = await import('../app.js');


describe('Onboarding Flow Integration', () => {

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

        mockDbRun.mockResolvedValue({ changes: 1 }); // Insert success

        // upsertCompany calls dbGet twice:
        // 1. Check if exists (should be null)
        // 2. Fetch created company to return (should be object)
        mockDbGet
            .mockResolvedValueOnce(null)
            .mockResolvedValueOnce({
                id: 'comp-new-1',
                name: newCompany.name,
                plan: newCompany.plan,
                created_at: Date.now()
            });

        const resCompany = await request(app).post('/api/companies').send(newCompany);

        // Assert creation (API returns 200, not 201)
        expect(resCompany.status).toBe(200);
        expect(mockDbRun).toHaveBeenCalled();

        // STEP 2: Superadmin creates the initial HR/Admin user for that company
        const newHR = {
            email: 'hr@newcorp.com',
            name: 'HR Manager',
            role: 'HR',
            companyId: 'comp-new-1' // ID that would have been generated
        };

        mockDbGet.mockResolvedValue(null); // User email doesn't exist
        mockDbRun.mockResolvedValue({ changes: 1 });

        const resUserA = await request(app).post('/api/users').send(newHR);
        expect(resUserA.status).toBe(200); // API returns 200 for user creation

        // STEP 3: Switch context to the new HR User
        currentUser = {
            role: 'HR',
            sub: 'user-hr-1',
            email: 'hr@newcorp.com',
            companyId: 'comp-new-1'
        };

        // STEP 4: HR creates an Employee
        const newEmployee = {
            email: 'worker@newcorp.com',
            name: 'Worker',
            role: 'USER',
            companyId: 'comp-new-1'
        };

        const resUserB = await request(app).post('/api/users').send(newEmployee);

        expect(resUserB.status).toBe(200);

        // Verify that the HR user's companyId was used/enforced in the DB Insert
        // We look at the last call to dbRun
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
            role: 'ADMIN',
            companyId: 'comp-B'
        };

        mockDbGet.mockResolvedValue(null);
        mockDbRun.mockResolvedValue({ changes: 1 });

        await request(app).post('/api/users').send(maliciousUser);

        const insertCalls = mockDbRun.mock.calls;
        const lastCall = insertCalls[insertCalls.length - 1];
        const params = lastCall[1];

        // Expect comp-A to be used, effectively neutralizing the attack
        expect(params).toContain('comp-A');
        expect(params).not.toContain('comp-B');
    });
});
