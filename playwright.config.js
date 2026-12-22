const { defineConfig, devices } = require('@playwright/test');
// CHROME=/put/do/chrome npx playwright test  → koristi već instalirani Chrome
const launchOptions = process.env.CHROME ? { executablePath: process.env.CHROME } : {};
module.exports = defineConfig({
  testDir: 'tests',
  timeout: 30000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://127.0.0.1:4173', locale: 'hr-HR', timezoneId: 'Europe/Zagreb', trace: 'retain-on-failure', serviceWorkers: 'block', launchOptions },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1360, height: 850 } } },
    { name: 'mobitel', use: { ...devices['Pixel 7'] } },
  ],
  webServer: { command: 'node tests/server.js', url: 'http://127.0.0.1:4173/planner.html', reuseExistingServer: !process.env.CI },
});
