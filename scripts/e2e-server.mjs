// Starts the app for the browser tests: a fresh database, an up-to-date build, the test hooks on,
// listening on E2E_PORT (default 3100). Never touches PORT or the app's own DB_FILE.
import { spawn } from 'node:child_process';
import { rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildIfNeeded, projectRoot } from './build-if-needed.mjs';

const e2ePort = process.env.E2E_PORT ?? '3100';
const dbFile = resolve(projectRoot, process.env.E2E_DB_FILE ?? 'test-results/e2e-db/table-order.db');

for (const suffix of ['', '-wal', '-shm']) {
  rmSync(dbFile + suffix, { force: true });
}

try {
  buildIfNeeded(projectRoot);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const tsxCli = join(projectRoot, 'node_modules', 'tsx', 'dist', 'cli.mjs');
const child = spawn(
  process.execPath,
  ['--disable-warning=ExperimentalWarning', tsxCli, join(projectRoot, 'server', 'main.ts')],
  {
    cwd: projectRoot,
    stdio: 'inherit',
    // v2: STAFF_PIN comes from playwright.config.ts through the environment and is passed on as it is (BR1.2).
    env: {
      ...process.env,
      PORT: e2ePort,
      DB_FILE: dbFile,
      ENABLE_TEST_HOOKS: process.env.ENABLE_TEST_HOOKS ?? '1',
      STAFF_PIN: process.env.STAFF_PIN ?? '',
    },
  },
);

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
child.on('exit', (code, signal) => {
  process.exit(code ?? (signal ? 1 : 0));
});
