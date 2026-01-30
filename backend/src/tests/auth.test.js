import { jest } from '@jest/globals';

// Mocks
const mockDbGet = jest.fn();
const mockIsValidApiKey = jest.fn();
const mockSafeEqualKey = jest.fn();

// Mock dependencies
await jest.unstable_mockModule('../config/db.js', () => ({
    dbGet: mockDbGet
}));

await jest.unstable_mockModule('../utils/security.js', () => ({
    isValidApiKey: mockIsValidApiKey,
    safeEqualKey: mockSafeEqualKey
}));

// Import module under test
const { requireAgentAuth, authMiddleware, requireRole, resolveCompanyScope } = await import('../middleware/auth.js');
const jwt = (await import('jsonwebtoken')).default;

describe('Auth Middleware Security Tests', () => {
    let req, res, next;

    beforeEach(() => {
        req = {
            headers: {},
            body: {}
        };
        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        next = jest.fn();
        jest.clearAllMocks();
    });

    describe('requireAgentAuth (API Key)', () => {
        it('should block requests without x-api-key', async () => {
            await requireAgentAuth(req, res, next);
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'invalid_api_key' });
        });

        it('should block requests with unknown company', async () => {
            req.headers['x-api-key'] = 'agent-key-123';
            req.body.companyId = 'unknown-org';

            mockDbGet.mockResolvedValue(null); // Company not found

            await requireAgentAuth(req, res, next);
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'invalid_company' });
        });

        it('should allow valid agent key', async () => {
            req.headers['x-api-key'] = 'valid-key';
            req.body.companyId = 'org-1';

            mockDbGet.mockResolvedValue({ api_key: 'valid-key' }); // DB returns matching key
            mockIsValidApiKey.mockReturnValue(true);
            mockSafeEqualKey.mockReturnValue(true);

            await requireAgentAuth(req, res, next);
            expect(next).toHaveBeenCalled();
        });

        it('should block mismatched agent key', async () => {
            req.headers['x-api-key'] = 'hacker-key';
            req.body.companyId = 'org-1';

            mockDbGet.mockResolvedValue({ api_key: 'real-key' });
            mockIsValidApiKey.mockReturnValue(true);
            mockSafeEqualKey.mockReturnValue(false); // Keys don't match

            await requireAgentAuth(req, res, next);
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'invalid_api_key' });
        });
    });

    describe('authMiddleware (JWT)', () => {
        it('should block missing Authorization header', () => {
            authMiddleware(req, res, next);
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'missing_token' });
        });

        it('should accept valid JWT and set req.user', () => {
            req.headers.authorization = 'Bearer valid.token';
            const mockPayload = { sub: 'u1', role: 'ADMIN' };

            // Mock jwt.verify just for this test
            jest.spyOn(jwt, 'verify').mockReturnValue(mockPayload);

            authMiddleware(req, res, next);
            expect(req.user).toEqual(mockPayload);
            expect(next).toHaveBeenCalled();
        });

        it('should block invalid JWT', () => {
            req.headers.authorization = 'Bearer bad.token';
            jest.spyOn(jwt, 'verify').mockImplementation(() => { throw new Error('Invalid'); });

            authMiddleware(req, res, next);
            expect(res.status).toHaveBeenCalledWith(401);
            expect(res.json).toHaveBeenCalledWith({ error: 'invalid_token' });
        });
    });

    describe('requireRole (RBAC)', () => {
        it('should allow SUPERADMIN to anything', () => {
            req.user = { role: 'SUPERADMIN' };
            const middleware = requireRole(['USER']); // Middleware requiring USER
            middleware(req, res, next);
            expect(next).toHaveBeenCalled();
        });

        it('should allow exact role match', () => {
            req.user = { role: 'ADMIN' };
            const middleware = requireRole(['ADMIN', 'HR']);
            middleware(req, res, next);
            expect(next).toHaveBeenCalled();
        });

        it('should block insufficient role', () => {
            req.user = { role: 'USER' };
            const middleware = requireRole(['ADMIN']);
            middleware(req, res, next);
            expect(res.status).toHaveBeenCalledWith(403);
            expect(res.json).toHaveBeenCalledWith({ error: 'forbidden' });
        });
    });

    describe('resolveCompanyScope', () => {
        it('should allow SUPERADMIN to view any company', () => {
            req.user = { role: 'SUPERADMIN', companyId: 'org-admin' };
            const result = resolveCompanyScope(req, 'org-customer');
            expect(result).toBe('org-customer');
        });

        it('should force ADMIN to view only their company', () => {
            req.user = { role: 'ADMIN', companyId: 'org-1' };
            const result = resolveCompanyScope(req, 'org-2');
            expect(result).toBe('org-1'); // Forces own org
            expect(result).not.toBe('org-2');
        });

        it('should force USER to view only their company', () => {
            req.user = { role: 'USER', companyId: 'org-5' };
            const result = resolveCompanyScope(req, 'org-99');
            expect(result).toBe('org-5');
        });
    });
});
