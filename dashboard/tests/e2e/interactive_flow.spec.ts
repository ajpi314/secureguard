
import { test, expect } from '@playwright/test';

const BASE_URL = 'http://localhost:5173';

test.describe('Interactive Alert Flow', () => {
    test.beforeEach(async ({ page }) => {
        // Login as SuperAdmin
        await page.goto(`${BASE_URL}/login`);
        await page.fill('input[type="email"]', 'admin@secureguard.local');
        await page.fill('input[type="password"]', 'kVX$GX5keBMGVGmXfZ');
        await page.click('button[type="submit"]');
        await expect(page).toHaveURL(`${BASE_URL}/overview`);
    });

    test('should allow navigating to Alerts and viewing details', async ({ page }) => {
        // Navigate to Alerts
        await page.click('text=Alertas'); // Sidebar link
        await expect(page).toHaveURL(`${BASE_URL}/alerts`);

        // Check if alerts exist (we seeded them in previous steps)
        // We wait for the table rows
        const rows = page.locator('table tbody tr');
        await expect(rows.first()).toBeVisible({ timeout: 10000 });

        const count = await rows.count();
        console.log(`Found ${count} alerts via E2E`);
        expect(count).toBeGreaterThan(0);

        // Click on the first alert to see details (if applicable) OR verify status badge
        const firstStatus = rows.first().locator('span').first(); // Badge usually first span
        await expect(firstStatus).toBeVisible();
    });
});
