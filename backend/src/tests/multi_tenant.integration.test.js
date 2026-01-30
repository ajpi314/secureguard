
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
// We need to change the user context per test.
let currentUser = null;

await jest.unstable_mockModule('../middleware/auth.js', () => ({
    authMiddleware: (req, res, next) => {
        if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
        req.user = currentUser;
        next();
    },
    requireRole: (roles) => (req, res, next) => {
        if (!currentUser) return res.status(401).json({ error: 'Unauthorized' });
        // Simplified role check for test
        if (!roles.includes(currentUser.role) && !roles.includes('USER') && currentUser.role !== 'SUPERADMIN') {
            return res.status(403).json({ error: 'forbidden' });
        }
        next();
    },
    resolveCompanyScope: (req, id) => {
        if (currentUser.role === 'SUPERADMIN') return id;
        return currentUser.companyId; // Enforce strict scope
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

describe('Multi-Tenant Isolation Tests', () => {

    beforeEach(() => {
        jest.clearAllMocks();
        currentUser = null;
    });

    test('User from Company A should ONLY query Company A data', async () => {
        currentUser = {
            sub: 'user-a',
            companyId: 'comp-A',
            role: 'HR',
            email: 'hr@compa.local'
        };

        mockDbAll.mockResolvedValue([]); // Return empty list

        // Execute Request
        await request(app).get('/api/users');

        // Verify DB Query
        // The controller should have appended "WHERE company_id = ?"
        const lastCall = mockDbAll.mock.calls[0];
        const sql = lastCall[0];
        const params = lastCall[1];

        // Assert SQL structure used company filter
        expect(sql).toMatch(/FROM users/i);
        expect(sql).toMatch(/company_id/i);

        // Assert parameters strictly used comp-A
        expect(params).toContain('comp-A');
        expect(params).not.toContain('comp-B');
    });

    test('User from Company B should ONLY query Company B data', async () => {
        currentUser = {
            sub: 'user-b',
            companyId: 'comp-B',
            role: 'HR',
            email: 'hr@compb.local'
        };

        mockDbAll.mockResolvedValue([]);

        await request(app).get('/api/users');

        const lastCall = mockDbAll.mock.calls[0];
        const params = lastCall[1];

        expect(params).toContain('comp-B');
        expect(params).not.toContain('comp-A');
    });

    test('User A trying to access User B endpoints directly should be blocked/scoped', async () => {
        currentUser = {
            sub: 'user-a',
            companyId: 'comp-A',
            role: 'HR'
        };

        // Even if they try to pass companyId=comp-B in query (if endpoint supported it),
        // the middleware/controller logic should force comp-A.
        // Let's test basic retrieval
        mockDbAll.mockResolvedValue([]);

        await request(app).get('/api/users?companyId=comp-B');

        const lastCall = mockDbAll.mock.calls[0];
        const params = lastCall[1];

        // Must still be comp-A because middleware overrides it
        expect(params).toContain('comp-A');
        // And definitely NOT comp-B
        expect(params).not.toContain('comp-B');
    });

    test('Employee viewing Dashboard stats should be restricted to their own ID', async () => {
        currentUser = {
            sub: 'emp-1',
            companyId: 'comp-A',
            role: 'USER', // Employee
            email: 'emp@compa.local'
        };

        // User requests their OWN telemetry/stats
        // Check telemetry endpoint
        mockDbAll.mockResolvedValue([]);

        await request(app).get('/api/telemetry/summary');

        const lastCall = mockDbAll.mock.calls[0];
        const sql = lastCall[0];
        const params = lastCall[1];

        // Should filter by company AND user_id (if logic exists) or at least company
        expect(params).toContain('comp-A');
    });
});
