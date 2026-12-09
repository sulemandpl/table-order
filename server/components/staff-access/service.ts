// StaffAccess rules: sign-in, the one staff check, wrong-PIN waits, Sign out and cleanup
// (C8, C14 requireStaff; BR1.3 to BR1.7, BR1.10, BR1.11).
import { createHash, randomBytes } from 'node:crypto';
import type { Request, RequestHandler, Response } from 'express';
import type { ServerContext } from '../../context.ts';
import { AppError, signInRequired, validationFailed } from '../../errors.ts';
import { isPlainObject } from '../../validation.ts';
import { PIN_PATTERN, pinMatcher } from './pin.ts';
import {
  MAX_WRONG,
  SESSION_MS,
  WAIT_MS,
  cleanUp,
  clearAttempts,
  endSession,
  getAttempts,
  getSession,
  insertSession,
  isValid,
  saveAttempts,
} from './repository.ts';

export const COOKIE_NAME = 'staff_session';
export const CLEANUP_EVERY_MS = 10 * 60 * 1000;

export function hashToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** Reads one cookie from the Cookie header (no cookie library is needed for a single name). */
export function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() !== name) continue;
    const value = part.slice(index + 1).trim();
    try {
      return decodeURIComponent(value);
    } catch {
      return null;
    }
  }
  return null;
}

/** BR1.5: the connection's own address; no forwarded header is trusted. */
export function addressOf(req: Request): string {
  return req.socket?.remoteAddress ?? 'unknown';
}

export interface SessionStatus {
  signedIn: boolean;
  expiresAt: string | null;
}

export function createStaffAccess(ctx: ServerContext) {
  const pin = ctx.config.staffPin;
  if (!pin || !PIN_PATTERN.test(pin)) {
    // createApp resolves the PIN before anything else; reaching here means it was skipped.
    throw new Error('StaffAccess needs a resolved STAFF_PIN.');
  }
  const matches = pinMatcher(pin);
  // BR1.11: tests move StaffAccess's clock; never set outside the test hooks.
  let clockOffsetMs = 0;
  const now = () => Date.now() + clockOffsetMs;

  function tokenHashOf(req: Request): string | null {
    const token = readCookie(req.headers.cookie, COOKIE_NAME);
    return token ? hashToken(token) : null;
  }

  function isSessionValid(tokenHash: string): boolean {
    return ctx.withReadTransaction((tx) => isValid(getSession(tx, tokenHash), now()));
  }

  function sessionOf(req: Request): string | null {
    const tokenHash = tokenHashOf(req);
    if (!tokenHash) return null;
    return isSessionValid(tokenHash) ? tokenHash : null;
  }

  const isSignedIn = (req: Request) => sessionOf(req) !== null;

  /** BR1.4: one middleware for every staff route; 401 with no data and no change. */
  const requireStaff: RequestHandler = (req, _res, next) => {
    try {
      if (isSignedIn(req)) next();
      else next(signInRequired());
    } catch (error) {
      next(error);
    }
  };

  function status(req: Request): SessionStatus {
    const tokenHash = tokenHashOf(req);
    if (!tokenHash) return { signedIn: false, expiresAt: null };
    return ctx.withReadTransaction((tx) => {
      const row = getSession(tx, tokenHash);
      return isValid(row, now()) ? { signedIn: true, expiresAt: row!.expires_at } : { signedIn: false, expiresAt: null };
    });
  }

  function cookieOptions(maxAge: number) {
    return { httpOnly: true, sameSite: 'strict' as const, path: '/', maxAge };
  }

  /** BR1.3, BR1.5: one write transaction; answers the new sign-in or throws the refusal. */
  function signIn(req: Request, res: Response, body: unknown): SessionStatus {
    const address = addressOf(req);
    const oldHash = tokenHashOf(req);
    const token = randomBytes(32).toString('base64url');
    const result = ctx.withWriteTransaction((tx) => {
      const nowMs = now();
      const attempts = getAttempts(tx, address);
      const waitUntil = attempts?.wait_until ? Date.parse(attempts.wait_until) : null;
      if (waitUntil !== null && nowMs < waitUntil) {
        throw tooManyTries(waitUntil - nowMs);
      }
      // The wait has passed (or there was none): the count starts again from 0 after a wait.
      const failedSoFar = waitUntil !== null ? 0 : (attempts?.failed_in_a_row ?? 0);

      if (!isPlainObject(body) || typeof body.pin !== 'string' || !PIN_PATTERN.test(body.pin)) {
        throw validationFailed('The PIN must be 4 to 6 digits.', { field: 'pin' });
      }
      if (!matches(body.pin)) {
        const failed = failedSoFar + 1;
        if (failed >= MAX_WRONG) {
          saveAttempts(tx, address, MAX_WRONG, new Date(nowMs + WAIT_MS).toISOString(), nowMs);
          return { wrong: 'wait' as const };
        }
        saveAttempts(tx, address, failed, null, nowMs);
        return { wrong: 'pin' as const, triesLeft: MAX_WRONG - failed };
      }
      if (oldHash) endSession(tx, oldHash, nowMs);
      clearAttempts(tx, address);
      const row = insertSession(tx, hashToken(token), nowMs);
      return { session: row };
    });
    // The wrong-PIN count must be saved, so the refusal is thrown only after the transaction commits.
    if ('wrong' in result) {
      if (result.wrong === 'wait') throw tooManyTries(WAIT_MS);
      throw new AppError('WRONG_PIN', 'That PIN isn\'t right.', 401, { triesLeft: result.triesLeft });
    }
    if (oldHash) ctx.services.liveUpdates.endStaffSession?.(oldHash);
    res.cookie(COOKIE_NAME, token, cookieOptions(SESSION_MS));
    return { signedIn: true, expiresAt: result.session.expires_at };
  }

  /** BR1.6: ends the sign-in at once, clears the cookie and closes its staff streams. Always succeeds. */
  function signOut(req: Request, res: Response): void {
    const tokenHash = tokenHashOf(req);
    if (tokenHash) {
      ctx.withWriteTransaction((tx) => endSession(tx, tokenHash, now()));
      ctx.services.liveUpdates.endStaffSession?.(tokenHash);
    }
    res.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: 'strict', path: '/' });
  }

  /** BR1.10: run by the 10-minute timer. */
  function runCleanup(): number {
    return ctx.withWriteTransaction((tx) => cleanUp(tx, now()));
  }

  return {
    requireStaff,
    isSignedIn,
    sessionOf,
    isSessionValid,
    status,
    signIn,
    signOut,
    runCleanup,
    /** BR1.11 (test hooks only). */
    resetAttempts: () => ctx.withWriteTransaction((tx) => clearAttempts(tx)),
    /** BR1.11 (test hooks only). */
    setClockOffset: (offsetMs: number) => {
      clockOffsetMs = offsetMs;
    },
    now,
  };
}

export function tooManyTries(msLeft: number): AppError {
  const waitSeconds = Math.max(1, Math.ceil(msLeft / 1000));
  return new AppError('TOO_MANY_TRIES', `Too many wrong PINs. Try again in ${waitSeconds} seconds.`, 429, { waitSeconds });
}

export type StaffAccessService = ReturnType<typeof createStaffAccess>;
