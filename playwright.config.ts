import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './e2e',
    fullyParallel: true,
    forbidOnly: !!process.env.CI,
    retries: process.env.CI ? 2 : 0,
    workers: process.env.CI ? 1 : undefined,
    reporter: 'html',
    timeout: 60000,

    use: {
        baseURL: 'http://localhost:3456',
        trace: 'on-first-retry',
        screenshot: 'only-on-failure'
    },

    projects: [
        {
            name: 'chromium',
            use: { ...devices['Desktop Chrome'] }
        }
    ],

    // Start Vite dev server before running tests
    webServer: {
        command: 'npm run dev -- --port 3456',
        url: 'http://localhost:3456',
        reuseExistingServer: !process.env.CI,
        timeout: 60000
    }
});
