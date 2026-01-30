import { defineConfig, devices } from '@playwright/test';

// Tests against real backend (not mocks)
export default defineConfig({
    testDir: './tests/e2e',
    fullyParallel: false, // Run sequentially to avoid conflicts
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: 1, // Single worker for real backend tests
    reporter: 'html',
    use: {
        baseURL: 'http://localhost:5173',
        trace: 'on-first-retry',
        video: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] },
        },
    ],
    webServer: {
        command: 'npm run dev',
        url: 'http://127.0.0.1:5173',
        reuseExistingServer: true,
        env: {
            VITE_USE_MOCKS: 'false', // Use real backend!
        },
    },
});
