
import { test, expect } from '@playwright/test';

test.describe('Resilience & Edge Cases', () => {

    test('Invalid Credentials Handling', async ({ page }) => {
        // This tests the Error Toast mechanism in the critical Login path
        await page.goto('/');
        // Ensure logged out
        await page.evaluate(() => localStorage.clear());
        await page.reload();

        await page.fill('input[type="email"]', 'admin@secureguard.local');
        // Use 'wrong' to trigger the specific mock failure
        await page.fill('input[type="password"]', 'wrong');
        await page.click('button:has-text("Autenticar")');

        // Expect Error Toast
        await expect(page.getByText(/Credenciales inválidas/)).toBeVisible({ timeout: 5000 });
    });

    test('User Role Verification', async ({ page }) => {
        // Clear session
        await page.goto('/');
        await page.evaluate(() => localStorage.clear());
        await page.reload();

        // Login as Standard User (Sarah) - In this case using HR or Analyst
        await page.fill('input[type="email"]', 'hr@secureguard.local');
        // Give WebKit time to hydrate the form/state completely
        await page.waitForTimeout(1000);
        await page.fill('input[type="password"]', 'Z7dV%2mre$5ufKf3t_'); // Correct pass

        // God Tier Interactions: Ensure submission on all browsers (WebKit is picky)
        await page.press('input[type="password"]', 'Enter');
        await page.click('button:has-text("Autenticar")', { force: true });

        // WebKit requires explicit wait for client-side routing
        await expect(page).toHaveURL(/overview/, { timeout: 20000 });
        await expect(page.getByText('Resumen (MVP)')).toBeVisible({ timeout: 20000 });

        // Go to Settings
        await page.goto('/settings');

        // Verify "Configuración" header is visible (Page loaded)
        await expect(page.getByRole('heading', { name: 'Configuración' })).toBeVisible({ timeout: 10000 });

        // Verify Admin Sections are MISSING
        // "Administración de Empresas" should NOT be visible
        await expect(page.getByText('Administración de Empresas')).not.toBeVisible();
        // "Gestión de Usuarios" should NOT be visible
        await expect(page.getByText('Gestión de Usuarios')).not.toBeVisible();
    });

});
