// U9 Ratings API (C13 ratings.saved, C17; BR27, BR28) against the real app on its own temporary database: every
// request goes through Express, the staff sign-in (PIN from STAFF_PIN, never written in a file) and the real
// components. Orders are placed, completed and tables closed through the real API. "Yesterday" comes from moving
// U9's clock with setClockForTests (NODE_ENV=test only).
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import type { Express } from 'express';
import { setClockForTests } from '../../server/components/sales-report/localDay.ts';
import { staffAgent } from '../helpers/staff.ts';
import { BURGER, COFFEE, PIZZA, storedEvents, useFreshApp, type V2Line } from './fixtures.ts';

type Staff = Awaited<ReturnType<typeof staffAgent>>;
type OrderBody = { number: number; visitId: string; lines: Array<{ lineId: string; itemId: string }> };
type Dish = { itemId: string; name: string; rating: string | null };

const PHONE = 'phone-0123456789abcdef';
const OTHER_PHONE = 'phone-fedcba9876543210';
const DAY = 24 * 3_600_000;

async function order(app: Express, tableId: number, lines: V2Line[], visitId: string | null = null): Promise<OrderBody> {
  const res = await request(app).post(`/api/tables/${tableId}/orders`).send({ visitId, idempotencyKey: randomUUID(), lines });
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body as OrderBody;
}

async function complete(staff: Staff, number: number): Promise<void> {
  expect((await staff.post(`/api/orders/${number}/status`).send({ from: 'PENDING', to: 'PREPARING' })).status).toBe(200);
  expect((await staff.post(`/api/orders/${number}/status`).send({ from: 'PREPARING', to: 'COMPLETED' })).status).toBe(200);
}

async function close(staff: Staff, tableId: number, visitId: string): Promise<void> {
  const res = await staff.post(`/api/tables/${tableId}/close`).send({ visitId });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
}

/** One order on the table, completed, and the table closed: answers the closed visit. */
async function closedVisit(app: Express, staff: Staff, tableId: number, lines: V2Line[]): Promise<OrderBody> {
  const placed = await order(app, tableId, lines);
  await complete(staff, placed.number);
  await close(staff, tableId, placed.visitId);
  return placed;
}

const listOf = (app: Express, tableId: number, visitId: string, phoneId = PHONE) =>
  request(app).get(`/api/tables/${tableId}/visits/${visitId}/ratings`).query({ phoneId });

const rate = (app: Express, tableId: number, visitId: string, itemId: string, rating: string, phoneId = PHONE) =>
  request(app).put(`/api/tables/${tableId}/visits/${visitId}/ratings/${itemId}`).send({ phoneId, rating });

describe('Ratings API (U9, C17)', () => {
  const created = useFreshApp('u9-ratings-api');
  afterEach(() => setClockForTests(0));

  it('lists one row per billed dish after the table closes, named from the menu, unrated (AC10.1.1)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const placed = await closedVisit(app, staff, 4, [BURGER, COFFEE]);
    const res = await listOf(app, 4, placed.visitId);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      dishes: [
        { itemId: 'chicken-burger', name: 'Chicken Burger', rating: null },
        { itemId: 'iced-coffee', name: 'Iced Coffee', rating: null },
      ],
    });
  });

  it('leaves out a removed line and a cancelled order; the same dish on two lines or with other options is one row (AC10.1.4, BR27.2)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const first = await order(app, 4, [BURGER, { itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:hot'] }, COFFEE]);
    const cancelled = await order(app, 4, [PIZZA], first.visitId);
    expect((await request(app).post(`/api/tables/4/orders/${cancelled.number}/cancel`)).status).toBe(200);
    created().ctx.withWriteTransaction((tx) => created().ctx.services.ordering.removeLine(tx, first.number, first.lines[2].lineId, 'diner'));
    await complete(staff, first.number);
    await close(staff, 4, first.visitId);
    const dishes = (await listOf(app, 4, first.visitId)).body.dishes as Dish[];
    expect(dishes.map((dish) => dish.itemId)).toEqual(['chicken-burger']);
  });

  it('rates a dish and replaces the rating on a later tap; a reload with the same phone id shows the choices (AC10.1.2, AC10.1.3)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const placed = await closedVisit(app, staff, 4, [BURGER, COFFEE]);
    const first = await rate(app, 4, placed.visitId, 'chicken-burger', 'happy');
    expect(first.status).toBe(200);
    expect(first.body).toMatchObject({ itemId: 'chicken-burger', rating: 'happy' });
    expect((await rate(app, 4, placed.visitId, 'chicken-burger', 'unhappy')).status).toBe(200);
    expect((await listOf(app, 4, placed.visitId)).body.dishes).toEqual([
      { itemId: 'chicken-burger', name: 'Chicken Burger', rating: 'unhappy' },
      { itemId: 'iced-coffee', name: 'Iced Coffee', rating: null },
    ]);
    // another phone sees its own (none)
    expect(((await listOf(app, 4, placed.visitId, OTHER_PHONE)).body.dishes as Dish[]).every((dish) => dish.rating === null)).toBe(true);
  });

  it('refuses an open visit with RATING_NOT_ALLOWED (BR27.1)', async () => {
    const { app } = created();
    const placed = await order(app, 4, [BURGER]);
    for (const res of [await listOf(app, 4, placed.visitId), await rate(app, 4, placed.visitId, 'chicken-burger', 'happy')]) {
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('RATING_NOT_ALLOWED');
    }
  });

  it('refuses an older visit once the next one opens, and another table asking for this visit (AC10.1.3, BR27.1)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const placed = await closedVisit(app, staff, 4, [BURGER]);
    expect((await rate(app, 6, placed.visitId, 'chicken-burger', 'happy')).body.error.code).toBe('RATING_NOT_ALLOWED');
    await order(app, 4, [COFFEE]); // the next guests' first order opens a new visit
    const res = await rate(app, 4, placed.visitId, 'chicken-burger', 'happy');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('RATING_NOT_ALLOWED');
    expect((await listOf(app, 4, placed.visitId)).body.error.code).toBe('RATING_NOT_ALLOWED');
  });

  it('refuses a dish that was not on the visit (AC10.1.5), and an unknown table with TABLE_NOT_FOUND', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const placed = await closedVisit(app, staff, 4, [BURGER]);
    const res = await rate(app, 4, placed.visitId, 'margherita-pizza', 'happy');
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'RATING_NOT_ALLOWED', details: { itemId: 'margherita-pizza' } });
    expect((await rate(app, 11, placed.visitId, 'chicken-burger', 'happy')).body.error.code).toBe('TABLE_NOT_FOUND');
  });

  it('answers 400 VALIDATION_FAILED for a bad phone id or smiley, and saves nothing (BR27.3)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const placed = await closedVisit(app, staff, 4, [BURGER]);
    for (const [phoneId, rating, field] of [
      ['short', 'happy', 'phoneId'],
      ['has spaces in it!', 'happy', 'phoneId'],
      ['x'.repeat(65), 'happy', 'phoneId'],
      [PHONE, 'great', 'rating'],
    ]) {
      const res = await rate(app, 4, placed.visitId, 'chicken-burger', rating, phoneId);
      expect(res.status, `${phoneId} ${rating}`).toBe(400);
      expect(res.body.error).toMatchObject({ code: 'VALIDATION_FAILED', details: { field } });
    }
    expect((await request(app).get(`/api/tables/4/visits/${placed.visitId}/ratings`)).body.error.code).toBe('VALIDATION_FAILED');
    expect(((await listOf(app, 4, placed.visitId)).body.dishes as Dish[])[0].rating).toBeNull();
  });

  it('takes ratings from at most 12 phone ids per visit: the 13th is refused, the first 12 can still change theirs (BR27.3)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const placed = await closedVisit(app, staff, 4, [BURGER]);
    const phones = Array.from({ length: 13 }, (_u, i) => `phone-number-${String(i).padStart(2, '0')}`);
    for (const phone of phones.slice(0, 12)) expect((await rate(app, 4, placed.visitId, 'chicken-burger', 'happy', phone)).status).toBe(200);
    const thirteenth = await rate(app, 4, placed.visitId, 'chicken-burger', 'happy', phones[12]);
    expect(thirteenth.status).toBe(409);
    expect(thirteenth.body.error.code).toBe('RATING_NOT_ALLOWED');
    expect((await rate(app, 4, placed.visitId, 'chicken-burger', 'unhappy', phones[0])).status).toBe(200);
  });

  it('publishes ratings.saved { itemId, date } on the staff stream only (C13)', async () => {
    const { app, ctx } = created();
    const staff = await staffAgent(app);
    const placed = await closedVisit(app, staff, 4, [BURGER]);
    await rate(app, 4, placed.visitId, 'chicken-burger', 'happy');
    const saved = storedEvents(ctx).filter((event) => event.type === 'ratings.saved');
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ tableId: null, staffOnly: true, data: { itemId: 'chicken-burger' } });
    expect(saved[0].data.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("counts today's ratings with best and worst, and leaves out ratings last saved yesterday (AC10.2.1, AC10.2.2, AC10.2.4)", async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const one = await closedVisit(app, staff, 4, [BURGER, COFFEE, PIZZA]);
    const two = await closedVisit(app, staff, 6, [BURGER, COFFEE]);
    // yesterday: two pizza ratings that are not changed today
    setClockForTests(-DAY);
    await rate(app, 4, one.visitId, 'margherita-pizza', 'unhappy');
    await rate(app, 4, one.visitId, 'margherita-pizza', 'unhappy', OTHER_PHONE);
    // ... and one burger rating that is changed today, so it counts today
    await rate(app, 6, two.visitId, 'chicken-burger', 'unhappy', OTHER_PHONE);
    setClockForTests(0);
    await rate(app, 4, one.visitId, 'chicken-burger', 'happy');
    await rate(app, 6, two.visitId, 'chicken-burger', 'happy', OTHER_PHONE);
    await rate(app, 4, one.visitId, 'iced-coffee', 'unhappy');
    await rate(app, 6, two.visitId, 'iced-coffee', 'neutral');
    const res = await staff.get('/api/ratings/today');
    expect(res.status).toBe(200);
    const body = res.body as { date: string; dishes: Array<{ name: string; happy: number; neutral: number; unhappy: number; score: number }>; best: Array<{ name: string }>; worst: Array<{ name: string }>; enoughRatings: boolean };
    expect(body.dishes.map((d) => [d.name, d.happy, d.neutral, d.unhappy, d.score])).toEqual([
      ['Chicken Burger', 2, 0, 0, 1],
      ['Iced Coffee', 0, 1, 1, -0.5],
    ]);
    expect(body.enoughRatings).toBe(true);
    expect(body.best.map((d) => d.name)).toEqual(['Chicken Burger', 'Iced Coffee']);
    expect(body.worst.map((d) => d.name)).toEqual(['Iced Coffee', 'Chicken Burger']);
  });

  it('says not enough ratings with fewer than 2 dishes rated twice (AC10.2.3)', async () => {
    const { app } = created();
    const staff = await staffAgent(app);
    const placed = await closedVisit(app, staff, 4, [BURGER, COFFEE]);
    await rate(app, 4, placed.visitId, 'chicken-burger', 'happy');
    await rate(app, 4, placed.visitId, 'chicken-burger', 'happy', OTHER_PHONE);
    await rate(app, 4, placed.visitId, 'iced-coffee', 'happy');
    const body = (await staff.get('/api/ratings/today')).body as { enoughRatings: boolean; best: unknown[]; worst: unknown[]; dishes: unknown[] };
    expect(body).toMatchObject({ enoughRatings: false, best: [], worst: [] });
    expect(body.dishes).toHaveLength(2);
  });

  it('answers SIGN_IN_REQUIRED for GET /api/ratings/today without a sign-in; the diner routes need none (BR30.1)', async () => {
    const { app } = created();
    const res = await request(app).get('/api/ratings/today');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ error: { code: 'SIGN_IN_REQUIRED', message: expect.any(String) } });
    const staff = await staffAgent(app);
    const placed = await closedVisit(app, staff, 4, [BURGER]);
    expect((await listOf(app, 4, placed.visitId)).status).toBe(200);
  });
});
