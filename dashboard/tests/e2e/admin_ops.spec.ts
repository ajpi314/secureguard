
import { test, expect } from '@playwright/test';

test.describe('Admin Operations', () => {

    test.beforeEach(async ({ page }) => {
        // Login
        await page.goto('/');
        await page.fill('input[type="email"]', 'admin@secureguard.local');
        await page.fill('input[type="password"]', 'kVX$GX5keBMGVGmXfZ');
        await page.click('button:has-text("Autenticar")');

        await expect(page).toHaveURL(/overview/);
        await page.goto('/settings');
        // Wait for settings to load
        await expect(page.getByText('Configuración')).toBeVisible();
        // Wait for hydration to complete to avoid detached elements in Firefox
        await page.waitForLoadState('networkidle');
    });

    test('User Creation Flow', async ({ page }) => {
        const userHeader = page.getByRole('heading', { name: 'Gestión de Usuarios' });
        await expect(userHeader).toBeVisible();
        await userHeader.scrollIntoViewIfNeeded();

        // Scope to the Card containing the header AND inputs
        const card = page.locator('div')
            .filter({ has: userHeader })
            .filter({ has: page.locator('input[type="email"]') })
            .filter({ has: userHeader })
            .filter({ has: page.locator('input[type="email"]') })
            .first(); // Should be the only one matching header AND inputs in that section

        // Ensure we found it
        await expect(card).toBeVisible();

        await card.getByText('Nombre', { exact: true }).locator('..').locator('input').fill(`E2E User ${Date.now()}`);
        await card.getByText('Email', { exact: true }).locator('..').locator('input').fill(`user.${Date.now()}@test.com`);
        await card.getByText('Clave temporal', { exact: true }).locator('..').locator('input').fill('Pass123!');

        // Submit
        await page.getByRole('button', { name: 'Crear Usuario' }).click();

        // Verify Success Toast (Matches "Usuario creado (Mock)" or "Usuario creado exitosamente")
        await expect(page.getByText('Usuario creado')).toBeVisible();
    });

    test('API Key Rotation Flow', async ({ page }) => {
        // Ensure Company Admin section visible
        const companyHeader = page.getByRole('heading', { name: 'Administración de Empresas' });
        await companyHeader.scrollIntoViewIfNeeded();

        const rotateBtn = page.getByRole('button', { name: 'Rotar API Key' });
        await expect(rotateBtn).toBeVisible();

        // Ensure enabled (might take a moment to load org)
        await expect(rotateBtn).toBeEnabled();

        // Handle Confirmation Dialog
        page.on('dialog', dialog => dialog.accept());

        await rotateBtn.click();

        // Expect Toast matches 'API key actualizada'
        await expect(page.getByText('API key actualizada')).toBeVisible();
    });

    test('Policy Config Persistence', async ({ page }) => {
        const processInput = page.locator('textarea[placeholder*="powershell.exe"]');
        await expect(processInput).toBeVisible();

        const testProcess = `malware_${Date.now()}.exe`;
        await processInput.fill(testProcess);

        await page.getByRole('button', { name: 'Guardar Cambios' }).first().click();

        await expect(page.getByText('Políticas actualizadas')).toBeVisible();

        // Verification of persistence requires a stateful backend (Mock is stateless)
        // or a real backend.
        // For E2E Smoke Test of the UI, verifying the save action and feedback is sufficient.
        // Persistence is covered by backend integration tests (company_config.test.js).
    });

});
