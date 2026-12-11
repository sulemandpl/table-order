// U7 board calls against U5's real Calls routes (C12; BR19.1, BR19.3): a real server on a temporary database
// (test/helpers/server.ts), signed in with the test PIN from STAFF_PIN (never written in a file). No mock of U5.
import { randomUUID } from 'node:crypto';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { setFetch } from '../../client/src/api/client.ts';
import { listCalls, markCallDone } from '../../client/src/kitchen/callsApi.ts';
import { resetDb, startTestServer, testDbFile } from '../helpers/server.ts';

const dbFile = testDbFile('u7-calls-api');
const TABLE = 5;
let server: Awaited<ReturnType<typeof startTestServer>>;
let cookie: string | null = null;
let previous: ReturnType<typeof setFetch> | null = null;

/** Sends the board's relative calls to the test server, with the staff cookie. */
function useServer(): void {
  previous = setFetch((path, init) => {
    const headers = new Headers(init?.headers);
    if (cookie) headers.set('Cookie', cookie);
    return fetch(`${server.baseUrl}${path}`, { ...init, headers });
  });
}

async function signIn(): Promise<void> {
  const res = await fetch(`${server.baseUrl}/api/staff/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ pin: process.env.STAFF_PIN }),
  });
  expect(res.status).toBe(200);
  const set = res.headers.getSetCookie().find((value) => value.startsWith('staff_session='));
  expect(set).toBeTruthy();
  cookie = set!.split(';')[0];
}

async function post(path: string, body: unknown): Promise<{ status: number; json: Record<string, unknown> }> {
  const res = await fetch(`${server.baseUrl}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, json: (await res.json()) as Record<string, unknown> };
}

/** The table's open visit; a diner places an order first when it has none. */
async function openVisit(): Promise<string> {
  const table = (await (await fetch(`${server.baseUrl}/api/tables/${TABLE}`)).json()) as { currentVisitId: string | null };
  if (table.currentVisitId) return table.currentVisitId;
  const order = await post(`/api/tables/${TABLE}/orders`, { visitId: null, idempotencyKey: randomUUID(), lines: [{ itemId: 'garden-soup', quantity: 1 }] });
  expect(order.status).toBe(201);
  return order.json.visitId as string;
}

/** A diner at the table calls the waiter or asks for the bill, as the 🛎 sheet does. */
async function dinerCalls(type: 'waiter' | 'bill'): Promise<string> {
  const opened = await post(`/api/tables/${TABLE}/calls`, { type, visitId: await openVisit() });
  expect(opened.status).toBe(201);
  return (opened.json as { callId: string }).callId;
}

beforeAll(async () => {
  resetDb(dbFile);
  server = await startTestServer({ dbFile });
});

afterAll(async () => {
  await server.stop();
  resetDb(dbFile);
});

afterEach(async () => {
  // every test leaves no open call behind
  if (cookie) for (const open of await listCalls()) await markCallDone(open.callId);
  if (previous) setFetch(previous);
  previous = null;
  cookie = null;
});

describe('U7 board calls through U5 Calls API (C12)', () => {
  it('Done answers 200 and the call leaves GET /api/calls; the other call stays (BR19.3, AC8.2.2)', async () => {
    useServer();
    await signIn();
    const waiter = await dinerCalls('waiter');
    const bill = await dinerCalls('bill');
    const before = await listCalls();
    expect(before.filter((c) => c.tableId === TABLE).map((c) => c.type).sort()).toEqual(['bill', 'waiter']);
    expect(await markCallDone(waiter)).toEqual({ ok: true, gone: false });
    expect((await listCalls()).map((c) => c.callId)).toEqual([bill]);
  });

  it('Done again on the same call answers 200 too and changes nothing (BR19.3)', async () => {
    useServer();
    await signIn();
    const waiter = await dinerCalls('waiter');
    expect(await markCallDone(waiter)).toEqual({ ok: true, gone: false });
    expect(await markCallDone(waiter)).toEqual({ ok: true, gone: false });
    expect(await listCalls()).toEqual([]);
  });

  it('Done on a call the server does not know answers 404, which the board treats as gone; signed out it is refused (BR19.3)', async () => {
    useServer();
    await signIn();
    expect(await markCallDone(randomUUID())).toEqual({ ok: true, gone: true });
    expect(await markCallDone('  ')).toMatchObject({ ok: false, code: 'VALIDATION_FAILED' });
    cookie = null;
    expect(await markCallDone(randomUUID())).toMatchObject({ ok: false, status: 401, code: 'SIGN_IN_REQUIRED' });
    await expect(listCalls()).rejects.toMatchObject({ status: 401, code: 'SIGN_IN_REQUIRED' });
    // an answer whose body cannot be read is a failure too: the chip stays (logged, never silent)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    setFetch(async () => ({ ok: true, status: 200, text: () => Promise.reject(new Error('body lost')) }) as unknown as Response);
    expect(await markCallDone(randomUUID())).toMatchObject({ ok: false, status: 0, code: 'UNKNOWN' });
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
