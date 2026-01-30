import { test, expect } from '@playwright/test';

test.describe('Alerts Page', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/login');
        await page.fill('input[type="email"]', 'admin@secureguard.local');
        await page.fill('input[type="password"]', 'kVX$GX5keBMGVGmXfZ');
        await page.click('button[type="submit"]');
        await page.goto('/alerts');
    });

    test('should load alerts list', async ({ page }) => {
        await expect(page).toHaveURL('/alerts');
        // Check for the presence of the alert table or list container
        // Using a more generic selector that is likely to exist
        await expect(page.locator('h1:has-text("Alertas")')).toBeVisible();

        // Wait for potential data loading
        // Wait for potential data loading
        await page.waitForLoadState('networkidle');

        const grid = page.locator('div.grid');
        await expect(grid.first()).toBeVisible();
    });

    test('should show filter options', async ({ page }) => {
        // Verify filter buttons exist
        const filterContainer = page.locator('div.flex.gap-2');
        await expect(filterContainer.first()).toBeVisible();
    });
});
