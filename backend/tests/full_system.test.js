
import request from 'supertest';
import { v4 as uuidv4 } from 'uuid';
import app from '../src/app.js';
import { initDb } from '../src/config/initDb.js';
import { dbRun, dbGet } from '../src/config/db.js';

describe('SecureGuard Full System Automation', () => {
    let superToken;
    let companyId;
    let apiKey;

    // Test Users
    let adminToken, analystToken, hrToken, userToken;
    let adminEmail = `auto-admin-${Date.now()}@test.local`;
    let analystEmail = `auto-analyst-${Date.now()}@test.local`;
    let hrEmail = `auto-hr-${Date.now()}@test.local`;
    const commonPassword = 'Pass123!';

    beforeAll(async () => {
        process.env.SMTP_HOST = ''; // Disable Email Sending
        await initDb();
        // Ensure Redis logs don't spam (Already handled by env but good to note)
    });

    // 1. Setup & Auth
    describe('1. Setup & Authentication', () => {
        it('should login as RED TEAM Superadmin', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: process.env.DEFAULT_SUPERADMIN_EMAIL || 'root@secureguard.local',
                    password: process.env.DEFAULT_SUPERADMIN_PASSWORD || ''
                });
            expect(res.statusCode).toBe(200);
            expect(res.body.token).toBeDefined();
            superToken = res.body.token;
        });

        it('should create a Test Enterprise Company', async () => {
            const res = await request(app)
                .post('/api/companies')
                .set('Authorization', `Bearer ${superToken}`)
                .send({
                    name: 'Automated Testing Corp',
                    plan: 'ENTERPRISE',
                    alertEmail: 'auto@test.local'
                });

            // Handle duplicate run if name collision, though unlikely with fresh DB in CI
            // If checking existing, we might get 400, but let's assume success flow or fix later
            expect([200, 201]).toContain(res.statusCode);

            const data = res.body.company || res.body;
            companyId = data.id;
            apiKey = data.apiKey || data.api_key;

            expect(companyId).toBeDefined();
            expect(apiKey).toBeDefined();
        });

        it('should create role-based users', async () => {
            const createUser = async (name, email, role) => {
                const res = await request(app)
                    .post('/api/users')
                    .set('Authorization', `Bearer ${superToken}`)
                    .send({ companyId, name, email, role, password: commonPassword });
                expect(res.statusCode).toBe(200);
                return res.body; // usually returns { id, email }
            };

            await createUser('Auto Admin', adminEmail, 'ADMIN');
            await createUser('Auto Analyst', analystEmail, 'ANALYST');
            await createUser('Auto HR', hrEmail, 'HR');
            // User role usually self-registers or created by Admin, let's create one
            await createUser('Auto User', `user-${Date.now()}@test.local`, 'USER');
        });

        it('should login with new users to get tokens', async () => {
            const login = async (email) => {
                const res = await request(app).post('/api/auth/login').send({ email, password: commonPassword });
                expect(res.statusCode).toBe(200);
                return res.body.token;
            };
            adminToken = await login(adminEmail);
            analystToken = await login(analystEmail);
            hrToken = await login(hrEmail);
        });
    });

    // 2. RBAC Verification
    describe('2. RBAC Policies', () => {
        // ADMIN: Full access to users
        it('ADMIN should list users', async () => {
            const res = await request(app).get('/api/users').set('Authorization', `Bearer ${adminToken}`);
            expect(res.statusCode).toBe(200);
        });

        // HR: Can list users AND view reports (PERMISSIVE MODE)
        it('HR should list users AND view reports', async () => {
            const listRes = await request(app).get('/api/users').set('Authorization', `Bearer ${hrToken}`);
            expect(listRes.statusCode).toBe(200);

            const reportRes = await request(app).get('/api/reports/cloud').set('Authorization', `Bearer ${hrToken}`);
            expect(reportRes.statusCode).toBe(200); // PERMISSIVE: HR CAN access reports
        });

        // ANALYST: Can View Reports, NO User Creation
        it('ANALYST should view reports but NOT create users', async () => {
            const reportRes = await request(app).get('/api/reports/cloud').set('Authorization', `Bearer ${analystToken}`);
            expect(reportRes.statusCode).toBe(200);

            const createRes = await request(app)
                .post('/api/users')
                .set('Authorization', `Bearer ${analystToken}`)
                .send({ companyId, name: 'Spy', email: 'spy@test.local', role: 'USER' });
            expect(createRes.statusCode).toBe(403);
        });
    });

    // 3. Telemetry Ingestion (Deep Health)
    describe('3. Telemetry Integration', () => {
        const deviceId = `auto-dev-${Date.now()}`;

        it('should ingest valid agent telemetry', async () => {
            const payload = {
                deviceId,
                companyId,
                hostname: 'ci-runner',
                username: 'ci-user',
                os: 'Linux CI',
                agentVersion: '2.5.0',
                bytesSentTotal: 1000,
                bytesRecvTotal: 1000,
                metrics: { deltaSent: 100, deltaRecv: 100 },
                connections: [] // No connections to avoid Risk Trigger
            };

            const res = await request(app)
                .post('/api/telemetry')
                .set('x-api-key', apiKey)
                .send(payload);

            if (res.statusCode !== 200) {
                console.error('SMTP_HOST:', process.env.SMTP_HOST);
                console.error('Ingest Error:', JSON.stringify(res.body, null, 2));
            }
            expect(res.statusCode).toBe(200);
            expect(res.body).toHaveProperty('riskScore');
        });

        it('should display the device in the dashboard', async () => {
            const res = await request(app)
                .get(`/api/devices?companyId=${companyId}`)
                .set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            const found = res.body.devices.find(d => d.id === deviceId);
            expect(found).toBeDefined();
            expect(found.status).toBe('online');
        });
    });

    // 4. Security Alerts (Red Team)
    describe('4. Security Alerts (Red Team)', () => {
        const victimId = `victim-${Date.now()}`;
        let alertId;

        it('should generate an alert for Anomalous Traffic', async () => {
            const maliciousPayload = {
                deviceId: victimId,
                companyId,
                hostname: 'ceo-laptop',
                username: 'ceo',
                os: 'Windows 11',
                agentVersion: '2.0.0',
                bytesSentTotal: 1024 * 1024 * 600,
                bytesRecvTotal: 0,
                metrics: {
                    deltaSent: 1024 * 1024 * 300, // 300MB spike
                    deltaRecv: 100
                },
                connections: [
                    // Tor Exit Node Simulation
                    { remoteIp: '185.220.101.5', domain: 'bad-site.org', port: 443, bytesSent: 1024 * 1024 * 300, processName: 'exfil.exe', confidence: 0.1 }
                ]
            };

            const res = await request(app)
                .post('/api/telemetry')
                .set('x-api-key', apiKey)
                .send(maliciousPayload);

            expect(res.statusCode).toBe(200);
            expect(res.body.riskScore).toBeGreaterThan(80); // Expect High Risk
            expect(res.body.alertId).toBeDefined();
            alertId = res.body.alertId;
        });

        it('should persist the alert and be viewable by Admin', async () => {
            const res = await request(app)
                .get(`/api/alerts?companyId=${companyId}`)
                .set('Authorization', `Bearer ${adminToken}`);

            expect(res.statusCode).toBe(200);
            const found = res.body.alerts.find(a => a.id === alertId);
            expect(found).toBeDefined();
            expect(found.severity).toMatch(/high|medium/);
        });
    });
});
