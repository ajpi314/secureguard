
import { test, expect } from '@playwright/test';

test.describe('Superadmin Workflows', () => {

    test.beforeEach(async ({ page }) => {
        console.log('Navigating to /');
        await page.goto('/');

        console.log('Filling credentials...');
        // Using mock credentials from LoginScreen.tsx line 62
        await page.fill('input[type="email"]', 'admin@cyberdyne.com');
        await page.fill('input[type="password"]', 'admin123');

        console.log('Clicking Autenticar...');
        await page.click('button:has-text("Autenticar")');

        console.log('Waiting for URL overview...');
        try {
            await expect(page).toHaveURL(/\/overview/, { timeout: 10000 });
            console.log('Redirected to overview success');
        } catch (e) {
            console.log('Failed URL check. Current URL:', page.url());
            // Take screenshot if possible
            // await page.screenshot({ path: 'failure-login.png' });
            throw e;
        }

        console.log('Navigating to Settings...');
        await page.goto('/settings');

        // Wait for title
        console.log('Waiting for Configuración header...');
        await expect(page.locator('h2').filter({ hasText: 'Configuración' })).toBeVisible();
        console.log('Settings Loaded');
        await page.waitForLoadState('networkidle');
    });

    test('Create new Company', async ({ page }) => {
        console.log('Starting Create new Company test');
        // 1. Locate Company Admin Card
        const companyHeader = page.getByRole('heading', { name: 'Administración de Empresas' });
        await companyHeader.scrollIntoViewIfNeeded();
        await expect(companyHeader).toBeVisible();
        console.log('Company Admin header found');

        // Scope to the card
        const card = page.locator('.border-l-blue-500');
        await expect(card).toBeVisible();
        console.log('Card found');

        // 2. Click "Reset/New" button to clear form
        const resetBtn = card.locator('button.bg-slate-100');
        await resetBtn.click();
        console.log('Clicked Reset button');

        // 3. Fill Form
        const newOrgId = `e2e-org-${Date.now()}`;
        const newOrgName = `E2E Corp ${Date.now()}`;

        console.log(`Creating org: ${newOrgId}`);

        // Inputs: ID, Name, Plan, Email, Webhook
        const inputs = card.locator('input[type="text"], input[type="email"]');

        // Input 0: ID
        await inputs.nth(0).fill(newOrgId);
        // Input 1: Name
        await inputs.nth(1).fill(newOrgName);
        // Input 2: Plan
        await inputs.nth(2).fill('Enterprise');
        // Input 3: Email
        await inputs.nth(3).fill('admin@e2ecorp.local');

        console.log('Filled inputs');

        // 4. Save
        // Settings.tsx line 792: {t('companySave')} -> likely "Guardar Empresa"
        // Try precise locator based on button style if text fails, or relaxed text
        const saveBtn = card.getByRole('button', { name: 'Guardar Empresa' }).or(card.getByRole('button', { name: 'Guardar' }));
        await saveBtn.click();
        console.log('Clicked Save');

        // 5. Verify Success
        // Wait for list update or toast
        // If toast doesn't appear, check for list
        await expect(card.getByText(newOrgName)).toBeVisible({ timeout: 10000 });
        console.log('Found new org in list');
    });

});
