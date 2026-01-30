
import { test, expect } from '@playwright/test';

test.describe('Basic Login Test', () => {

    test('Can login successfully', async ({ page }) => {
        console.log('Navigating to /');
        await page.goto('/');

        console.log('Filling credentials...');
        await page.fill('input[type="email"]', 'admin@techsolutions.com');
        await page.fill('input[type="password"]', 'admin123');

        console.log('Clicking Autenticar...');
        await page.click('button:has-text("Autenticar")');

        // Wait for navigation
        console.log('Waiting for navigation...');
        await page.waitForLoadState('networkidle', { timeout: 15000 });

        console.log('Current URL:', page.url());

        // Check if we're no longer on login page
        const isOnLogin = await page.locator('h2:has-text("Bienvenido")').isVisible().catch(() => false);
        console.log('Still on login?:', isOnLogin);

        if (isOnLogin) {
            // Check for error message
            const bodyText = await page.textContent('body');
            console.log('Body text:', bodyText);
            throw new Error('Still on login page after submit');
        }

        // Should be redirected to /overview
        await expect(page).toHaveURL(/\/overview/, { timeout: 5000 });
        console.log('Successfully redirected to overview');
    });

});
