// The live stream over real HTTP (C4): hello first, live delivery within 2 s, catch-up, reload, filtering.
// v2 (U5): the staff stream and staff routes (status moves, sold-out marks) now need a sign-in (C8), so those
// calls carry the staff cookie; diner streams and diner routes are called as before.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resetDb, startTestServer, testDbFile } from '../helpers/server.ts';
import { staffCookie } from '../helpers/staff.ts';
import { parseSse, placement, type SseMessage } from './fixtures.ts';

const dbFile = testDbFile('u1-stream');
let server: Awaited<ReturnType<typeof startTestServer>>;
let cookie = '';

beforeAll(async () => {
  resetDb(dbFile);
  server = await startTestServer({ dbFile });
  cookie = await staffCookie(server.created.app);
});
afterAll(async () => {
  await server.stop();
  resetDb(dbFile);
});

interface OpenStream {
  messages: SseMessage[];
  waitFor(predicate: (m: SseMessage) => boolean, timeoutMs?: number): Promise<SseMessage>;
  close(): void;
}

async function openStream(query: string): Promise<OpenStream> {
  const controller = new AbortController();
  const res = await fetch(`${server.baseUrl}/api/events?${query}`, { signal: controller.signal, headers: { Cookie: cookie } });
  expect(res.status).toBe(200);
  expect(res.headers.get('content-type')).toContain('text/event-stream');
  const messages: SseMessage[] = [];
  const waiters: Array<() => void> = [];
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  void (async () => {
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

const post = (path: string, body?: unknown) =>
  fetch(`${server.baseUrl}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(body ?? {}) });

describe('Live stream', () => {
  it('sends stream.hello first, with the stream id and last sequence', async () => {
    const stream = await openStream('scope=staff');
    const hello = await stream.waitFor((m) => m.event === 'stream.hello');
    expect(stream.messages[0]).toBe(hello);
    expect(hello.data).toEqual({ streamId: expect.stringMatching(/^[0-9a-f-]{36}$/), lastSequence: expect.any(Number) });
    stream.close();
  });

  it('delivers a committed change live within 2 seconds', async () => {
    const stream = await openStream('tableId=5');
    await stream.waitFor((m) => m.event === 'stream.hello');
    const started = Date.now();
    const placed = await (await post('/api/tables/5/orders', placement([['garden-soup', 1]]))).json();
    await post(`/api/orders/${placed.number}/status`, { from: 'PENDING', to: 'PREPARING' });
    const changed = await stream.waitFor((m) => m.event === 'order.status_changed');
    expect(Date.now() - started).toBeLessThan(2000);
    expect(changed.data).toMatchObject({ type: 'order.status_changed', tableId: 5, data: { number: placed.number, from: 'PENDING', to: 'PREPARING' } });
    expect(changed.id).toBe(String((changed.data as { sequence: number }).sequence));
    stream.close();
  });

  it('replays what a reconnecting screen missed', async () => {
    const first = await openStream('scope=staff');
    const hello = (await first.waitFor((m) => m.event === 'stream.hello')).data as { streamId: string; lastSequence: number };
    first.close();
    const a = await (await post('/api/tables/2/orders', placement([['garden-soup', 1]]))).json();
    const b = await (await post('/api/tables/3/orders', placement([['garden-soup', 1]]))).json();
    const again = await openStream(`scope=staff&after=${hello.lastSequence}&streamId=${hello.streamId}`);
    await again.waitFor((m) => m.event === 'order.placed' && (m.data as { data: { order: { number: number } } }).data.order.number === b.number);
    const replayed = again.messages.filter((m) => m.event === 'order.placed').map((m) => (m.data as { data: { order: { number: number } } }).data.order.number);
    expect(replayed).toEqual([a.number, b.number]);
    again.close();
  });

  it('sends stream.reload to a screen from another database', async () => {
    const stream = await openStream('tableId=1&after=0&streamId=not-this-database');
    const reload = await stream.waitFor((m) => m.event === 'stream.reload');
    expect(reload.data).toEqual({ reason: 'stream-changed' });
    stream.close();
  });

  it('sends a diner only its table events and menu events', async () => {
    const stream = await openStream('tableId=9');
    await stream.waitFor((m) => m.event === 'stream.hello');
    await post('/api/tables/4/orders', placement([['garden-soup', 1]]));
    const mine = await (await post('/api/tables/9/orders', placement([['garden-soup', 1]]))).json();
    await fetch(`${server.baseUrl}/api/menu/items/vanilla-ice-cream/availability`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify({ soldOut: true }),
    });
    await stream.waitFor((m) => m.event === 'item.availability_changed');
    const seen = stream.messages.filter((m) => m.id).map((m) => [m.event, (m.data as { tableId: number | null }).tableId]);
    expect(seen).toEqual([['order.placed', 9], ['item.availability_changed', null]]);
    expect(mine.tableId).toBe(9);
    const bad = await fetch(`${server.baseUrl}/api/events?tableId=12`);
    expect(bad.status).toBe(404);
    expect((await bad.json()).error.code).toBe('TABLE_NOT_FOUND');
    stream.close();
  });
});
