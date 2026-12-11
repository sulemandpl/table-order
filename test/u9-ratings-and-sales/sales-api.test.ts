// U9 Sales API (C18; BR29, BR30.1) against the real app on its own temporary database, signed in with the staff
// PIN (from STAFF_PIN, never written in a file). Visits on known days are seeded straight into this test's database
// with known opened, placed, Completed and closed times; U9's clock is moved with setClockForTests (NODE_ENV=test).
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { setClockForTests, today } from '../../server/components/sales-report/localDay.ts';
import { staffAgent } from '../helpers/staff.ts';
import { BURGER, COFFEE, LEMONADE, PIZZA, at, billingReads, daysBefore, placeOn, seedVisit, useFreshApp } from './fixtures.ts';

type Day = {
  date: string;
  visits: number;
  takingsCents: number;
  topDishes: Array<{ itemId: string; name: string; quantity: number }>;
  avgMinutesToCompleted: number | null;
  allCancelled: boolean;
};

const DAY = 24 * 3_600_000;

describe('Sales API (U9, C18)', () => {
  const created = useFreshApp('u9-sales-api');
  afterEach(() => setClockForTests(0));

  async function days(): Promise<Day[]> {
    const staff = await staffAgent(created().app);
    const res = await staff.get('/api/sales/days');
    expect(res.status).toBe(200);
    return (res.body as { days: Day[] }).days;
  }

  it('lists the last 30 local days newest first, today included, empty days too (AC11.1.1, BR29.3)', async () => {
    const list = await days();
    expect(list).toHaveLength(30);
    expect(list[0].date).toBe(today());
    expect(list[29].date).toBe(daysBefore(today(), 29));
    expect(list.map((d) => d.date)).toEqual([...list.map((d) => d.date)].sort().reverse());
    expect(list[5]).toEqual({ date: daysBefore(today(), 5), visits: 0, takingsCents: 0, topDishes: [], avgMinutesToCompleted: null, allCancelled: false });
  });

  it('counts a visit on the local day it closed, not the day it opened (BR29.1)', async () => {
    const { ctx } = created();
    const yesterday = daysBefore(today(), 1);
    const twoAgo = daysBefore(today(), 2);
    seedVisit(ctx, 4, [{ lines: [BURGER] }], { openedAt: at(twoAgo, 23, 30), closedAt: at(yesterday, 0, 30) });
    const list = await days();
    expect(list.find((d) => d.date === yesterday)?.visits).toBe(1);
    expect(list.find((d) => d.date === twoAgo)?.visits).toBe(0);
    // with the clock moved a day on, the same visit is two days ago
    setClockForTests(DAY);
    const moved = await days();
    expect(moved[2]).toMatchObject({ date: yesterday, visits: 1 });
  });

  it('never counts a table that is still open (AC11.1.4)', async () => {
    const { ctx } = created();
    placeOn(ctx, 5, [BURGER, PIZZA]);
    const [todayRow] = await days();
    expect(todayRow).toMatchObject({ visits: 0, takingsCents: 0, topDishes: [] });
  });

  it("adds the bills' totals as takings, the same figures as the visit bills (AC11.1.2, NFR6)", async () => {
    const { ctx } = created();
    const date = daysBefore(today(), 3);
    const a = seedVisit(ctx, 4, [{ lines: [BURGER, { ...COFFEE, quantity: 2 }] }], { openedAt: at(date, 12), closedAt: at(date, 13) });
    const b = seedVisit(ctx, 6, [{ lines: [PIZZA] }, { lines: [LEMONADE], status: 'CANCELLED' }], { openedAt: at(date, 19), closedAt: at(date, 20) });
    const bills = ctx.withReadTransaction((tx) => [a, b].map((visit) => billingReads(ctx).getVisitBill(tx, visit.visitId).totalCents));
    const row = (await days()).find((d) => d.date === date)!;
    expect(row.visits).toBe(2);
    expect(row.takingsCents).toBe(bills[0] + bills[1]);
    expect(row.takingsCents).toBe(1350 + 900 + 1200);
  });

  it('names the 3 best sellers by quantity, then takings (AC11.1.2)', async () => {
    const { ctx } = created();
    const date = daysBefore(today(), 2);
    seedVisit(ctx, 4, [{ lines: [{ ...COFFEE, quantity: 3 }, BURGER, PIZZA] }], { openedAt: at(date, 12), closedAt: at(date, 13) });
    seedVisit(ctx, 6, [{ lines: [BURGER, { ...LEMONADE, quantity: 1 }] }], { openedAt: at(date, 18), closedAt: at(date, 19) });
    const row = (await days()).find((d) => d.date === date)!;
    expect(row.topDishes).toEqual([
      { itemId: 'iced-coffee', name: 'Iced Coffee', quantity: 3 },
      { itemId: 'chicken-burger', name: 'Chicken Burger', quantity: 2 },
      { itemId: 'margherita-pizza', name: 'Margherita Pizza', quantity: 1 },
    ]);
  });

  it('averages order to Completed in whole minutes; a day with no Completed order is null (AC11.1.2, AC11.1.3)', async () => {
    const { ctx } = created();
    const done = daysBefore(today(), 4);
    const notDone = daysBefore(today(), 6);
    seedVisit(ctx, 4, [{ lines: [BURGER], minutes: 12 }, { lines: [COFFEE], minutes: 15 }], { openedAt: at(done, 12), closedAt: at(done, 13) });
    seedVisit(ctx, 4, [{ lines: [PIZZA], minutes: 10, status: 'PREPARING' }], { openedAt: at(notDone, 12), closedAt: at(notDone, 13) });
    const list = await days();
    expect(list.find((d) => d.date === done)?.avgMinutesToCompleted).toBe(14); // 13.5 rounds to 14
    expect(list.find((d) => d.date === notDone)?.avgMinutesToCompleted).toBeNull();
  });

  it('marks a day whose visits had only cancelled orders: $0.00, no best sellers, null, allCancelled (AC11.1.3)', async () => {
    const { ctx } = created();
    const date = daysBefore(today(), 7);
    seedVisit(ctx, 4, [{ lines: [BURGER], status: 'CANCELLED' }], { openedAt: at(date, 12), closedAt: at(date, 13) });
    seedVisit(ctx, 6, [{ lines: [COFFEE], status: 'CANCELLED' }], { openedAt: at(date, 14), closedAt: at(date, 15) });
    expect((await days()).find((d) => d.date === date)).toEqual({ date, visits: 2, takingsCents: 0, topDishes: [], avgMinutesToCompleted: null, allCancelled: true });
  });

  it("lists a day's closed visits, latest closed first, with table, times and total; a day without visits is empty (AC11.2.1, AC11.2.2)", async () => {
    const { ctx, app } = created();
    const date = daysBefore(today(), 1);
    const early = seedVisit(ctx, 5, [{ lines: [BURGER] }], { openedAt: at(date, 12, 12), closedAt: at(date, 12, 58) });
    const late = seedVisit(ctx, 7, [{ lines: [PIZZA, COFFEE] }], { openedAt: at(date, 21, 2), closedAt: at(date, 22, 15) });
    seedVisit(ctx, 2, [{ lines: [BURGER] }], { openedAt: at(daysBefore(today(), 2), 20), closedAt: at(daysBefore(today(), 2), 21) });
    const staff = await staffAgent(app);
    const res = await staff.get(`/api/sales/days/${date}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      date,
      takingsCents: 1350 + 1200 + 450,
      visits: [
        { visitId: late.visitId, tableId: 7, openedAt: at(date, 21, 2).toISOString(), closedAt: at(date, 22, 15).toISOString(), totalCents: 1650 },
        { visitId: early.visitId, tableId: 5, openedAt: at(date, 12, 12).toISOString(), closedAt: at(date, 12, 58).toISOString(), totalCents: 1350 },
      ],
    });
    expect((await staff.get(`/api/sales/days/${daysBefore(today(), 3)}`)).body).toEqual({ date: daysBefore(today(), 3), visits: [], takingsCents: 0 });
  });

  it('refuses a date outside the 30 days or not a real date with 400 VALIDATION_FAILED (BR29.4)', async () => {
    const staff = await staffAgent(created().app);
    for (const date of [daysBefore(today(), 30), daysBefore(today(), -1), '2025-01-01', '2026-02-30', 'nonsense']) {
      const res = await staff.get(`/api/sales/days/${date}`);
      expect(res.status, date).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_FAILED');
    }
    expect((await staff.get(`/api/sales/days/${daysBefore(today(), 29)}`)).status).toBe(200);
  });

  it('answers SIGN_IN_REQUIRED on both routes without a sign-in, and gives no figures (BR30.1)', async () => {
    const { app } = created();
    for (const path of ['/api/sales/days', `/api/sales/days/${today()}`, '/api/sales/days/nonsense']) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(401);
      expect(res.body).toEqual({ error: { code: 'SIGN_IN_REQUIRED', message: expect.any(String) } });
    }
  });
});
