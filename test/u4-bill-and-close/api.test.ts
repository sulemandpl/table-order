// Billing API (contract C7; BR1.4, BR2.1 to BR2.3): success shapes, every error code, the race with a placement,
// and table.closed reaching a diner stream within 2 seconds.
// v2 (U5): the bill and Close table are staff routes and now need a sign-in (C8), so every call goes through a
// signed-in Supertest agent (one per app) and the stream test's close carries the staff cookie.
import type { Express } from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resetDb, startTestServer, testDbFile } from '../helpers/server.ts';
import { staffAgent, staffCookie } from '../helpers/staff.ts';
import { complete, newKey, parseSse, place, useFreshApp } from './fixtures.ts';

const app = useFreshApp('u4-api');

const agents = new WeakMap<Express, Awaited<ReturnType<typeof staffAgent>>>();
/** A signed-in agent for this app, made once. */
async function staff(target: Express) {
  let agent = agents.get(target);
  if (!agent) {
    agent = await staffAgent(target);
    agents.set(target, agent);
  }
  return agent;
}

const placeBody = (visitId: string | null, lines: Array<[string, number]> = [['vanilla-ice-cream', 2]]) => ({
  visitId,
  idempotencyKey: newKey(),
  lines: lines.map(([itemId, quantity]) => ({ itemId, quantity })),
});

describe('GET /api/tables/:tableId/bill', () => {
  it('answers the bill in the C7 shape', async () => {
    const created = app();
    const order = place(created.ctx, 2, [['chicken-burger', 1], ['sparkling-water', 1]]);
    complete(created.ctx, order.number);
    const res = await (await staff(created.app)).get('/api/tables/2/bill');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      tableId: 2,
      visitId: order.visitId,
      orders: [expect.objectContaining({ number: order.number, status: 'COMPLETED', subtotalCents: 1650 })],
      totalCents: 1650,
      openOrders: [],
      orderCount: 1,
      canClose: true,
    });
    expect(res.body.orders[0].lines).toHaveLength(2);
  });

  it('refuses an unknown or malformed table id with TABLE_NOT_FOUND', async () => {
    const created = app();
    for (const id of ['0', '11', 'abc']) {
      const res = await (await staff(created.app)).get(`/api/tables/${id}/bill`);
      expect(res.status, id).toBe(404);
      expect(res.body.error.code, id).toBe('TABLE_NOT_FOUND');
    }
    const close = await (await staff(created.app)).post('/api/tables/abc/close').send({});
    expect(close.status).toBe(404);
    expect(close.body.error.code).toBe('TABLE_NOT_FOUND');
  });
});

describe('POST /api/tables/:tableId/close', () => {
  it('refuses a missing or non-string visitId with VALIDATION_FAILED', async () => {
    const created = app();
    for (const body of [{}, { visitId: 42 }, { visitId: null }, { visitId: '' }]) {
      const res = await (await staff(created.app)).post('/api/tables/3/close').send(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
  });

  it('closes a finished table and answers { tableId, visitId, closedAt }', async () => {
    const created = app();
    const order = place(created.ctx, 3, [['garden-soup', 1]]);
    complete(created.ctx, order.number);
    const res = await (await staff(created.app)).post('/api/tables/3/close').send({ visitId: order.visitId });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ tableId: 3, visitId: order.visitId, closedAt: expect.any(String) });
    const bill = await (await staff(created.app)).get('/api/tables/3/bill');
    expect(bill.body).toMatchObject({ visitId: null, orderCount: 0 });

    const again = await (await staff(created.app)).post('/api/tables/3/close').send({ visitId: order.visitId });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('TABLE_CLOSED');
  });

  it('refuses ORDERS_STILL_OPEN with details.openOrders while an order is open', async () => {
    const created = app();
    const open = place(created.ctx, 4, [['iced-coffee', 1]]);
    const res = await (await staff(created.app)).post('/api/tables/4/close').send({ visitId: open.visitId });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'ORDERS_STILL_OPEN', details: { openOrders: [open.number] } });
    expect(typeof res.body.error.message).toBe('string');
  });

  it('serialises a close racing a placement: whichever commits first wins, and no order is archived unseen (BR2.2)', async () => {
    const created = app();
    // The placement commits first: the close names the new order.
    const first = place(created.ctx, 5, [['chicken-burger', 1]]);
    complete(created.ctx, first.number);
    const placed = await (await staff(created.app)).post('/api/tables/5/orders').send(placeBody(first.visitId));
    expect(placed.status).toBe(201);
    const refused = await (await staff(created.app)).post('/api/tables/5/close').send({ visitId: first.visitId });
    expect(refused.body.error).toMatchObject({ code: 'ORDERS_STILL_OPEN', details: { openOrders: [placed.body.number] } });

    // The close commits first: the placement for that visit gets TABLE_CLOSED.
    const other = place(created.ctx, 6, [['garden-soup', 1]]);
    complete(created.ctx, other.number);
    const closed = await (await staff(created.app)).post('/api/tables/6/close').send({ visitId: other.visitId });
    expect(closed.status).toBe(200);
    const late = await (await staff(created.app)).post('/api/tables/6/orders').send(placeBody(other.visitId));
    expect(late.status).toBe(409);
    expect(late.body.error.code).toBe('TABLE_CLOSED');

    // Sent together: exactly one of the two outcomes, never a closed visit holding an open order.
    const third = place(created.ctx, 7, [['garden-soup', 1]]);
    complete(created.ctx, third.number);
    const [placement, close] = await Promise.all([
      (await staff(created.app)).post('/api/tables/7/orders').send(placeBody(third.visitId)),
      (await staff(created.app)).post('/api/tables/7/close').send({ visitId: third.visitId }),
    ]);
    if (placement.status === 201) {
      expect(close.body.error).toMatchObject({ code: 'ORDERS_STILL_OPEN', details: { openOrders: [placement.body.number] } });
    } else {
      expect(close.status).toBe(200);
      expect(placement.body.error.code).toBe('TABLE_CLOSED');
    }
  });
});

describe('table.closed on the live stream', () => {
  const dbFile = testDbFile('u4-api-stream');
  let server: Awaited<ReturnType<typeof startTestServer>>;

  beforeAll(async () => {
    resetDb(dbFile);
    server = await startTestServer({ dbFile });
  });
  afterAll(async () => {
    await server.stop();
    resetDb(dbFile);
  });

  it('reaches a diner stream of that table within 2 seconds of the close', async () => {
    const { ctx } = server.created;
    const order = place(ctx, 8, [['fresh-lemonade', 1]]);
    complete(ctx, order.number);

    const controller = new AbortController();
    const stream = await fetch(`${server.baseUrl}/api/events?tableId=8`, { signal: controller.signal });
    expect(stream.status).toBe(200);
    const reader = stream.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    const readUntil = async (event: string, deadline: number) => {
      while (Date.now() < deadline) {
        const found = parseSse(buffer.slice(0, buffer.lastIndexOf('\n\n') + 2)).find((m) => m.event === event);
        if (found) return found;
        const { value, done } = await Promise.race([
          reader.read(),
          new Promise<{ value: undefined; done: true }>((resolve) => setTimeout(() => resolve({ value: undefined, done: true }), deadline - Date.now())),
        ]);
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
      }
      return parseSse(buffer.slice(0, buffer.lastIndexOf('\n\n') + 2)).find((m) => m.event === event);
    };
    try {
      expect(await readUntil('stream.hello', Date.now() + 2000)).toBeDefined();
      const cookie = await staffCookie(server.created.app);
      const started = Date.now();
      const res = await fetch(`${server.baseUrl}/api/tables/8/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify({ visitId: order.visitId }),
      });
      expect(res.status).toBe(200);
      const closedAt = ((await res.json()) as { closedAt: string }).closedAt;
      const event = await readUntil('table.closed', started + 2000);
      expect(event, 'table.closed within 2 seconds').toBeDefined();
      expect(event!.data).toMatchObject({ type: 'table.closed', tableId: 8, data: { visitId: order.visitId, closedAt } });
    } finally {
      controller.abort();
    }
  });
});
