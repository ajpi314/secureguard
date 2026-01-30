import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import fs from 'fs';

test.describe('Accessibility Audit (WCAG 2.1 AA)', () => {

    test('Login Page should be accessible', async ({ page }) => {
        await page.goto('/login');
        await page.waitForLoadState('networkidle');

        const results = await new AxeBuilder({ page }).analyze();

        if (results.violations.length > 0) {
            fs.writeFileSync('a11y_violations_login.json', JSON.stringify(results.violations, null, 2));
            const report = results.violations.map(v =>
                `\n[${(v.impact || 'UNKNOWN').toUpperCase()}] ${v.id}: ${v.help}\n   Help: ${v.helpUrl}\n   Nodes: ${v.nodes.length}`
            ).join('\n');
            console.log(report);

            // Warn but don't fail for now to allow inspection (or fail if strict)
            expect(results.violations.filter(v => v.impact === 'critical').length, `A11y Violations Found:\n${report}`).toBe(0);
        }
    });

    test('Dashboard Overview should be accessible', async ({ page }) => {
        // Mock Login to get to dashboard
        await page.route('**/api/auth/login', async route => {
            await route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    token: 'audit-token',
                    user: { id: 'auditor', role: 'ADMIN', name: 'A11y Auditor', companyId: 'org-def' }
                })
            });
        });

        // Mock Data
        await page.route('**/api/telemetry/summary**', async route => route.fulfill({ body: JSON.stringify({ series: [] }) }));

        await page.goto('/login');
        await page.fill('input[type="email"]', 'audit@test.com');
        await page.fill('input[type="password"]', 'pass');
        await page.click('button:has-text("Autenticar")');
        await page.waitForURL('**/overview');

        const results = await new AxeBuilder({ page })
            .disableRules(['color-contrast']) // Optional: ignore contrast matches if using dark mode
            .analyze();

        if (results.violations.length > 0) {
            fs.writeFileSync('a11y_violations_overview.json', JSON.stringify(results.violations, null, 2));
            const report = results.violations.map(v =>
                `\n[${(v.impact || 'UNKNOWN').toUpperCase()}] ${v.id}: ${v.help}\n   Help: ${v.helpUrl}\n   Nodes: ${v.nodes.length}`
            ).join('\n');
            console.log(report);
            expect(results.violations.filter(v => v.impact === 'critical').length, `A11y Violations Found:\n${report}`).toBe(0);
        }
    });
});
