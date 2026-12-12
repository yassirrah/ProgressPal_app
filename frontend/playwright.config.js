import { defineConfig } from '@playwright/test';

// Browser tests run against a real backend (Postgres + Spring Boot) and the Vite dev server.
// Locally: start Postgres and the backend jar (see e2e/README.md), then `npm run e2e`.
// In CI the `e2e` job starts both before running this.
const WEB_PORT = process.env.E2E_WEB_PORT || '5174';
const API_URL = process.env.E2E_API_URL || 'http://localhost:8080/api';

export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    viewport: { width: 1400, height: 1000 },
    trace: 'off',
    screenshot: 'only-on-failure',
    launchOptions: process.env.E2E_CHROMIUM_PATH
      ? { executablePath: process.env.E2E_CHROMIUM_PATH, args: ['--no-sandbox'] }
      : {},
  },
  webServer: {
    command: `npx vite --port ${WEB_PORT} --strictPort`,
    url: `http://localhost:${WEB_PORT}`,
    reuseExistingServer: !process.env.CI,
    env: { VITE_API_URL: API_URL },
    timeout: 60_000,
  },
});
