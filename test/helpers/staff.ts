// Shared staff sign-in helper (contract C15), owned by U5. The PIN comes from STAFF_PIN, set in the test setup
// (test/helpers/server.ts for integration tests, playwright.config.ts for browser tests); never written in a file.
import type { APIRequestContext, Page } from '@playwright/test';
import request from 'supertest';
import type { Express } from 'express';

function pinOrFail(pin: string | undefined): string {
  if (!pin) throw new Error('STAFF_PIN is not set: the test setup sets it before any test runs.');
  return pin;
}

function isPage(target: Page | APIRequestContext): target is Page {
  return typeof (target as Page).goto === 'function';
}

/**
 * Signs a Playwright page (its whole browser context) or request context in with the staff PIN.
 * Throws when the sign-in is refused, so a test never runs silently signed out.
 */
export async function signIn(target: Page | APIRequestContext, pin: string | undefined = process.env.STAFF_PIN): Promise<void> {
  const api = isPage(target) ? target.request : target;
  const res = await api.post('/api/staff/session', { data: { pin: pinOrFail(pin) } });
  if (!res.ok()) throw new Error(`Staff sign-in failed: ${res.status()} ${await res.text()}`);
}

/** Signs out the page or request context (DELETE /api/staff/session). */
export async function signOut(target: Page | APIRequestContext): Promise<void> {
  const api = isPage(target) ? target.request : target;
  await api.delete('/api/staff/session');
}

/** BR1.11: clears every wrong-PIN count (test hooks only). Every test that enters wrong PINs calls it when it ends. */
export async function resetSignInAttempts(target: Page | APIRequestContext): Promise<void> {
  const api = isPage(target) ? target.request : target;
  const res = await api.post('/api/test/staff/reset-attempts');
  if (!res.ok()) throw new Error(`Resetting the wrong-PIN counts failed: ${res.status()}`);
}

/** BR1.11: moves StaffAccess's clock (test hooks only); 0 puts it back. */
export async function setStaffClock(target: Page | APIRequestContext, offsetMs: number): Promise<void> {
  const api = isPage(target) ? target.request : target;
  const res = await api.post('/api/test/staff/clock', { data: { offsetMs } });
  if (!res.ok()) throw new Error(`Moving the staff clock failed: ${res.status()}`);
}

/** Integration tests (Supertest): signs in and answers the Cookie header to send with staff requests. */
export async function staffCookie(app: Express, pin: string | undefined = process.env.STAFF_PIN): Promise<string> {
  const res = await request(app).post('/api/staff/session').send({ pin: pinOrFail(pin) });
  if (res.status !== 200) throw new Error(`Staff sign-in failed: ${res.status} ${JSON.stringify(res.body)}`);
  const setCookie = res.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = setCookie?.find((value) => value.startsWith('staff_session='));
  if (!cookie) throw new Error('The sign-in set no staff_session cookie.');
  return cookie.split(';')[0];
}

/** Integration tests: a Supertest agent that keeps the staff cookie for every request. */
export async function staffAgent(app: Express, pin: string | undefined = process.env.STAFF_PIN) {
  const agent = request.agent(app);
  const res = await agent.post('/api/staff/session').send({ pin: pinOrFail(pin) });
  if (res.status !== 200) throw new Error(`Staff sign-in failed: ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}
