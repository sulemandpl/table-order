// The staff stream over real HTTP (C13; BR1.4, BR1.6, BR1.7, BR7.6, BR9.1): refused without a sign-in,
// staff.signed_out on Sign out and on expiry at the keep-alive, call.opened within 2 seconds, diners unaffected.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hubFor } from '../../server/components/live-updates/index.ts';
import { resetDb, startTestServer, testDbFile } from '../helpers/server.ts';
import { newKey, parseSse, type SseMessage } from './fixtures.ts';

const dbFile = testDbFile('u5-staff-stream');
let server: Awaited<ReturnType<typeof startTestServer>>;

beforeAll(async () => {
  resetDb(dbFile);
  server = await startTestServer({ dbFile });
});
afterAll(async () => {
  await server.stop();
  resetDb(dbFile);
});

const call = (path: string, init: { method?: string; body?: unknown; cookie?: string } = {}) =>
  fetch(`${server.baseUrl}${path}`, {
    method: init.method ?? 'GET',
    headers: { 'Content-Type': 'application/json', ...(init.cookie ? { Cookie: init.cookie } : {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

async function signIn(): Promise<string> {
  const res = await call('/api/staff/session', { method: 'POST', body: { pin: process.env.STAFF_PIN } });
  expect(res.status).toBe(200);
  return res.headers.get('set-cookie')!.split(';')[0];
}

interface OpenStream {
  messages: SseMessage[];
  ended: Promise<void>;
  waitFor(predicate: (m: SseMessage) => boolean, timeoutMs?: number): Promise<SseMessage>;
  close(): void;
}

async function openStream(query: string, cookie?: string): Promise<OpenStream> {
  const controller = new AbortController();
  const res = await fetch(`${server.baseUrl}/api/events?${query}`, { signal: controller.signal, headers: cookie ? { Cookie: cookie } : {} });
  expect(res.status).toBe(200);
  const messages: SseMessage[] = [];
  const waiters: Array<() => void> = [];
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const ended = (async () => {
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const cut = buffer.lastIndexOf('\n\n');
        if (cut < 0) continue;
        messages.push(...parseSse(buffer.slice(0, cut + 2)));
        buffer = buffer.slice(cut + 2);
        waiters.splice(0).forEach((wake) => wake());
      }
    } catch {
      // aborted by close()
    }
  })();
  return {
    messages,
    ended,
    close: () => controller.abort(),
    waitFor: (predicate, timeoutMs = 2000) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timed out; got ${JSON.stringify(messages)}`)), timeoutMs);
        const check = () => {
          const found = messages.find(predicate);
          if (found) {
            clearTimeout(timer);
            resolve(found);
          } else waiters.push(check);
        };
        check();
      }),
  };
}

describe('Staff stream (U5)', () => {
  it('refuses ?scope=staff without a valid sign-in, before the stream opens', async () => {
    const res = await fetch(`${server.baseUrl}/api/events?scope=staff`);
    expect(res.status).toBe(401);
    expect((await res.json()).error.code).toBe('SIGN_IN_REQUIRED');
    const bogus = await fetch(`${server.baseUrl}/api/events?scope=staff`, { headers: { Cookie: 'staff_session=not-a-real-token' } });
    expect(bogus.status).toBe(401);
  });

  it('sends staff.signed_out and closes the browser\'s staff streams on Sign out (BR1.6)', async () => {
    const cookie = await signIn();
    const other = await signIn();
    const stream = await openStream('scope=staff', cookie);
    const kept = await openStream('scope=staff', other);
    await stream.waitFor((m) => m.event === 'stream.hello');
    await kept.waitFor((m) => m.event === 'stream.hello');
    expect((await call('/api/staff/session', { method: 'DELETE', cookie })).status).toBe(204);
    const signedOut = await stream.waitFor((m) => m.event === 'staff.signed_out');
    expect(signedOut.id).toBeUndefined();
    await stream.ended;
    // Another sign-in's stream stays open.
    expect(kept.messages.some((m) => m.event === 'staff.signed_out')).toBe(false);
    kept.close();
  });

  it('sends staff.signed_out at the next keep-alive once the sign-in has expired (BR1.7, clock hook)', async () => {
    const cookie = await signIn();
    const stream = await openStream('scope=staff', cookie);
    await stream.waitFor((m) => m.event === 'stream.hello');
    try {
      hubFor(server.created.ctx).ping();
      expect(stream.messages.some((m) => m.event === 'staff.signed_out')).toBe(false);
      await call('/api/test/staff/clock', { method: 'POST', body: { offsetMs: 12 * 3600_000 } });
      hubFor(server.created.ctx).ping();
      await stream.waitFor((m) => m.event === 'staff.signed_out');
      await stream.ended;
    } finally {
      await call('/api/test/staff/clock', { method: 'POST', body: { offsetMs: 0 } });
      stream.close();
    }
  });

  it('delivers call.opened to a signed-in staff stream within 2 seconds (BR7.6)', async () => {
    const cookie = await signIn();
    const stream = await openStream('scope=staff', cookie);
    await stream.waitFor((m) => m.event === 'stream.hello');
    const placed = await (await call('/api/tables/6/orders', { method: 'POST', body: { visitId: null, idempotencyKey: newKey(), lines: [{ itemId: 'garden-soup', quantity: 1 }] } })).json();
    const started = Date.now();
    await call('/api/tables/6/calls', { method: 'POST', body: { type: 'waiter', visitId: placed.visitId } });
    const opened = await stream.waitFor((m) => m.event === 'call.opened');
    expect(Date.now() - started).toBeLessThan(2000);
    expect(opened.data).toMatchObject({ tableId: 6, data: { call: { type: 'waiter', tableId: 6 } } });
    stream.close();
  });

  it('leaves diner streams as they were: no sign-in needed, no staff.signed_out on a Sign out', async () => {
    const diner = await openStream('tableId=8');
    await diner.waitFor((m) => m.event === 'stream.hello');
    const cookie = await signIn();
    await call('/api/staff/session', { method: 'DELETE', cookie });
    const placed = await (await call('/api/tables/8/orders', { method: 'POST', body: { visitId: null, idempotencyKey: newKey(), lines: [{ itemId: 'garden-soup', quantity: 1 }] } })).json();
    await diner.waitFor((m) => m.event === 'order.placed');
    await call('/api/tables/8/calls', { method: 'POST', body: { type: 'bill', visitId: placed.visitId } });
    await diner.waitFor((m) => m.event === 'call.opened');
    expect(diner.messages.some((m) => m.event === 'staff.signed_out')).toBe(false);
    diner.close();
  });
});
