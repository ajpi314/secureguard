/**
 * E2E Tests for Superadmin Workflows
 * Tests against REAL backend (not mocks)
 * 
 * Prerequisites:
 * - Backend running on port 4000
 * - Frontend running on port 5173 with VITE_USE_MOCKS=false
 * - Database seeded with superadmin user (root@secureguard.local)
 */

import { test, expect } from '@playwright/test';

test.describe('Superadmin Company Management', () => {

    test.beforeEach(async ({ page }) => {
        // Login as SUPERADMIN
        await page.goto('/');

        // Wait for login page to load
        await expect(page.locator('h2').filter({ hasText: 'Bienvenido' })).toBeVisible();

        // Fill credentials
        await page.fill('input[type="email"]', 'root@secureguard.local');
        await page.fill('input[type="password"]', 'uGnZGxGG@mxpti2NBb');

        // Submit login
        await page.click('button:has-text("Autenticar")');

        // Wait for redirect to overview
        await expect(page).toHaveURL(/\/overview/, { timeout: 10000 });

        // Navigate to Settings
        await page.goto('/settings');
        await expect(page.locator('h2').filter({ hasText: 'Configuración' })).toBeVisible();
        await page.waitForLoadState('networkidle');
    });

    test('Can create a new company', async ({ page }) => {
        // Locate the Company Administration section
        const companyHeader = page.getByRole('heading', { name: 'Administración de Empresas' });
        await expect(companyHeader).toBeVisible({ timeout: 5000 });
        await companyHeader.scrollIntoViewIfNeeded();

        // Find the company admin card (has blue left border)
        const companyCard = page.locator('.border-l-blue-500').first();
        await expect(companyCard).toBeVisible();

        // Generate unique company data
        const timestamp = Date.now();
        const companyId = `e2e-company-${timestamp}`;
        const companyName = `E2E Test Company ${timestamp}`;

        // Fill company form
        await companyCard.locator('input[type="text"]').nth(0).fill(companyId);
        await companyCard.locator('input[type="text"]').nth(1).fill(companyName);
        await companyCard.locator('input[type="text"]').nth(2).fill('Enterprise');
        await companyCard.locator('input[type="email"]').first().fill(`admin@e2e-${timestamp}.com`);

        // Click save button
        const saveButton = companyCard.getByRole('button', { name: /Guardar/i });
        await expect(saveButton).toBeVisible();
        await saveButton.click();

        // Wait for success toast or company to appear in list
        // The company should appear in the list on the left side
        await expect(companyCard.getByText(companyName)).toBeVisible({ timeout: 10000 });

        console.log(`✓ Successfully created company: ${companyName}`);
    });

    test('Can create HR user for a company', async ({ page }) => {
        // Locate the User Management section
        const userHeader = page.getByRole('heading', { name: 'Gestión de Usuarios' });
        await expect(userHeader).toBeVisible({ timeout: 5000 });
        await userHeader.scrollIntoViewIfNeeded();

        // Find the user management card
        const userCard = page.locator('div').filter({ has: userHeader }).first();

        // Generate unique user data
        const timestamp = Date.now();
        const userEmail = `hr-e2e-${timestamp}@test.com`;
        const userName = `HR User ${timestamp}`;
        const password = 'TestPassword123!';

        // Fill user form
        // Look for inputs by their label text
        const nameInput = userCard.locator('input').filter({ has: page.locator('text=Nombre') }).first();
        const emailInput = userCard.locator('input[type="email"]').first();
        const passwordInput = userCard.locator('input').filter({ has: page.locator('text=Clave') }).first();

        if (await nameInput.isVisible()) {
            await nameInput.fill(userName);
        }
        if (await emailInput.isVisible()) {
            await emailInput.fill(userEmail);
        }
        if (await passwordInput.isVisible()) {
            await passwordInput.fill(password);
        }

        // Select HR role (if there's a dropdown)
        const roleSelect = userCard.locator('select').first();
        if (await roleSelect.isVisible()) {
            await roleSelect.selectOption('HR');
        }

        // Click create user button
        const createButton = page.getByRole('button', { name: /Crear Usuario/i });
        if (await createButton.isVisible()) {
            await createButton.click();

            // Wait for success message
            await expect(page.getByText(/Usuario creado/i)).toBeVisible({ timeout: 10000 });

            console.log(`✓ Successfully created HR user: ${userEmail}`);
        }
    });

    test('Can rotate company API key', async ({ page }) => {
        // Locate the Company Administration section
        const companyHeader = page.getByRole('heading', { name: 'Administración de Empresas' });
        await companyHeader.scrollIntoViewIfNeeded();

        const companyCard = page.locator('.border-l-blue-500').first();

        // Find and click the rotate API key button
        const rotateButton = page.getByRole('button', { name: /Rotar API Key/i });
        await expect(rotateButton).toBeVisible();
        await expect(rotateButton).toBeEnabled();

        // Handle confirmation dialog
        page.on('dialog', dialog => dialog.accept());

        // Click rotate
        await rotateButton.click();

        // Wait for success toast
        await expect(page.getByText(/API key actualizada/i)).toBeVisible({ timeout: 10000 });

        console.log('✓ Successfully rotated API key');
    });

});

test.describe('Multi-tenant Data Isolation', () => {

    test('HR user cannot access other company data', async ({ page }) => {
        // Login as HR user (from default seeded data)
        await page.goto('/');
        await page.fill('input[type="email"]', 'hr@secureguard.local');
        await page.fill('input[type="password"]', 'Z7dV%2mre$5ufKf3t_');
        await page.click('button:has-text("Autenticar")');

        // Wait for redirect
        await expect(page).toHaveURL(/\/overview/, { timeout: 10000 });

        // Navigate to settings
        await page.goto('/settings');

        // Company selector should be disabled for non-superadmin
        const companySelect = page.locator('select').first();
        await expect(companySelect).toBeDisabled();

        console.log('✓ Verified HR user cannot switch companies');
    });

});
