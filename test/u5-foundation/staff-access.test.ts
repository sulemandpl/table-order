// StaffAccess rules (U5): the PIN at start, sign-in, expiry, the wrong-PIN wait and the test hooks
// (US1.1, US1.3 to US1.5; C8; BR1.1 to BR1.5, BR1.11).
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server/app.ts';
import { ConfigError, projectRoot } from '../../server/config.ts';
import { pinMatcher, resolveStaffPin } from '../../server/components/staff-access/pin.ts';
import { createTestApp, resetDb, testConfig, testDbFile } from '../helpers/server.ts';
import { staffCookie } from '../helpers/staff.ts';
import { useFreshApp } from './fixtures.ts';

const PIN = () => process.env.STAFF_PIN!;
/** A PIN of the same length that is surely wrong: every digit moved by one. */
const wrongPin = () => [...PIN()].map((digit) => String((Number(digit) + 1) % 10)).join('');
const HOUR = 60 * 60 * 1000;

describe('StaffAccess (U5)', () => {
  const app = useFreshApp('u5-staff-access');
  afterEach(() => vi.restoreAllMocks());

  it('uses a 4-to-6-digit STAFF_PIN silently, makes and prints one when unset, and refuses anything else (BR1.1)', () => {
    const print = vi.fn();
    expect(resolveStaffPin('0042', print)).toEqual({ pin: '0042', generated: false });
    expect(resolveStaffPin('123456', print)).toEqual({ pin: '123456', generated: false });
    expect(print).not.toHaveBeenCalled();
    const made = resolveStaffPin(undefined, print);
    expect(made.pin).toMatch(/^\d{6}$/);
    expect(made.generated).toBe(true);
    expect(print).toHaveBeenCalledTimes(1);
    expect(print.mock.calls[0][0]).toContain(made.pin);
    expect(resolveStaffPin('', vi.fn()).generated).toBe(true);
    for (const bad of ['12ab', '123', '1234567', ' 1234', '12.4']) {
      let error: unknown;
      try {
        resolveStaffPin(bad, print);
      } catch (caught) {
        error = caught;
      }
      expect(error).toBeInstanceOf(ConfigError);
      expect((error as ConfigError).variable).toBe('STAFF_PIN');
      expect((error as Error).message).toContain('4 to 6 digits');
      expect((error as Error).message).not.toContain(bad.trim());
    }
  });

  it('stops start-up on a bad PIN before the database file is opened (W1)', async () => {
    const dbFile = testDbFile('u5-staff-bad-pin');
    resetDb(dbFile);
    await expect(createApp(testConfig({ dbFile, staffPin: '12ab' }))).rejects.toThrow(/STAFF_PIN must be 4 to 6 digits/);
    expect(existsSync(dbFile)).toBe(false);
  });

  it('keeps the PIN out of the code, the committed tests and the app\'s log (BR1.2, AC1.1.4)', async () => {
    // Code and committed tests: no PIN is ever written as a literal next to STAFF_PIN or a pin field.
    const literal = /(STAFF_PIN\s*[:=]\s*['"`]\d{4,6}['"`])|(\bpin\s*:\s*['"`]\d{4,6}['"`])|(staffPin\s*:\s*['"`]\d{4,6}['"`])/;
    const roots = ['server', 'client/src', 'scripts', 'test', 'e2e'].map((dir) => resolve(projectRoot, dir));
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(ts|tsx|mjs|js|sql)$/.test(name)) files.push(path);
      }
    };
    roots.forEach(walk);
    files.push(resolve(projectRoot, 'playwright.config.ts'), resolve(projectRoot, 'vitest.config.ts'));
    const offenders = files.filter((file) => file !== __filename && literal.test(readFileSync(file, 'utf8')));
    expect(offenders).toEqual([]);

    // The log: signing in, a wrong PIN and signing out print nothing with the PIN in it.
    const lines: string[] = [];
    for (const method of ['log', 'info', 'warn', 'error'] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        lines.push(args.map(String).join(' '));
      });
    }
    const { app: express } = app();
    await request(express).post('/api/staff/session').send({ pin: wrongPin() });
    const cookie = await staffCookie(express);
    await request(express).delete('/api/staff/session').set('Cookie', cookie);
    await request(express).post('/api/test/staff/reset-attempts');
    expect(lines.join('\n')).not.toContain(PIN());
  });

  it('compares the PIN in constant time, whatever the length tried (C8)', () => {
    const matches = pinMatcher('2468');
    expect(matches('2468')).toBe(true);
    expect(matches('2469')).toBe(false);
    expect(matches('24680')).toBe(false);
    expect(matches('')).toBe(false);
  });

  it('ends the old sign-in when the same browser signs in again (BR1.3)', async () => {
    const { app: express } = app();
    const first = await staffCookie(express);
    const res = await request(express).post('/api/staff/session').set('Cookie', first).send({ pin: PIN() });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ signedIn: true, expiresAt: expect.any(String) });
    const second = (res.headers['set-cookie'] as unknown as string[])[0].split(';')[0];
    expect(second).not.toBe(first);
    expect((await request(express).get('/api/staff/session').set('Cookie', first)).body).toEqual({ signedIn: false, expiresAt: null });
    expect((await request(express).get('/api/staff/session').set('Cookie', second)).body.signedIn).toBe(true);
    expect((await request(express).get('/api/board').set('Cookie', first)).status).toBe(401);
  });

  it('ends a sign-in after 12 hours (AC1.2.4, clock hook)', async () => {
    const { app: express } = app();
    const cookie = await staffCookie(express);
    try {
      await request(express).post('/api/test/staff/clock').send({ offsetMs: 12 * HOUR - 60_000 });
      expect((await request(express).get('/api/board').set('Cookie', cookie)).status).toBe(200);
      await request(express).post('/api/test/staff/clock').send({ offsetMs: 12 * HOUR });
      const refused = await request(express).get('/api/board').set('Cookie', cookie);
      expect(refused.status).toBe(401);
      expect(refused.body.error.code).toBe('SIGN_IN_REQUIRED');
      expect((await request(express).get('/api/staff/session').set('Cookie', cookie)).body.signedIn).toBe(false);
    } finally {
      await request(express).post('/api/test/staff/clock').send({ offsetMs: 0 });
    }
  });

  it('makes the address wait 30 seconds after 5 wrong PINs, then starts the count again (BR1.5, AC1.4.1 to AC1.4.4)', async () => {
    const { app: express } = app();
    try {
      for (let tries = 1; tries <= 4; tries += 1) {
        const res = await request(express).post('/api/staff/session').send({ pin: wrongPin() });
        expect(res.status).toBe(401);
        expect(res.body.error).toMatchObject({ code: 'WRONG_PIN', details: { triesLeft: 5 - tries } });
      }
      // AC1.4.4: after 4 wrong PINs the right one still signs in, and the count goes back to 0.
      expect((await request(express).post('/api/staff/session').send({ pin: PIN() })).status).toBe(200);
      for (let tries = 1; tries <= 4; tries += 1) await request(express).post('/api/staff/session').send({ pin: wrongPin() });
      const fifth = await request(express).post('/api/staff/session').send({ pin: wrongPin() });
      expect(fifth.status).toBe(429);
      expect(fifth.body.error).toMatchObject({ code: 'TOO_MANY_TRIES', details: { waitSeconds: 30 } });
      // AC1.4.1: the right PIN is not even checked while waiting.
      const waiting = await request(express).post('/api/staff/session').send({ pin: PIN() });
      expect(waiting.status).toBe(429);
      expect(waiting.body.error.details.waitSeconds).toBeGreaterThanOrEqual(29);
      expect(waiting.headers['set-cookie']).toBeUndefined();
      // AC1.4.2: once the 30 seconds have passed, the right PIN signs in.
      await request(express).post('/api/test/staff/clock').send({ offsetMs: 30_000 });
      expect((await request(express).post('/api/staff/session').send({ pin: PIN() })).status).toBe(200);
      const fresh = await request(express).post('/api/staff/session').send({ pin: wrongPin() });
      expect(fresh.body.error.details.triesLeft).toBe(4);
      // A PIN that is not 4 to 6 digits is refused by its form, and is not counted.
      const bad = await request(express).post('/api/staff/session').send({ pin: '12ab' });
      expect(bad.status).toBe(400);
      expect(bad.body.error).toMatchObject({ code: 'VALIDATION_FAILED', details: { field: 'pin' } });
    } finally {
      await request(express).post('/api/test/staff/clock').send({ offsetMs: 0 });
      await request(express).post('/api/test/staff/reset-attempts');
    }
  });

  it('clears every wrong-PIN count with the test hook, which exists only with test hooks on (BR1.11)', async () => {
    const { app: express } = app();
    for (let tries = 1; tries <= 5; tries += 1) await request(express).post('/api/staff/session').send({ pin: wrongPin() });
    expect((await request(express).post('/api/staff/session').send({ pin: PIN() })).status).toBe(429);
    expect((await request(express).post('/api/test/staff/reset-attempts')).body).toEqual({ cleared: 1 });
    expect((await request(express).post('/api/staff/session').send({ pin: PIN() })).status).toBe(200);
    expect((await request(express).post('/api/test/staff/clock').send({ offsetMs: 'soon' })).status).toBe(400);

    const dbFile = testDbFile('u5-staff-no-hooks');
    resetDb(dbFile);
    const plain = await createTestApp({ dbFile, enableTestHooks: false });
    try {
      expect((await request(plain.app).post('/api/test/staff/reset-attempts')).status).toBe(404);
      expect((await request(plain.app).post('/api/test/staff/clock').send({ offsetMs: 1 })).status).toBe(404);
    } finally {
      plain.close();
      resetDb(dbFile);
    }
  });
});
