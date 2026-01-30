import { test, expect } from '@playwright/test';

test.describe('Devices Page', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/login');
        await page.fill('input[type="email"]', 'admin@secureguard.local');
        await page.fill('input[type="password"]', 'kVX$GX5keBMGVGmXfZ');
        await page.click('button[type="submit"]');
        await page.goto('/devices');
        await page.waitForLoadState('networkidle');
    });

    test('should load device list', async ({ page }) => {
        await expect(page).toHaveURL('/devices');
        const deviceRows = page.locator('table tbody tr');
        await expect(deviceRows.first()).toBeVisible();
    });

    test('should allow searching for a device', async ({ page }) => {
        // Ensure data is loaded first
        await expect(page.locator('table tbody tr').first()).toBeVisible({ timeout: 15000 });

        const searchInput = page.locator('input[placeholder*="Buscar"]');
        await expect(searchInput).toBeVisible();
        await searchInput.fill('WS-001');
        // Wait for debounce/filtering
        await page.waitForTimeout(500);
        const cell = page.locator('text=WS-001');
        await expect(cell).toBeVisible();
    });

});
