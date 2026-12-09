// Shared test helper (contract C6), owned by U1. Later Units use it as it is.
import { randomInt } from 'node:crypto';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadConfig, projectRoot, type AppConfig } from '../../server/config.ts';
import { createApp, type CreatedApp } from '../../server/app.ts';
import { startServer } from '../../server/server.ts';

/** Deletes a database file with its WAL side files, so the next open starts fresh. */
export function resetDb(dbFile: string): void {
  for (const suffix of ['', '-wal', '-shm']) rmSync(dbFile + suffix, { force: true });
}

/** A database path under test-results/db/, unique per test file and name. */
export function testDbFile(name: string): string {
  return resolve(projectRoot, 'test-results', 'db', `${name}-${process.pid}.db`);
}

// v2 (U5, BR1.2): the staff PIN of every test server. When the run sets none, a random one is made here,
// once per test process, and kept only in this process's environment, so it never appears in a file.
if (!process.env.STAFF_PIN) process.env.STAFF_PIN = String(randomInt(0, 1_000_000)).padStart(6, '0');

export function testConfig(overrides: Partial<AppConfig> & { dbFile: string }): AppConfig {
  return { ...loadConfig({}), enableTestHooks: true, port: 0, staffPin: process.env.STAFF_PIN, ...overrides };
}

/** Starts the real server on `port` (0 picks a free one) with its own database file. */
export async function startTestServer(options: {
  port?: number;
  dbFile: string;
  enableTestHooks?: boolean;
  distDir?: string;
}): Promise<{ baseUrl: string; stop: () => Promise<void>; created: CreatedApp }> {
  const config = testConfig({
    dbFile: options.dbFile,
    port: options.port ?? 0,
    enableTestHooks: options.enableTestHooks ?? true,
    ...(options.distDir ? { distDir: options.distDir } : {}),
  });
  const running = await startServer(config, '127.0.0.1');
  return { baseUrl: running.url.replace('localhost', '127.0.0.1'), stop: running.stop, created: running.created };
}

/** An in-process app for Supertest, with its own database file. */
export async function createTestApp(options: { dbFile: string; enableTestHooks?: boolean; distDir?: string }): Promise<CreatedApp> {
  return createApp(
    testConfig({
      dbFile: options.dbFile,
      enableTestHooks: options.enableTestHooks ?? true,
      ...(options.distDir ? { distDir: options.distDir } : {}),
    }),
  );
}
