import { test, expect } from '@playwright/test';

test('login flow happy path', async ({ page }) => {
    // 1. Go to Login Page
    await page.goto('/');

    // 2. Check title or text to verify we are on login
    await expect(page).toHaveTitle(/SecureGuard/);

    // 3. Fill Credentials (mock credentials for dev)
    await page.fill('input[type="email"]', 'admin@secureguard.local');
    await page.fill('input[type="password"]', 'kVX$GX5keBMGVGmXfZ');

    // 4. Click Login
    await page.click('button[type="submit"]');

    // 5. Verify Redirect to Dashboard
    // The URL should switch to /overview or similar
    // 5. Verify Redirect to Dashboard
    // The URL should switch to /overview or similar
    await page.waitForURL(/overview/, { timeout: 20000 });

    // 6. Verify Dashboard Content (Spanish)
    // Translation key 'networkTraffic' = "Tráfico de Red (Total)"
    // Use first() to avoid ambiguity if multiple elements match or hydration causes re-render
    await expect(page.getByText('Tráfico de Red (Total)').first()).toBeVisible({ timeout: 20000 });
});
