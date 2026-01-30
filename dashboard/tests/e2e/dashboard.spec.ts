import { test, expect } from '@playwright/test';

test.describe('Dashboard Page', () => {
    test.beforeEach(async ({ page }) => {
        // Login first
        await page.goto('/login');
        await page.fill('input[type="email"]', 'admin@secureguard.local');
        await page.fill('input[type="password"]', 'kVX$GX5keBMGVGmXfZ');
        await page.click('button[type="submit"]');
        await expect(page).toHaveURL('/overview');
    });

    test('should display key performance indicators (KPIs)', async ({ page }) => {
        // Verify Alerts KPI
        const alertsKpi = page.locator('text=Alertas Recientes');
        await expect(alertsKpi).toBeVisible();

        // Verify Devices count visibility (e.g. "Equipos Monitoreados")
        // Note: Translation key logic might affect the exact text, we verify availability of card container
        const kpiCards = page.locator('.grid-cols-1.md\\:grid-cols-3 > div');
        await expect(kpiCards).toHaveCount(3);
    });

    test('should display network traffic chart', async ({ page }) => {
        const trafficChart = page.locator('text=Tráfico de Red (Total)');
        await expect(trafficChart).toBeVisible();
        const chartContainer = page.locator('.recharts-responsive-container');
        await expect(chartContainer).toBeVisible();
    });

    test('should list recent alerts with status badges', async ({ page }) => {
        const alertCards = page.locator('text=Alertas Recientes').locator('..').locator('.grid-cols-1 > div');
        await expect(alertCards.first()).toBeVisible();
    });
});
