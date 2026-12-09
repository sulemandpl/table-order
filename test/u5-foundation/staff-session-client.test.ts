// U5 staff sign-in on the screens (C8, C15; US1.2, US1.4, US1.5; BR1.5, BR1.8): the PIN screen's states and
// words, the server's answers turned into them, and a 401 SIGN_IN_REQUIRED telling the staff shell. No PIN is
// written here: the calls go to a fake fetch, and the PIN typed is a value generated for the test.
import { randomInt } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiGet, onSignInRequired, setFetch } from '../../client/src/api/client.ts';
import { digitsText, getSession, pinView, signIn, signInResult, signOut, typed } from '../../client/src/staff/staffSession.ts';

const reply = (status: number, body: unknown) => async () => new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const errorBody = (code: string, message: string, details?: Record<string, unknown>) => ({ error: { code, message, details } });
const somePin = () => String(randomInt(0, 1_000_000)).padStart(6, '0');

let previous: ReturnType<typeof setFetch> | null = null;
afterEach(() => {
  if (previous) setFetch(previous);
  previous = null;
});

describe('Staff sign-in on the screens', () => {
  it('BR1.5: the PIN screen words for pin, typing, wrong, locked and expired', () => {
    expect(pinView({ stage: 'pin', digits: 0, expired: false })).toMatchObject({ title: 'Staff sign-in', lead: 'Enter the staff PIN to open the kitchen board.', message: '', canSubmit: false, icon: '🔒' });
    expect(pinView({ stage: 'typing', digits: 3, expired: false }).canSubmit).toBe(false);
    expect(pinView({ stage: 'typing', digits: 4, expired: false }).canSubmit).toBe(true);
    expect(pinView({ stage: 'typing', digits: 4, expired: false, busy: true }).canSubmit).toBe(false);
    expect(pinView({ stage: 'wrong', digits: 0, expired: false, triesLeft: 3 })).toMatchObject({ message: "That PIN isn't right. 3 tries left before a short wait.", messageKind: 'err' });
    expect(pinView({ stage: 'wrong', digits: 0, expired: false, triesLeft: 1 }).message).toBe("That PIN isn't right. 1 try left before a short wait.");
    expect(pinView({ stage: 'locked', digits: 0, expired: false, waitSeconds: 24 })).toMatchObject({ icon: '⏳', message: 'Too many wrong PINs. Try again in 24 seconds.', keysDisabled: true, canSubmit: false });
    expect(pinView({ stage: 'locked', digits: 0, expired: false, waitSeconds: 1 }).message).toBe('Too many wrong PINs. Try again in 1 second.');
    expect(pinView({ stage: 'pin', digits: 0, expired: true })).toMatchObject({ title: 'Please sign in again', lead: 'Your sign-in on this device has ended. Enter the staff PIN to carry on.' });
  });

  it('keypad and keyboard input: digits only, at most 6; Clear and Backspace; the screen-reader count', () => {
    let pin = '';
    for (const key of ['1', 'a', '2', '3', '4', '5', '6', '7']) pin = typed(pin, key);
    expect(pin).toBe('123456');
    expect(typed(pin, 'Backspace')).toBe('12345');
    expect(typed(pin, 'Clear')).toBe('');
    expect(digitsText(0)).toBe('');
    expect(digitsText(1)).toBe('1 digit entered');
    expect(digitsText(3)).toBe('3 digits entered');
  });

  it('turns every answer to POST /api/staff/session into what the PIN screen shows', () => {
    expect(signInResult({ ok: true, body: { signedIn: true, expiresAt: 'x' } })).toEqual({ kind: 'signed-in', expiresAt: 'x' });
    expect(signInResult({ ok: false, error: new ApiError(401, 'WRONG_PIN', 'Wrong', { triesLeft: 2 }) })).toEqual({ kind: 'wrong', triesLeft: 2 });
    expect(signInResult({ ok: false, error: new ApiError(401, 'WRONG_PIN', 'Wrong') })).toEqual({ kind: 'wrong', triesLeft: 0 });
    expect(signInResult({ ok: false, error: new ApiError(429, 'TOO_MANY_TRIES', 'Wait', { waitSeconds: 29.2 }) })).toEqual({ kind: 'wait', waitSeconds: 30 });
    expect(signInResult({ ok: false, error: new ApiError(429, 'TOO_MANY_TRIES', 'Wait') })).toEqual({ kind: 'wait', waitSeconds: 30 });
    expect(signInResult({ ok: false, error: new ApiError(400, 'VALIDATION_FAILED', 'Bad') }).kind).toBe('invalid');
    expect(signInResult({ ok: false, error: new ApiError(500, 'INTERNAL_ERROR', 'Broken') })).toEqual({ kind: 'failed', message: 'Broken' });
  });

  it('signIn, getSession and signOut call the C8 routes; an unreachable server is a failure, not a crash', async () => {
    const calls: Array<{ path: string; method: string; body: unknown }> = [];
    previous = setFetch(async (path, init) => {
      calls.push({ path, method: init?.method ?? 'GET', body: init?.body ? JSON.parse(String(init.body)) : undefined });
      if (init?.method === 'POST') return reply(401, errorBody('WRONG_PIN', 'Wrong', { triesLeft: 4 }))();
      if (init?.method === 'DELETE') return reply(204, null)();
      return reply(200, { signedIn: false, expiresAt: null })();
    });
    const pin = somePin();
    expect(await signIn(pin)).toEqual({ kind: 'wrong', triesLeft: 4 });
    expect(await getSession()).toEqual({ signedIn: false, expiresAt: null });
    await signOut();
    expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual(['POST /api/staff/session', 'GET /api/staff/session', 'DELETE /api/staff/session']);
    expect(calls[0].body).toEqual({ pin });

    setFetch(async () => {
      throw new TypeError('offline');
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect((await signIn(pin)).kind).toBe('failed');
    await expect(signOut()).resolves.toBeUndefined();
    error.mockRestore();
  });

  it('BR1.8: a 401 SIGN_IN_REQUIRED tells the staff shell; other errors do not; a broken listener is logged', async () => {
    const heard = vi.fn();
    const stop = onSignInRequired(heard);
    const broken = onSignInRequired(() => {
      throw new Error('boom');
    });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    previous = setFetch(reply(401, errorBody('SIGN_IN_REQUIRED', 'Please sign in.')));
    await expect(apiGet('/api/board')).rejects.toMatchObject({ status: 401, code: 'SIGN_IN_REQUIRED' });
    expect(heard).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalled();
    setFetch(reply(404, errorBody('TABLE_NOT_FOUND', 'No such table.')));
    await expect(apiGet('/api/tables/99')).rejects.toBeInstanceOf(ApiError);
    expect(heard).toHaveBeenCalledTimes(1);
    stop();
    broken();
    setFetch(reply(401, errorBody('SIGN_IN_REQUIRED', 'Please sign in.')));
    await expect(apiGet('/api/board')).rejects.toBeInstanceOf(ApiError);
    expect(heard).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });
});
