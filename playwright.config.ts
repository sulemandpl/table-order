import { defineConfig, devices } from '@playwright/test';

// Browser tests. Every port and the database file come from the environment, so
// Bolts built in parallel never share a port or a database (project rules).
const e2ePort = Number(process.env.E2E_PORT ?? '3100');
const e2eDbFile = process.env.E2E_DB_FILE ?? 'test-results/e2e-db/table-order.db';

const BROWSERS = {
  chromium: { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  chrome: { name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } },
  webkit: { name: 'webkit', use: { ...devices['Desktop Safari'] } },
} as const;

/** The browser projects named in a comma-separated list; an unknown name fails at once rather than being skipped. */
function browserProjects(list: string) {
  return list
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => {
      const project = BROWSERS[name as keyof typeof BROWSERS];
      if (!project) throw new Error(`E2E_BROWSERS: unknown browser "${name}" (use chromium, chrome or webkit)`);
      return project;
    });
}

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
  // Chromium runs by default (`npm run test:e2e`). Build and Test also checks the installed Google Chrome and
  // WebKit (Safari's engine): set E2E_BROWSERS, for example E2E_BROWSERS=chromium,chrome,webkit.
  // Firefox is never installed or tested (project rules).
  projects: browserProjects(process.env.E2E_BROWSERS ?? 'chromium'),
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
