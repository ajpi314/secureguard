import { describe, it, expect, jest } from '@jest/globals';
import xss from 'xss-clean';
import mongoSanitize from 'express-mongo-sanitize';

describe('Security Middleware Unit Tests', () => {

    // Mock Express Request/Response/Next
    const mockReq = (body = {}) => ({ body, headers: {} });
    const mockRes = () => {
        const res = {};
        res.setHeader = jest.fn();
        res.removeHeader = jest.fn();
        res.getHeader = jest.fn();
        return res;
    };
    const mockNext = jest.fn();

    describe('XSS Protection (xss-clean)', () => {
        it('should sanitize input body', () => {
            const req = mockReq({ email: '<script>alert(1)</script>' });
            const res = mockRes();
            const next = mockNext;
            const handler = xss();
            handler(req, res, next);
            expect(req.body.email).not.toContain('<script>');
            expect(req.body.email).toContain('&lt;script&gt;');
            expect(next).toHaveBeenCalled();
        });
    });

    describe('NoSQL Injection (express-mongo-sanitize)', () => {
        it('should remove $ keys from body', () => {
            const req = mockReq({
                email: { "$gt": "" },
                password: "password"
            });
            const res = mockRes();
            const next = mockNext;

            const handler = mongoSanitize();
            handler(req, res, next);

            // mongoSanitize removes keys starting with $ or .
            // email should be empty object or key removed depending on config?
            // Default behavior: removes keys.
            expect(req.body.email).toEqual({});
            expect(next).toHaveBeenCalled();
        });
    });
});
