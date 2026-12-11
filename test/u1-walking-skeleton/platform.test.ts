// Platform: settings, the test hook switch, serving from a dot-folder, durability, mounting, errors
// (BR5.1, BR5.3, BR5.4, BR5.6, BR5.7, BR5.8).
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { ConfigError, loadConfig, projectRoot } from '../../server/config.ts';
import type { AddressInfo } from 'node:net';
import { createApp, loadComponents } from '../../server/app.ts';
import { startServer } from '../../server/server.ts';
import { createTestApp, resetDb, startTestServer, testConfig, testDbFile } from '../helpers/server.ts';
import { staffCookie } from '../helpers/staff.ts';
import { placement } from './fixtures.ts';

const scratch = resolve(projectRoot, 'test-results', 'u1-platform');
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe('Platform', () => {
  it('reads PORT, E2E_PORT, DB_FILE and ENABLE_TEST_HOOKS with defaults, naming any invalid value', () => {
    const defaults = loadConfig({});
    expect(defaults).toMatchObject({ port: 3000, e2ePort: 3100, enableTestHooks: false });
    expect(defaults.dbFile).toBe(resolve(projectRoot, 'data', 'table-order.db'));
    expect(loadConfig({ PORT: '4100', E2E_PORT: '5100', DB_FILE: 'x/y.db', ENABLE_TEST_HOOKS: '1' })).toMatchObject({
      port: 4100, e2ePort: 5100, dbFile: resolve(projectRoot, 'x/y.db'), enableTestHooks: true,
    });
    const cases: Array<[NodeJS.ProcessEnv, string]> = [
      [{ PORT: 'abc' }, 'PORT'], [{ PORT: '0' }, 'PORT'], [{ PORT: '70000' }, 'PORT'], [{ E2E_PORT: '3.5' }, 'E2E_PORT'],
      [{ DB_FILE: '  ' }, 'DB_FILE'], [{ ENABLE_TEST_HOOKS: 'yes' }, 'ENABLE_TEST_HOOKS'],
    ];
    for (const [env, variable] of cases) {
      let thrown: unknown;
      try {
        loadConfig(env);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(ConfigError);
      expect((thrown as ConfigError).variable).toBe(variable);
      expect((thrown as Error).message).toContain(variable);
    }
  });

  it('has no test hook when ENABLE_TEST_HOOKS is off', async () => {
    const dbFile = testDbFile('u1-platform-hooks');
    resetDb(dbFile);
    const created = await createTestApp({ dbFile, enableTestHooks: false });
    try {
      const res = await request(created.app).post('/api/test/tables/1/close-visit');
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('NOT_FOUND');
    } finally {
      created.close();
      resetDb(dbFile);
    }
  });

  it('serves every screen route from a build folder inside a dot-folder', async () => {
    const distDir = join(scratch, '.aidlc', 'worktrees', 'bolt-x', 'dist');
    mkdirSync(join(distDir, 'assets'), { recursive: true });
    writeFileSync(join(distDir, 'index.html'), '<!DOCTYPE html><title>Table Order</title><div id="root">shell-marker</div>');
    writeFileSync(join(distDir, 'assets', 'app.js'), 'console.log("asset")');
    const dbFile = testDbFile('u1-platform-dist');
    resetDb(dbFile);
    const created = await createTestApp({ dbFile, distDir });
    try {
      for (const path of ['/table/5', '/table/5/cart', '/table/5/orders', '/staff', '/staff/tables/3']) {
        const res = await request(created.app).get(path);
        expect(res.status, path).toBe(200);
        expect(res.text).toContain('shell-marker');
      }
      expect((await request(created.app).get('/assets/app.js')).text).toContain('asset');
      expect((await request(created.app).get('/')).headers.location).toBe('/staff');
    } finally {
      created.close();
      resetDb(dbFile);
    }
  });

  it('answers 503 with a plain message when the screens are not built', async () => {
    const dbFile = testDbFile('u1-platform-nodist');
    resetDb(dbFile);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const created = await createTestApp({ dbFile, distDir: join(scratch, 'missing-dist') });
    try {
      const res = await request(created.app).get('/staff');
      expect(res.status).toBe(503);
      expect(res.text).toContain('npm run build');
      expect(errors).toHaveBeenCalled();
    } finally {
      errors.mockRestore();
      created.close();
      resetDb(dbFile);
    }
  });

  it('keeps orders and sold-out marks across a restart of the server', async () => {
    const dbFile = testDbFile('u1-platform-restart');
    resetDb(dbFile);
    let server = await startTestServer({ dbFile });
    const placed = await (
      await fetch(`${server.baseUrl}/api/tables/4/orders`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(placement([['garden-soup', 2]])),
      })
    ).json();
    // v2 (U5, C8): the sold-out mark is a staff route and needs a sign-in
    const marked = await fetch(`${server.baseUrl}/api/menu/items/crispy-calamari/availability`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json', Cookie: await staffCookie(server.created.app) }, body: JSON.stringify({ soldOut: true }),
    });
    expect(marked.status).toBe(200);
    await server.stop();
    server = await startTestServer({ dbFile });
    try {
      const orders = await (await fetch(`${server.baseUrl}/api/tables/4/orders`)).json();
      expect(orders.orders.map((o: { number: number }) => o.number)).toEqual([placed.number]);
      const menu = await (await fetch(`${server.baseUrl}/api/menu`)).json();
      expect(menu.categories[0].items[1]).toMatchObject({ id: 'crispy-calamari', soldOut: true });
      expect(menu.categories.flatMap((c: { items: unknown[] }) => c.items)).toHaveLength(12);
    } finally {
      await server.stop();
      resetDb(dbFile);
    }
  });

  it('regression: listens on loopback only while the test hooks are on', async () => {
    const dbFile = testDbFile('u1-platform-host');
    resetDb(dbFile);
    const withHooks = await startServer(testConfig({ dbFile, enableTestHooks: true }));
    try {
      expect((withHooks.server.address() as AddressInfo).address).toBe('127.0.0.1');
    } finally {
      await withHooks.stop();
    }
    const withoutHooks = await startServer(testConfig({ dbFile, enableTestHooks: false }));
    try {
      expect((withoutHooks.server.address() as AddressInfo).address).not.toBe('127.0.0.1');
    } finally {
      await withoutHooks.stop();
      resetDb(dbFile);
    }
  });

  it('keeps the database, the build and test output out of git', () => {
    const ignore = readFileSync(resolve(projectRoot, '.gitignore'), 'utf8').split(/\r?\n/);
    for (const entry of ['node_modules/', 'dist/', 'data/', 'test-results/', 'coverage/']) expect(ignore).toContain(entry);
    for (const path of ['data/table-order.db', 'dist/index.html', 'test-results/unit.json', 'coverage/coverage-summary.json']) {
      // exit code 0 means ignored; a non-ignored path throws
      execFileSync('git', ['check-ignore', '-q', path], { cwd: projectRoot });
    }
    expect(loadConfig({}).dbFile.startsWith(resolve(projectRoot, 'data'))).toBe(true);
  });

  it('mounts component folders in name order, skips a folder without index, and names a broken one', async () => {
    const dir = join(scratch, 'components');
    mkdirSync(join(dir, 'b-ok'), { recursive: true });
    mkdirSync(join(dir, 'a-empty'), { recursive: true });
    mkdirSync(join(dir, 'c-broken'), { recursive: true });
    writeFileSync(join(dir, 'b-ok', 'index.js'), 'export default { name: "b-ok" };');
    writeFileSync(join(dir, 'c-broken', 'index.js'), 'export default 42;');
    await expect(loadComponents(dir)).rejects.toThrow(/"c-broken"/);
    rmSync(join(dir, 'c-broken'), { recursive: true });
    mkdirSync(join(dir, 'd-throws'), { recursive: true });
    writeFileSync(join(dir, 'd-throws', 'index.js'), 'throw new Error("cannot load");');
    await expect(loadComponents(dir)).rejects.toThrow(/"d-throws" could not be loaded: cannot load/);
    rmSync(join(dir, 'd-throws'), { recursive: true });
    expect((await loadComponents(dir)).map((c) => c.name)).toEqual(['b-ok']);
    // v2 (U5, C5/C14): the new calls, specials and staff-access components join v1's, still in name order
    // v2 (U8, C14): the new recovery component joins them, found by the same folder discovery, still in name order
    // v2 (U9, C14): the new ratings and sales-report components join them the same way
    expect((await loadComponents()).map((c) => c.name)).toEqual(['billing', 'calls', 'live-updates', 'menu', 'ordering', 'ratings', 'recovery', 'sales-report', 'specials', 'staff-access', 'tables']);
  });

  it('logs an unexpected error and answers INTERNAL_ERROR without its details', async () => {
    const dir = join(scratch, 'boom-components');
    mkdirSync(join(dir, 'boom'), { recursive: true });
    writeFileSync(
      join(dir, 'boom', 'index.js'),
      'import { Router } from "express"; export default { name: "boom", router: () => Router().get("/boom", () => { throw new Error("secret detail"); }) };',
    );
    const dbFile = testDbFile('u1-platform-boom');
    resetDb(dbFile);
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const created = await createApp(testConfig({ dbFile }), { componentsDir: dir });
    try {
      const res = await request(created.app).get('/api/boom');
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' } });
      expect(JSON.stringify(res.body)).not.toContain('secret');
      expect(errors).toHaveBeenCalledWith(expect.stringContaining('GET /api/boom failed'), expect.any(Error));
    } finally {
      errors.mockRestore();
      created.close();
      resetDb(dbFile);
    }
  });
});
