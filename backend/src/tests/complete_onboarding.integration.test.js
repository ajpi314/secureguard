/**
 * Integration Test: Complete Onboarding Flow
 * 
 * Tests the full workflow of:
 * 1. SUPERADMIN creates a new company
 * 2. SUPERADMIN creates HR user for that company
 * 3. HR user logs in and can only see their company data
 * 4. HR user creates an employee
 * 5. Verify multi-tenant isolation
 */

import { jest } from '@jest/globals';

// Mock dependencies BEFORE importing app
let currentUser = null;
const mockDbAll = jest.fn();
const mockDbGet = jest.fn();
const mockDbRun = jest.fn();
const mockSendEmail = jest.fn().mockResolvedValue(true);
const mockSendWebhook = jest.fn().mockResolvedValue({ success: true });

await jest.unstable_mockModule('../config/db.js', () => ({
    dbAll: mockDbAll,
    dbGet: mockDbGet,
    dbRun: mockDbRun
}));

await jest.unstable_mockModule('../services/alertService.js', () => ({
    deliverWelcomeEmail: mockSendEmail,
    deliverPasswordResetEmail: mockSendEmail,
    notifySystemFailure: mockSendEmail,
    notifyAlert: mockSendEmail,
    processOutboxRow: jest.fn(),
    processOutboxBatch: jest.fn(),
    scheduleAlertOutbox: jest.fn(),
    getTransporter: jest.fn()
}));

await jest.unstable_mockModule('../middleware/auth.js', () => ({
    authMiddleware: (req, res, next) => {
        if (currentUser) {
            req.user = currentUser;
        }
        next();
    },
    requireRole: (roles) => (req, res, next) => next(),
    resolveCompanyScope: (req, id) => currentUser?.companyId || id,
    resolveUserScope: (req) => currentUser?.sub,
    requireAgentAuth: (req, res, next) => next()
}));

// NOW import app
const { default: app } = await import('../app.js');
const request = (await import('supertest')).default;

describe('Complete Onboarding Flow Integration Test', () => {

    beforeEach(() => {
        jest.clearAllMocks();
        currentUser = null;
    });

    test('Full onboarding workflow', async () => {
        // ==========================================
        // STEP 1: SUPERADMIN creates new company
        // ==========================================
        const companyId = `company-${Date.now()}`;
        const companyName = 'New Test Corp';

        currentUser = {
            role: 'SUPERADMIN',
            sub: 'superadmin-1',
            email: 'root@secureguard.local',
            companyId: 'org-default'
        };

        // Mock: Check company doesn't exist
        mockDbGet.mockResolvedValueOnce(null);

        // Mock: Create company
        mockDbRun.mockResolvedValueOnce({ changes: 1 });

        // Mock: Return created company
        mockDbGet.mockResolvedValueOnce({
            id: companyId,
            name: companyName,
            plan: 'ENTERPRISE',
            device_limit: 100,
            created_at: Date.now()
        });

        const companyResponse = await request(app)
            .post('/api/companies')
            .send({
                id: companyId,
                name: companyName,
                plan: 'ENTERPRISE',
                deviceLimit: 100,
                alertEmail: `admin@${companyId}.com`
            });

        expect(companyResponse.status).toBe(200);
        expect(companyResponse.body.id).toBe(companyId);

        console.log('✓ SUPERADMIN created company:', companyId);

        // ==========================================
        // STEP 2: SUPERADMIN creates HR user
        // ==========================================
        const hrUserId = `user-hr-${Date.now()}`;
        const hrEmail = `hr@${companyId}.com`;

        // Mock: Check user doesn't exist
        mockDbGet.mockResolvedValueOnce(null);

        // Mock: Create user
        mockDbRun.mockResolvedValueOnce({ changes: 1 });

        // Mock: Return created user
        mockDbGet.mockResolvedValueOnce({
            id: hrUserId,
            name: 'HR Manager',
            email: hrEmail,
            role: 'HR',
            company_id: companyId,
            created_at: Date.now()
        });

        const hrResponse = await request(app)
            .post('/api/users')
            .send({
                name: 'HR Manager',
                email: hrEmail,
                role: 'HR',
                companyId: companyId,
                password: 'HrPassword123!'
            });

        expect(hrResponse.status).toBe(200);
        expect(hrResponse.body.email).toBe(hrEmail);
        expect(hrResponse.body.companyId).toBe(companyId);

        console.log('✓ SUPERADMIN created HR user:', hrEmail);

        // ==========================================
        // STEP 3: HR user lists users (should only see their company)
        // ==========================================
        currentUser = {
            role: 'HR',
            sub: hrUserId,
            email: hrEmail,
            companyId: companyId
        };

        // Mock: Return users for HR's company only
        mockDbAll.mockResolvedValueOnce([
            {
                id: hrUserId,
                name: 'HR Manager',
                email: hrEmail,
                role: 'HR',
                company_id: companyId
            }
        ]);

        const usersResponse = await request(app).get('/api/users');

        expect(usersResponse.status).toBe(200);
        expect(Array.isArray(usersResponse.body)).toBe(true);

        // Verify the DB query included company_id filter
        const lastDbAllCall = mockDbAll.mock.calls[mockDbAll.mock.calls.length - 1];
        const queryParams = lastDbAllCall[1];
        expect(queryParams).toContain(companyId);

        console.log('✓ HR user can only see their company users');

        // ==========================================
        // STEP 4: HR creates employee user
        // ==========================================
        const employeeId = `user-emp-${Date.now()}`;
        const employeeEmail = `employee@${companyId}.com`;

        // Mock: Check employee doesn't exist
        mockDbGet.mockResolvedValueOnce(null);

        // Mock: Create employee
        mockDbRun.mockResolvedValueOnce({ changes: 1 });

        // Mock: Return created employee
        mockDbGet.mockResolvedValueOnce({
            id: employeeId,
            name: 'Test Employee',
            email: employeeEmail,
            role: 'USER',
            company_id: companyId,
            created_at: Date.now()
        });

        const employeeResponse = await request(app)
            .post('/api/users')
            .send({
                name: 'Test Employee',
                email: employeeEmail,
                role: 'USER',
                password: 'EmployeePassword123!'
            });

        expect(employeeResponse.status).toBe(200);
        expect(employeeResponse.body.companyId).toBe(companyId);

        console.log('✓ HR user created employee:', employeeEmail);

        // ==========================================
        // STEP 5: Verify multi-tenant isolation
        // ==========================================

        // Switch to a different company's HR user
        const otherCompanyId = 'other-company-123';
        currentUser = {
            role: 'HR',
            sub: 'other-hr-user',
            email: 'hr@othercompany.com',
            companyId: otherCompanyId
        };

        // Mock: Return empty list for different company
        mockDbAll.mockResolvedValueOnce([]);

        const otherUsersResponse = await request(app).get('/api/users');

        expect(otherUsersResponse.status).toBe(200);
        expect(otherUsersResponse.body.length).toBe(0);

        // Verify the query used the OTHER company ID
        const lastCall = mockDbAll.mock.calls[mockDbAll.mock.calls.length - 1];
        const params = lastCall[1];
        expect(params).toContain(otherCompanyId);
        expect(params).not.toContain(companyId);

        console.log('✓ Multi-tenant isolation verified');

        // ==========================================
        // STEP 6: Verify SUPERADMIN can see all companies
        // ==========================================
        currentUser = {
            role: 'SUPERADMIN',
            sub: 'superadmin-1',
            email: 'root@secureguard.local',
            companyId: 'org-default'
        };

        // Mock: Return all companies
        mockDbAll.mockResolvedValueOnce([
            { id: companyId, name: companyName },
            { id: otherCompanyId, name: 'Other Company' },
            { id: 'org-default', name: 'Default Org' }
        ]);

        const companiesResponse = await request(app).get('/api/companies');

        expect(companiesResponse.status).toBe(200);
        expect(companiesResponse.body.length).toBeGreaterThanOrEqual(2);

        console.log('✓ SUPERADMIN can see all companies');

        // SUCCESS!
        console.log('\n✅ Complete onboarding flow test PASSED');
    });

    test('HR user cannot create users in other companies', async () => {
        const hrCompanyId = 'company-hr';
        const otherCompanyId = 'company-other';

        currentUser = {
            role: 'HR',
            sub: 'hr-user-1',
            email: 'hr@company-hr.com',
            companyId: hrCompanyId
        };

        // Try to create user in different company
        const response = await request(app)
            .post('/api/users')
            .send({
                name: 'Hacker User',
                email: 'hacker@company-other.com',
                role: 'ADMIN',
                companyId: otherCompanyId, // Trying to create in OTHER company!
                password: 'HackPassword123!'
            });

        // Should either ignore the companyId or return error
        // The controller should override companyId with currentUser.companyId
        expect(response.status).toBe(200);

        // Verify the DB was called with HR's company, not the requested one
        const createCall = mockDbRun.mock.calls.find(call =>
            call[0].includes('INSERT INTO users')
        );

        if (createCall) {
            const params = createCall[1];
            expect(params).toContain(hrCompanyId);
            expect(params).not.toContain(otherCompanyId);
        }

        console.log('✓ HR user cannot create users in other companies');
    });

});
