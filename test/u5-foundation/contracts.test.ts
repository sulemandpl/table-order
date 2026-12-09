// Provider tests for the contracts U5 owns (C15 ownership rule): C8 Staff Access, C9 Menu fields, C10 Orders and
// Bill, C11 Specials, C12 Calls, plus the staff check on v1's staff routes and the staff stream (FR1.2, FR1.6).
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { newKey, useFreshApp } from './fixtures.ts';
import { staffCookie } from '../helpers/staff.ts';

const body = (lines: Array<Record<string, unknown>>, visitId: string | null = null) => ({ visitId, idempotencyKey: newKey(), lines });

describe('U5 provider contracts', () => {
  const app = useFreshApp('u5-contracts');

  it('C8: GET never answers 401; POST sets an HTTP-only, SameSite=Strict, 12-hour cookie; DELETE answers 204 even twice', async () => {
    const { app: express } = app();
    expect((await request(express).get('/api/staff/session')).body).toEqual({ signedIn: false, expiresAt: null });
    const res = await request(express).post('/api/staff/session').send({ pin: process.env.STAFF_PIN });
    expect(res.status).toBe(200);
    const cookie = (res.headers['set-cookie'] as unknown as string[]).find((value) => value.startsWith('staff_session='))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Strict/i);
    expect(cookie).toMatch(/Path=\//);
    expect(cookie).toMatch(/Max-Age=43200/);
    const header = cookie.split(';')[0];
    const status = await request(express).get('/api/staff/session').set('Cookie', header);
    expect(status.body).toEqual({ signedIn: true, expiresAt: res.body.expiresAt });
    expect(Date.parse(res.body.expiresAt) - Date.now()).toBeGreaterThan(12 * 3600_000 - 60_000);
    expect((await request(express).delete('/api/staff/session').set('Cookie', header)).status).toBe(204);
    expect((await request(express).delete('/api/staff/session').set('Cookie', header)).status).toBe(204);
    expect((await request(express).get('/api/staff/session').set('Cookie', header)).body.signedIn).toBe(false);
    expect((await request(express).post('/api/staff/session').send({})).body.error.code).toBe('VALIDATION_FAILED');
  });

  it('answers SIGN_IN_REQUIRED, with no data and no change, on every staff route and the staff stream without a sign-in', async () => {
    const { app: express, ctx } = app();
    const placed = await request(express).post('/api/tables/2/orders').send(body([{ itemId: 'garden-soup', quantity: 1 }]));
    const visitId = placed.body.visitId as string;
    const call = await request(express).post('/api/tables/2/calls').send({ type: 'waiter', visitId });
    const routes: Array<[string, string, unknown?]> = [
      ['put', '/api/menu/items/garden-soup/availability', { soldOut: true }],
      ['get', '/api/board'],
      ['post', `/api/orders/${placed.body.number}/status`, { from: 'PENDING', to: 'PREPARING' }],
      ['get', '/api/tables/2/bill'],
      ['post', '/api/tables/2/close', { visitId }],
      ['get', '/api/events?scope=staff'],
      ['get', '/api/specials'],
      ['post', '/api/specials/run', { itemId: 'truffle-tagliatelle', minutes: 10, portions: 5 }],
      ['delete', '/api/specials/run'],
      ['get', '/api/calls'],
      ['post', `/api/calls/${call.body.callId}/done`],
    ];
    const before = ctx.withReadTransaction((tx) => tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM events')!.n);
    for (const [method, path, payload] of routes) {
      const req = (request(express) as unknown as Record<string, (p: string) => request.Test>)[method](path);
      const res = payload === undefined ? await req : await req.send(payload as object);
      expect([path, res.status, res.body.error?.code]).toEqual([path, 401, 'SIGN_IN_REQUIRED']);
      expect(Object.keys(res.body)).toEqual(['error']);
    }
    expect(ctx.withReadTransaction((tx) => tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM events')!.n)).toBe(before);
    // Diner routes stay open, and an unknown route still answers NOT_FOUND, not a sign-in (FR1.6).
    expect((await request(express).get('/api/menu')).status).toBe(200);
    expect((await request(express).get('/api/tables/2/orders')).status).toBe(200);
    expect((await request(express).get('/api/tables/2/calls')).status).toBe(200);
    expect((await request(express).get('/api/nothing-here')).body.error.code).toBe('NOT_FOUND');
  });

  it('C9: GET /api/menu answers allergens, prepMinutes, optionGroups and special on every dish', async () => {
    const res = await request(app().app).get('/api/menu');
    const items = res.body.categories.flatMap((category: { items: Array<Record<string, unknown>> }) => category.items);
    expect(items).toHaveLength(12);
    for (const item of items) {
      expect(item).toEqual(
        expect.objectContaining({ allergens: expect.any(Array), prepMinutes: expect.any(Number), optionGroups: expect.any(Array), special: null }),
      );
    }
    const lemonade = items.find((item: { id: string }) => item.id === 'fresh-lemonade');
    expect(lemonade.optionGroups[0]).toMatchObject({ optionGroupId: 'size', kind: 'one', choices: [{ choiceId: 'size:regular' }, { choiceId: 'size:large', priceCents: 100 }] });
  });

  it('C10: places lines with choiceIds, answers the C10 line shape, and names each new refusal', async () => {
    const express = app().app;
    const placed = await request(express)
      .post('/api/tables/3/orders')
      .send(body([{ itemId: 'margherita-pizza', quantity: 2, choiceIds: ['spice:medium', 'extras:extra-cheese'] }, { itemId: 'garden-soup', quantity: 1 }]));
    expect(placed.status).toBe(201);
    expect(placed.body.lines[0]).toEqual({
      lineId: expect.any(String),
      itemId: 'margherita-pizza',
      itemName: 'Margherita Pizza',
      name: 'Margherita Pizza',
      quantity: 2,
      unitPriceCents: 1350,
      priceCents: 1200,
      lineTotalCents: 2700,
      options: [
        { choiceId: 'spice:medium', groupName: 'Spice level', choiceName: 'Medium', priceCents: 0 },
        { choiceId: 'extras:extra-cheese', groupName: 'Extras', choiceName: 'Extra cheese', priceCents: 150 },
      ],
      state: 'active',
      removedReason: null,
      replacedBy: null,
    });
    const invalid = await request(express).post('/api/tables/3/orders').send(body([{ itemId: 'garden-soup', quantity: 1, choiceIds: ['spice:hot'] }]));
    expect([invalid.status, invalid.body.error.code]).toEqual([400, 'OPTIONS_INVALID']);
    const notRunning = await request(express).post('/api/tables/3/orders').send(body([{ itemId: 'truffle-tagliatelle', quantity: 1 }]));
    expect([notRunning.status, notRunning.body.error.code, notRunning.body.error.details]).toEqual([409, 'SPECIAL_NOT_RUNNING', { itemId: 'truffle-tagliatelle' }]);
    const cookie = await staffCookie(express);
    await request(express).post('/api/specials/run').set('Cookie', cookie).send({ itemId: 'truffle-tagliatelle', minutes: 10, portions: 1 });
    const tooMany = await request(express).post('/api/tables/3/orders').send(body([{ itemId: 'truffle-tagliatelle', quantity: 2 }]));
    expect([tooMany.status, tooMany.body.error.code, tooMany.body.error.details]).toEqual([409, 'NOT_ENOUGH_PORTIONS', { itemId: 'truffle-tagliatelle', left: 1 }]);
    const thirteen = await request(express).post('/api/tables/3/orders').send(body(Array.from({ length: 13 }, () => ({ itemId: 'garden-soup', quantity: 1 }))));
    expect([thirteen.status, thirteen.body.error.code]).toEqual([400, 'VALIDATION_FAILED']);
    // The staff views of the same order keep the C10 line shape.
    const bill = await request(express).get('/api/tables/3/bill').set('Cookie', cookie);
    expect(bill.body.orders[0].lines[0].options).toHaveLength(2);
    const board = await request(express).get('/api/board').set('Cookie', cookie);
    expect(board.body.tables[2].orders[0].lines[0].lineTotalCents).toBe(2700);
  });

  it('C11: lists, launches and ends a special, with each refusal', async () => {
    const express = app().app;
    const cookie = await staffCookie(express);
    const listed = await request(express).get('/api/specials').set('Cookie', cookie);
    expect(listed.body.running).toBeNull();
    expect(listed.body.dishes.map((dish: { id: string }) => dish.id)).toEqual(['truffle-tagliatelle', 'spiced-lamb-flatbread', 'mango-passion-pavlova']);
    const launch = (payload: object) => request(express).post('/api/specials/run').set('Cookie', cookie).send(payload);
    expect((await launch({ itemId: 'truffle-tagliatelle', minutes: 200, portions: 5 })).body.error).toMatchObject({ code: 'VALIDATION_FAILED', details: { field: 'minutes', min: 5, max: 120 } });
    expect((await launch({ itemId: 'garden-soup', minutes: 10, portions: 5 })).status).toBe(404);
    const started = await launch({ itemId: 'truffle-tagliatelle', minutes: 10, portions: 5 });
    expect(started.status).toBe(201);
    expect(started.body).toMatchObject({ itemId: 'truffle-tagliatelle', portions: 5, left: 5 });
    const twice = await launch({ itemId: 'mango-passion-pavlova', minutes: 10, portions: 5 });
    expect([twice.status, twice.body.error.code, twice.body.error.details.running.name]).toEqual([409, 'SPECIAL_ALREADY_RUNNING', 'Truffle Tagliatelle']);
    const menu = await request(express).get('/api/menu');
    const mains = menu.body.categories.find((category: { id: string }) => category.id === 'mains').items;
    expect(mains.at(-1)).toMatchObject({ id: 'truffle-tagliatelle', special: { runId: started.body.runId, left: 5 } });
    expect((await request(express).delete('/api/specials/run').set('Cookie', cookie)).body.runId).toBe(started.body.runId);
    const again = await request(express).delete('/api/specials/run').set('Cookie', cookie);
    expect([again.status, again.body.error.code]).toEqual([409, 'SPECIAL_NOT_RUNNING']);
  });

  it('C12: opens and lists calls, refuses repeats and closed tables, and marks Done for staff', async () => {
    const express = app().app;
    expect((await request(express).get('/api/tables/12/calls')).body.error.code).toBe('TABLE_NOT_FOUND');
    expect((await request(express).get('/api/tables/4/calls')).body).toEqual({ calls: [] });
    const placed = await request(express).post('/api/tables/4/orders').send(body([{ itemId: 'garden-soup', quantity: 1 }]));
    const opened = await request(express).post('/api/tables/4/calls').send({ type: 'waiter', visitId: placed.body.visitId });
    expect(opened.status).toBe(201);
    const repeat = await request(express).post('/api/tables/4/calls').send({ type: 'waiter', visitId: placed.body.visitId });
    expect([repeat.status, repeat.body.error.code, repeat.body.error.details.call.callId]).toEqual([409, 'CALL_ALREADY_OPEN', opened.body.callId]);
    const closed = await request(express).post('/api/tables/5/calls').send({ type: 'bill', visitId: placed.body.visitId });
    expect([closed.status, closed.body.error.code]).toEqual([409, 'TABLE_CLOSED']);
    expect((await request(express).post('/api/tables/12/calls').send({ type: 'bill', visitId: 'x' })).status).toBe(404);
    const cookie = await staffCookie(express);
    expect((await request(express).get('/api/calls').set('Cookie', cookie)).body.calls).toHaveLength(1);
    const done = await request(express).post(`/api/calls/${opened.body.callId}/done`).set('Cookie', cookie);
    expect(done.status).toBe(200);
    expect((await request(express).post(`/api/calls/${opened.body.callId}/done`).set('Cookie', cookie)).body).toEqual(done.body);
    expect((await request(express).post('/api/calls/nope/done').set('Cookie', cookie)).body.error.code).toBe('NOT_FOUND');
  });
});
