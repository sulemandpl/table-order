// U8 Recovery API (C13, C16; BR21 to BR24, BR26.1) against the real app on its own temporary database: every
// request goes through Express, the staff sign-in (PIN from STAFF_PIN, never written in a file) and the real
// components. The recovery clock moves only through the test route, which exists only with ENABLE_TEST_HOOKS=1.
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { createTestApp, resetDb, testDbFile } from '../helpers/server.ts';
import { staffAgent } from '../helpers/staff.ts';
import { eventTypes, placeOn, recoveryOf, storeOffer, storedEvents, useFreshApp } from './fixtures.ts';

type Line = { lineId: string; itemId: string; state: string; removedReason: string | null; unitPriceCents: number };
type OrderBody = { number: number; visitId: string; status: string; subtotalCents: number; lines: Line[] };
type Offer = { offerId: string; tableId: number; visitId: string; number: number; lineId: string; kind: string; status: string; settledBy: string | null; alternatives: Array<{ itemId: string }> };

const RISOTTO = { itemId: 'mushroom-risotto', quantity: 1, choiceIds: ['spice:medium'] };
const SIX_MINUTES = 6 * 60_000;

async function order(app: Express, tableId: number, lines: unknown[], visitId: string | null = null): Promise<OrderBody> {
  const res = await request(app).post(`/api/tables/${tableId}/orders`).send({ visitId, idempotencyKey: randomUUID(), lines });
  expect(res.status).toBe(201);
  return res.body as OrderBody;
}

async function mark(staff: Awaited<ReturnType<typeof staffAgent>>, itemId: string, kind: string): Promise<Offer[]> {
  const res = await staff.post('/api/recovery/marks').send({ itemId, kind });
  expect(res.status).toBe(201);
  return (res.body as { offers: Offer[] }).offers;
}

const answerOf = (app: Express, offer: Offer, body: Record<string, unknown>) =>
  request(app).post(`/api/offers/${offer.offerId}/answer`).send({ tableId: offer.tableId, visitId: offer.visitId, ...body });

async function ordersOf(app: Express, tableId: number): Promise<OrderBody[]> {
  return ((await request(app).get(`/api/tables/${tableId}/orders`)).body as { orders: OrderBody[] }).orders;
}

async function moveTo(staff: Awaited<ReturnType<typeof staffAgent>>, number: number, steps: Array<[string, string]>) {
  for (const [from, to] of steps) expect((await staff.post(`/api/orders/${number}/status`).send({ from, to })).status).toBe(200);
}

async function passFiveMinutes(app: Express) {
  expect((await request(app).post('/api/test/recovery/clock').send({ offsetMs: SIX_MINUTES })).status).toBe(200);
  const res = await request(app).post('/api/test/recovery/settle-now').send({});
  expect(res.status).toBe(200);
  expect((await request(app).post('/api/test/recovery/clock').send({ offsetMs: 0 })).status).toBe(200);
  return res.body as { settled: string[]; closed: string[]; failed: string[] };
}

describe('Recovery API (U8, C16)', () => {
  const created = useFreshApp('u8-recovery-api');

  it('a mark reaches every open order holding the dish, and not a Completed one (AC6.1.1)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const three = await order(app, 3, [RISOTTO]);
    const nine = await order(app, 9, [RISOTTO, { itemId: 'iced-coffee', quantity: 1 }]);
    const done = await order(app, 5, [RISOTTO]);
    await moveTo(staff, done.number, [['PENDING', 'PREPARING'], ['PREPARING', 'COMPLETED']]);
    await moveTo(staff, nine.number, [['PENDING', 'PREPARING']]);
    const offers = await mark(staff, 'mushroom-risotto', 'unavailable');
    expect(offers.map((o) => [o.tableId, o.number, o.lineId]).sort()).toEqual(
      [[3, three.number, three.lines[0].lineId], [9, nine.number, nine.lines[0].lineId]].sort(),
    );
    expect(offers.every((o) => o.status === 'open' && o.alternatives.length > 0)).toBe(true);
    expect(eventTypes(created().ctx).filter((type) => type === 'recovery.offered')).toHaveLength(2);
  });

  it('unavailable marks the dish Sold out on the Menu; delayed leaves it orderable (AC6.1.2, AC6.1.3)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    await order(app, 3, [RISOTTO, { itemId: 'chicken-burger', quantity: 1 }]);
    await mark(staff, 'chicken-burger', 'delayed');
    await mark(staff, 'mushroom-risotto', 'unavailable');
    const items = ((await request(app).get('/api/menu')).body as { categories: Array<{ items: Array<{ id: string; soldOut: boolean }> }> }).categories.flatMap((c) => c.items);
    expect(items.find((item) => item.id === 'mushroom-risotto')?.soldOut).toBe(true);
    expect(items.find((item) => item.id === 'chicken-burger')?.soldOut).toBe(false);
  });

  it('marking the same dish twice adds no offer; delayed then unavailable upgrades the offer in place (BR21.1)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    await order(app, 3, [RISOTTO]);
    const [delayed] = await mark(staff, 'mushroom-risotto', 'delayed');
    expect(await mark(staff, 'mushroom-risotto', 'delayed')).toEqual([]);
    const [upgraded] = await mark(staff, 'mushroom-risotto', 'unavailable');
    expect(upgraded).toMatchObject({ offerId: delayed.offerId, kind: 'unavailable', status: 'open' });
    expect(await mark(staff, 'mushroom-risotto', 'unavailable')).toEqual([]);
    const open = (await staff.get('/api/recovery/marks')).body as { offers: Offer[] };
    expect(open.offers.map((o) => [o.offerId, o.kind])).toEqual([[delayed.offerId, 'unavailable']]);
  });

  it('a swap changes the line through Ordering and the total never rises (AC6.3.1, AC6.3.3)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const placed = await order(app, 3, [RISOTTO]);
    const [offer] = await mark(staff, 'mushroom-risotto', 'unavailable');
    const res = await answerOf(app, offer, { choice: 'swap', itemId: 'chicken-burger' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'swapped', settledBy: 'diner', chosenItemId: 'chicken-burger' });
    const [after] = await ordersOf(app, 3);
    expect(after.lines.map((line) => [line.itemId, line.state])).toEqual([['mushroom-risotto', 'removed'], ['chicken-burger', 'changed']]);
    expect(after.subtotalCents).toBeLessThanOrEqual(placed.subtotalCents);
    expect(storedEvents(created().ctx).filter((e) => e.type === 'recovery.settled').map((e) => e.data)).toEqual([
      { offerId: offer.offerId, outcome: 'swapped', by: 'diner', chosenItemId: 'chicken-burger' },
    ]);
  });

  it('remove takes the line off; the last line cancels the order, with one recovery.settled (AC6.4.1, AC6.4.2)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const placed = await order(app, 3, [RISOTTO]);
    const [offer] = await mark(staff, 'mushroom-risotto', 'unavailable');
    expect((await answerOf(app, offer, { choice: 'remove' })).body).toMatchObject({ status: 'removed', settledBy: 'diner' });
    const [after] = await ordersOf(app, 3);
    expect(after).toMatchObject({ number: placed.number, status: 'CANCELLED' });
    expect(after.lines[0]).toMatchObject({ state: 'removed', removedReason: 'unavailable' });
    expect(eventTypes(created().ctx).filter((type) => type === 'recovery.settled')).toHaveLength(1);
  });

  it('keep waiting settles a delayed offer and changes nothing; it is refused on an unavailable one (AC6.4.3)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    await order(app, 3, [RISOTTO, { itemId: 'chicken-burger', quantity: 1 }]);
    const [delayed] = await mark(staff, 'mushroom-risotto', 'delayed');
    const [unavailable] = await mark(staff, 'chicken-burger', 'unavailable');
    expect((await answerOf(app, delayed, { choice: 'wait' })).body).toMatchObject({ status: 'kept', settledBy: 'diner' });
    const refused = await answerOf(app, unavailable, { choice: 'wait' });
    expect([refused.status, refused.body.error.code]).toEqual([400, 'VALIDATION_FAILED']);
    expect((await ordersOf(app, 3))[0].lines.map((line) => line.state)).toEqual(['active', 'active']);
  });

  it('two answers at once: one wins, the other gets 409 OFFER_SETTLED with the offer (AC6.5.3)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    await order(app, 3, [RISOTTO]);
    const [offer] = await mark(staff, 'mushroom-risotto', 'unavailable');
    const [a, b] = await Promise.all([
      answerOf(app, offer, { choice: 'swap', itemId: 'chicken-burger' }),
      answerOf(app, offer, { choice: 'swap', itemId: 'margherita-pizza' }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const lost = a.status === 409 ? a : b;
    expect(lost.body.error).toMatchObject({ code: 'OFFER_SETTLED', details: { offer: { offerId: offer.offerId, status: 'swapped' } } });
    expect((await ordersOf(app, 3))[0].lines.filter((line) => line.state === 'changed')).toHaveLength(1);
  });

  it('an offer answered from another table, a wrong visit or an unknown id is 404 (BR23.1)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    await order(app, 3, [RISOTTO]);
    await order(app, 9, [{ itemId: 'iced-coffee', quantity: 1 }]);
    const [offer] = await mark(staff, 'mushroom-risotto', 'unavailable');
    const nineVisit = (await ordersOf(app, 9))[0].visitId;
    for (const body of [{ tableId: 9, visitId: nineVisit }, { tableId: 3, visitId: 'old-visit' }]) {
      const res = await request(app).post(`/api/offers/${offer.offerId}/answer`).send({ ...body, choice: 'remove' });
      expect([res.status, res.body.error.code]).toEqual([404, 'NOT_FOUND']);
    }
    const unknown = await request(app).post('/api/offers/no-such-offer/answer').send({ tableId: 3, visitId: offer.visitId, choice: 'remove' });
    expect(unknown.status).toBe(404);
  });

  it('an old visit cannot answer or read the offers once the table is closed (BR23.5)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const placed = await order(app, 3, [RISOTTO]);
    const [offer] = await mark(staff, 'mushroom-risotto', 'delayed');
    expect((await request(app).get(`/api/tables/3/offers?visitId=${placed.visitId}`)).body.offers.map((o: Offer) => o.offerId)).toEqual([offer.offerId]);
    await moveTo(staff, placed.number, [['PENDING', 'PREPARING'], ['PREPARING', 'COMPLETED']]);
    expect((await staff.post('/api/tables/3/close').send({ visitId: placed.visitId })).status).toBe(200);
    const read = await request(app).get(`/api/tables/3/visits/${placed.visitId}/offers`);
    expect([read.status, read.body.error.code]).toEqual([409, 'TABLE_CLOSED']);
    expect((await answerOf(app, offer, { choice: 'wait' })).status).toBe(404);
  });

  it('a swap refused as sold out leaves the offer open and the line unchanged (BR23.2)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    await order(app, 3, [RISOTTO]);
    const [offer] = await mark(staff, 'mushroom-risotto', 'unavailable');
    expect((await staff.put('/api/menu/items/chicken-burger/availability').send({ soldOut: true })).status).toBe(200);
    const res = await answerOf(app, offer, { choice: 'swap', itemId: 'chicken-burger' });
    expect([res.status, res.body.error.code]).toEqual([409, 'ITEM_SOLD_OUT']);
    const open = (await staff.get('/api/recovery/marks')).body as { offers: Offer[] };
    expect(open.offers.map((o) => o.status)).toEqual(['open']);
    expect((await ordersOf(app, 3))[0].lines.map((line) => line.state)).toEqual(['active']);
  });

  it('a swap refused as dearer (the dish got pricier) leaves the offer open (BR23.2, AC6.3.3)', async () => {
    const { app, ctx } = created();
    const staff = await staffAgent(app);
    await order(app, 3, [RISOTTO]);
    const [offer] = await mark(staff, 'mushroom-risotto', 'unavailable');
    ctx.withWriteTransaction((tx) => tx.run("UPDATE items SET price_cents = 1500 WHERE id = 'chicken-burger'"));
    const res = await answerOf(app, offer, { choice: 'swap', itemId: 'chicken-burger' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION_FAILED', details: { reason: 'dearer' } });
    expect(ctx.withReadTransaction((tx) => recoveryOf(ctx).listOpen(tx)).map((o) => o.offerId)).toEqual([offer.offerId]);
  });

  it('a swap to a dish not offered is refused 400 (BR22.1)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    await order(app, 3, [RISOTTO]);
    const [offer] = await mark(staff, 'mushroom-risotto', 'unavailable');
    const res = await answerOf(app, offer, { choice: 'swap', itemId: 'iced-coffee' });
    expect([res.status, res.body.error.details.field]).toEqual([400, 'itemId']);
  });

  it('after 5 minutes with no phone open, unavailable is removed and delayed is kept (AC6.5.1, AC6.5.2)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    await order(app, 3, [RISOTTO, { itemId: 'chicken-burger', quantity: 1 }, { itemId: 'iced-coffee', quantity: 1 }]);
    const [unavailable] = await mark(staff, 'mushroom-risotto', 'unavailable');
    const [delayed] = await mark(staff, 'chicken-burger', 'delayed');
    const pass = await passFiveMinutes(app);
    expect(pass.settled.sort()).toEqual([unavailable.offerId, delayed.offerId].sort());
    const [after] = await ordersOf(app, 3);
    expect(after.lines.map((line) => [line.itemId, line.state, line.removedReason])).toEqual([
      ['mushroom-risotto', 'removed', 'unavailable'],
      ['chicken-burger', 'active', null],
      ['iced-coffee', 'active', null],
    ]);
    const settled = storedEvents(created().ctx).filter((e) => e.type === 'recovery.settled').map((e) => [e.data.outcome, e.data.by]);
    expect(settled.sort()).toEqual([['kept', 'timeout'], ['removed', 'timeout']]);
  });

  it('an order Completed first closes its offer as order-finished; the settle check then does nothing (BR23.4)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const placed = await order(app, 3, [RISOTTO]);
    await mark(staff, 'mushroom-risotto', 'delayed');
    await moveTo(staff, placed.number, [['PENDING', 'PREPARING'], ['PREPARING', 'COMPLETED']]);
    const settled = storedEvents(created().ctx).filter((e) => e.type === 'recovery.settled').map((e) => [e.data.outcome, e.data.by]);
    expect(settled).toEqual([['closed', 'order-finished']]);
    expect(await passFiveMinutes(app)).toEqual({ settled: [], closed: [], failed: [] });
  });

  it('the marks need the staff sign-in: 401 SIGN_IN_REQUIRED without it', async () => {
    const { app } = created();
    for (const res of [await request(app).get('/api/recovery/marks'), await request(app).post('/api/recovery/marks').send({ itemId: 'mushroom-risotto', kind: 'unavailable' })]) {
      expect([res.status, res.body.error.code]).toEqual([401, 'SIGN_IN_REQUIRED']);
    }
    expect(eventTypes(created().ctx)).not.toContain('recovery.offered');
  });

  it('refuses bad mark bodies at the boundary: 400 naming the field, 404 for an unknown dish (C16)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    for (const [body, field] of [
      [{ kind: 'unavailable' }, 'itemId'],
      [{ itemId: 'mushroom-risotto', kind: 'gone' }, 'kind'],
      [{ itemId: 7, kind: 'delayed' }, 'itemId'],
    ] as Array<[unknown, string]>) {
      const res = await staff.post('/api/recovery/marks').send(body as object);
      expect([res.status, res.body.error.details.field]).toEqual([400, field]);
    }
    const unknown = await staff.post('/api/recovery/marks').send({ itemId: 'no-such-dish', kind: 'unavailable' });
    expect([unknown.status, unknown.body.error.code]).toEqual([404, 'ITEM_NOT_FOUND']);
  });

  it('refuses bad answer bodies at the boundary with 400 naming the field (C16)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    await order(app, 3, [RISOTTO]);
    const [offer] = await mark(staff, 'mushroom-risotto', 'unavailable');
    for (const [body, field] of [
      [{ tableId: 11, visitId: offer.visitId, choice: 'remove' }, 'tableId'],
      [{ tableId: 3, choice: 'remove' }, 'visitId'],
      [{ tableId: 3, visitId: offer.visitId, choice: 'later' }, 'choice'],
      [{ tableId: 3, visitId: offer.visitId, choice: 'swap' }, 'itemId'],
    ] as Array<[Record<string, unknown>, string]>) {
      const res = await request(app).post(`/api/offers/${offer.offerId}/answer`).send(body);
      expect([res.status, res.body.error.details.field]).toEqual([400, field]);
    }
    const visitMissing = await request(app).get('/api/tables/3/offers');
    expect([visitMissing.status, visitMissing.body.error.details.field]).toEqual([400, 'visitId']);
  });

  it('a mark skips an open order left on a visit that is already closed (BR23.5)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    await order(app, 4, [RISOTTO]);
    expect((await request(app).post('/api/test/tables/4/close-visit')).status).toBe(200);
    const live = await order(app, 6, [RISOTTO]);
    const offers = await mark(staff, 'mushroom-risotto', 'unavailable');
    expect(offers.map((o) => [o.tableId, o.visitId])).toEqual([[6, live.visitId]]);
  });

  it('a phone reads only its own visit\'s offers (BR23.5)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const three = await order(app, 3, [RISOTTO]);
    const nine = await order(app, 9, [RISOTTO]);
    await mark(staff, 'mushroom-risotto', 'delayed');
    const res = await request(app).get(`/api/tables/9/offers?visitId=${nine.visitId}`);
    expect(res.body.offers.map((o: Offer) => o.tableId)).toEqual([9]);
    const wrong = await request(app).get(`/api/tables/9/offers?visitId=${three.visitId}`);
    expect([wrong.status, wrong.body.error.code]).toEqual([409, 'TABLE_CLOSED']);
  });
});

describe('Recovery test hooks and start-up (U8)', () => {
  it('has no clock or settle-now route without ENABLE_TEST_HOOKS', async () => {
    const dbFile = testDbFile('u8-recovery-nohooks');
    resetDb(dbFile);
    const created = await createTestApp({ dbFile, enableTestHooks: false });
    try {
      expect((await request(created.app).post('/api/test/recovery/clock').send({ offsetMs: SIX_MINUTES })).status).toBe(404);
      expect((await request(created.app).post('/api/test/recovery/settle-now').send({})).status).toBe(404);
      expect(() => recoveryOf(created).clock.setClockForTests(1)).toThrow();
    } finally {
      created.close();
      resetDb(dbFile);
    }
  });

  it('settles an offer already overdue at start-up, before the server serves (BR23.3)', async () => {
    const dbFile = testDbFile('u8-recovery-startup');
    resetDb(dbFile);
    const first = await createTestApp({ dbFile });
    let offerId = '';
    try {
      const placed = placeOn(first.ctx, 3, [RISOTTO, { itemId: 'iced-coffee', quantity: 1 }]);
      const markedAt = new Date(Date.now() - SIX_MINUTES).toISOString();
      offerId = storeOffer(first.ctx, placed, { markedAt, expiresAt: new Date(Date.now() - 60_000).toISOString() });
    } finally {
      first.close();
    }
    const second = await createTestApp({ dbFile });
    try {
      const offers = second.ctx.withReadTransaction((tx) => recoveryOf(second).listOpen(tx));
      expect(offers).toEqual([]);
      const [after] = (await request(second.app).get('/api/tables/3/orders')).body.orders as OrderBody[];
      expect(after.lines.map((line) => [line.state, line.removedReason])).toEqual([['removed', 'unavailable'], ['active', null]]);
      expect(storedEvents(second.ctx).find((e) => e.type === 'recovery.settled')?.data).toMatchObject({ offerId, outcome: 'removed', by: 'timeout' });
    } finally {
      second.close();
      resetDb(dbFile);
    }
  });
});
