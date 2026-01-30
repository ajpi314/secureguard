
import { test, expect } from '@playwright/test';

test.describe('Visual Regression Tests (Stabilized)', () => {

    test.beforeEach(async ({ page }) => {
        // Freeze time to ensure charts/dates render identically every run
        await page.clock.install({ time: new Date('2025-01-01T12:00:00Z') });

        // Mock Auth User to standard Admin
        await page.route('/api/auth/me', async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    id: 'admin-123',
                    email: 'admin@secureguard.com',
                    role: 'ADMIN',
                    companyId: 'org-default'
                })
            });
        });

        // Mock Telemetry Summary for Dashboard
        await page.route('/api/telemetry/summary?**', async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    series: [
                        { ts: 1735732800000, sent: 1000, recv: 2000, total: 3000 },
                        { ts: 1735732860000, sent: 1500, recv: 2500, total: 4000 },
                        { ts: 1735732920000, sent: 1200, recv: 2200, total: 3400 }
                    ]
                })
            });
        });
    });

    test('Login Page - Visual Check', async ({ page }) => {
        await page.goto('/login');
        // Wait for fonts/styles
        await page.waitForLoadState('networkidle');
        await expect(page).toHaveScreenshot('login-page.png', { maxDiffPixels: 100 });
    });

    test('Dashboard Overview - Visual Check', async ({ page }) => {
        // Bypass login UI flow by forcing a "logged in" state if possible, 
        // or just use the UI flow but relying on the backend mocks to handle the "real" auth check if it calls /me
        // For simplicity in this E2E, we'll do the UI login but the /api/auth/login response could also be mocked
        // to speed this up. Let's stick to UI flow but mocking the data needed *after* login.

        // Mock Login Endpoint to pass instantly
        await page.route('/api/auth/login', async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    token: 'fake-jwt-token',
                    user: {
                        id: 'admin-123',
                        email: 'admin@secureguard.com',
                        name: 'Admin User',
                        role: 'ADMIN',
                        companyId: 'org-default'
                    }
                })
            });
        });

        await page.goto('/login');
        await page.fill('input[type="email"]', 'admin@secureguard.local');
        await page.fill('input[type="password"]', 'kVX$GX5keBMGVGmXfZ');
        await page.click('button:has-text("Autenticar")');

        // Should nav to /overview
        await page.waitForURL('**/overview');
        await page.waitForSelector('text=Resumen (MVP)');

        // Wait for the mocked chart to render
        await page.waitForTimeout(1000);

        // Take snapshot
        await expect(page).toHaveScreenshot('dashboard-overview.png', { maxDiffPixels: 200 });
    });

    test('Settings Page - Visual Check', async ({ page }) => {
        // Mock Login
        await page.route('/api/auth/login', async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    token: 'fake-jwt-token',
                    user: {
                        id: 'admin-123',
                        email: 'admin@secureguard.com',
                        name: 'Admin User',
                        role: 'ADMIN',
                        companyId: 'org-default'
                    }
                })
            });
        });

        await page.goto('/login');
        await page.fill('input[type="email"]', 'admin@secureguard.local');
        await page.fill('input[type="password"]', 'kVX$GX5keBMGVGmXfZ');
        await page.click('button:has-text("Autenticar")');

        await page.waitForURL('**/overview');
        await page.click('text=Configuración');

        await page.waitForURL('/settings');
        await page.waitForSelector('text=Configuración del Sistema');
        await page.waitForTimeout(500);

        await expect(page).toHaveScreenshot('settings-page.png', { maxDiffPixels: 200 });
    });

});
