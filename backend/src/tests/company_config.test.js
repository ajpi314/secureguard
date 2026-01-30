import { describe, it, expect, beforeAll, jest } from '@jest/globals';
import request from 'supertest';

// Variables
let app;
let initDb;
let dbAll;

jest.setTimeout(30000);

describe('Company Configuration & Audit Integration', () => {
    let superToken;
    let companyId;
    let apiKey;

    beforeAll(async () => {
        // Isolation
        process.env.DB_PROVIDER = 'sqlite';
        process.env.DB_PATH = ':memory:';
        process.env.NODE_ENV = 'test';
        process.env.JWT_SECRET = 'test-secret';
        process.env.DEFAULT_SUPERADMIN_PASSWORD = 'TestPassword123!';
        process.env.SMTP_HOST = '';

        // Dynamic Imports with Cache Busting to ensure fresh DB instance
        const bust = `?t=${Date.now()}`;
        const appModule = await import(`../app.js${bust}`);
        app = appModule.default;

        const initDbModule = await import(`../config/initDb.js${bust}`);
        initDb = initDbModule.initDb;

        const dbModule = await import(`../config/db.js${bust}`);
        dbAll = dbModule.dbAll;

        await initDb();
    });

    // 1. Setup & Auth
    describe('1. Setup & Authentication', () => {
        it('should login as Superadmin', async () => {
            const res = await request(app)
                .post('/api/auth/login')
                .send({
                    email: process.env.DEFAULT_SUPERADMIN_EMAIL || 'root@secureguard.local',
                    password: process.env.DEFAULT_SUPERADMIN_PASSWORD || ''
                });
            expect(res.statusCode).toBe(200);
            superToken = res.body.token;
        });

        it('should create a Test Company', async () => {
            const res = await request(app)
                .post('/api/companies')
                .set('Authorization', `Bearer ${superToken}`)
                .send({
                    name: 'Config Test Corp',
                    plan: 'ENTERPRISE',
                    alertEmail: 'config@test.local'
                });

            expect([200, 201]).toContain(res.statusCode);
            const data = res.body.company || res.body;
            companyId = data.id;
            apiKey = data.apiKey;
        });
    });

    // 2. Teams Configuration
    describe('2. Teams Webhook Configuration', () => {
        it('should update Teams Webhook settings', async () => {
            const res = await request(app)
                .post('/api/companies')
                .set('Authorization', `Bearer ${superToken}`)
                .send({
                    id: companyId,
                    name: 'Config Test Corp (Teams)',
                    plan: 'ENTERPRISE',
                    webhookUrl: 'https://outlook.office.com/webhook/test-uuid',
                    webhookType: 'teams'
                });

            if (res.statusCode !== 200) throw new Error('Update Failed: ' + res.statusCode + ' ' + JSON.stringify(res.body));
            expect(res.statusCode).toBe(200);
            const updated = res.body.company;
            expect(updated.name).toBe('Config Test Corp (Teams)');
            expect(updated.webhookUrl).toBe('https://outlook.office.com/webhook/test-uuid');
            expect(updated.webhookType).toBe('teams');
        });

        it('should create an audit log for Teams update', async () => {
            const res = await request(app)
                .get(`/api/audit?companyId=${companyId}`)
                .set('Authorization', `Bearer ${superToken}`);

            expect(res.statusCode).toBe(200);
            const logs = res.body.logs;
            const upsertLog = logs.find(l => l.action === 'company_upsert' && l.metadata_json.includes('teams'));
            expect(upsertLog).toBeDefined();
        });
    });

    // 3. Automated Reports Configuration
    describe('3. Automated Reports Configuration', () => {
        it('should update Report settings', async () => {
            const res = await request(app)
                .put(`/api/companies/${companyId}/reports`)
                .set('Authorization', `Bearer ${superToken}`)
                .send({
                    frequency: 'weekly',
                    recipients: 'manager@test.local, ciso@test.local'
                });

            expect(res.statusCode).toBe(200);
        });

        it('should persist report settings', async () => {
            const res = await request(app)
                .get('/api/companies')
                .query({ companyId })
                .set('Authorization', `Bearer ${superToken}`);

            expect(res.statusCode).toBe(200);
            const company = res.body.companies.find(c => c.id === companyId);
            expect(company.reportFrequency).toBe('weekly');
            expect(company.reportRecipients).toBe('manager@test.local, ciso@test.local');
        });

        it('should create an audit log for Reports update', async () => {
            const res = await request(app)
                .get(`/api/audit?companyId=${companyId}`)
                .set('Authorization', `Bearer ${superToken}`);

            expect(res.statusCode).toBe(200);
            const logs = res.body.logs;
            const reportLog = logs.find(l => l.action === 'company_update_reports');
            expect(reportLog).toBeDefined();
            expect(reportLog.metadata_json).toContain('weekly');
        });
    });
});
