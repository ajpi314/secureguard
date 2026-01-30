import request from 'supertest';
import { jest } from '@jest/globals';

// We need to use unstable_mockModule or similar if we are in ESM and checking integration.
// However, since we want to test the *actual* app with the *actual* DB config usually, 
// "Chaos" usually means "Real infrastructure failure".
// But in a Unit/Integration test environment, we mock the DB module to throw errors.

// For this specific test, we want to start the app, then FLIP a switch to make DB fail, then FLIP IT BACK.
// We can't easily do that if we import 'app' directly because imports are cached.
// But we can spy on the exported functions of db.js if they are used by the controllers.

// Since db.js exports individual functions, we will mock them.
// We'll use a variable to control failure.

let dbFailureMode = false;

// Mock the DB module
jest.unstable_mockModule('../../src/config/db.js', () => ({
    dbAll: jest.fn(async (...args) => {
        if (dbFailureMode) throw new Error('🔥 CHAOS: Database Connection Lost');
        return [];
    }),
    dbGet: jest.fn(async (...args) => {
        if (dbFailureMode) throw new Error('🔥 CHAOS: Database Connection Lost');
        return null;
    }),
    dbRun: jest.fn(async (...args) => {
        if (dbFailureMode) throw new Error('🔥 CHAOS: Database Connection Lost');
        return { lastID: 1, changes: 1 };
    }),
    ensureColumns: jest.fn(async () => { }),
    // We need to support the app initialization which calls initDb -> dbRun largely.
    // If initDb fails, app might exit.
    // So we should only enable failure mode AFTER app init.
}));

// Import app AFTER mocking
const { default: app } = await import('../../src/app.js');

describe('Chaos Engineering: Database Capability Loss 🌪️', () => {

    beforeAll(() => {
        // Ensure failure mode is OFF initially
        dbFailureMode = false;
        // Silence console.error during chaos
        jest.spyOn(console, 'error').mockImplementation(() => { });
    });

    afterAll(() => {
        jest.restoreAllMocks();
    });

    test('Scenario 1: System is HEALTHY initially', async () => {
        const res = await request(app).get('/api/telemetry/health-check-public');
        // Note: we don't have a specific public health check, but we can try a route.
        // Let's try a route that hits the DB. e.g., POST /api/telemetry with invalid data normally returns 400.
        // Or better, let's assume we have a simple read. 
        // GET /api/companies needs auth. 
        // Let's use the login route. It hits the DB to find user.

        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: 'admin@secureguard.local', password: 'wrongpassword' });

        // Should be 401 (Invalid Creds) or 429, but NOT 500.
        // If DB is working, it checks user, fails password -> 401.
        expect(loginRes.status).not.toBe(500);
    });

    test('Scenario 2: Database EXPLODES (Simulated Failure)', async () => {
        // ENABLE CHAOS
        dbFailureMode = true;

        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: 'admin@secureguard.local', password: 'shouldnotmatter' });

        expect(loginRes.status).toBe(500);
        // Verify response contains a user-friendly error or at least json
        expect(loginRes.body).toHaveProperty('error');
        expect(loginRes.body.error).toMatch(/Espere un momento/);
    });

    test('Scenario 3: Database RECOVERS (Self-Healing)', async () => {
        // DISABLE CHAOS
        dbFailureMode = false;

        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: 'admin@secureguard.local', password: 'wrongpassword' });

        // Should return to normal behavior (401 for wrong pass)
        expect(loginRes.status).toBe(401);
    });

});
