import { defineConfig, devices } from '@playwright/test';

// Browser tests. Every port and the database file come from the environment, so
// Bolts built in parallel never share a port or a database (project rules).
const e2ePort = Number(process.env.E2E_PORT ?? '3100');
const e2eDbFile = process.env.E2E_DB_FILE ?? 'test-results/e2e-db/table-order.db';

export default defineConfig({
  testDir: 'e2e',
  outputDir: 'test-results/playwright-artifacts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: [['list'], ['json', { outputFile: 'test-results/e2e.json' }]],
  use: {
    baseURL: `http://127.0.0.1:${e2ePort}`,
    trace: 'retain-on-failure',
  },
  projects: [
    // Chromium only in U1. Chrome and WebKit are added at Build and Test; Firefox is never installed.
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'node scripts/e2e-server.mjs',
    url: `http://127.0.0.1:${e2ePort}/api/tables`,
    reuseExistingServer: false,
    timeout: 120_000,
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      E2E_PORT: String(e2ePort),
      E2E_DB_FILE: e2eDbFile,
      ENABLE_TEST_HOOKS: '1',
    },
  },
});
