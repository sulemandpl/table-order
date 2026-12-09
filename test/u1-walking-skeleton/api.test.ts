// API contracts C1 to C3 over HTTP (Supertest): every operation's shape, every listed error code, and the races.
// v2 (U5): staff routes now need a sign-in (C8), so every call goes through a signed-in agent; diner routes
// answer it as before.
import type request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { staffAgent } from '../helpers/staff.ts';
import { placement, useFreshApp } from './fixtures.ts';

const app = useFreshApp('u1-api');
let agent: Awaited<ReturnType<typeof staffAgent>>;
beforeEach(async () => {
  agent = await staffAgent(app().app);
});
const http = () => agent;

function expectError(res: request.Response, status: number, code: string) {
  expect(res.status, JSON.stringify(res.body)).toBe(status);
  expect(res.body.error.code).toBe(code);
  expect(typeof res.body.error.message).toBe('string');
}

describe('API', () => {
  it('C1: lists the menu and changes a mark, with its errors', async () => {
    const menu = await http().get('/api/menu');
    expect(menu.status).toBe(200);
    expect(menu.body.categories).toHaveLength(4);
    // v2 (C9) adds allergens, prepMinutes, optionGroups, isSpecial and special; v1's fields are unchanged
    expect(menu.body.categories[1].items[0]).toMatchObject({
      id: 'margherita-pizza', categoryId: 'mains', name: 'Margherita Pizza', description: 'Tomato, mozzarella and fresh basil on a thin crust.', priceCents: 1200, image: '🍕', soldOut: false, position: 1,
    });
    const marked = await http().put('/api/menu/items/garden-soup/availability').send({ soldOut: true });
    expect(marked.status).toBe(200);
    expect(marked.body).toMatchObject({ id: 'garden-soup', soldOut: true });
    expectError(await http().put('/api/menu/items/garden-soup/availability').send({ soldOut: 'no' }), 400, 'VALIDATION_FAILED');
    expectError(await http().put('/api/menu/items/lobster/availability').send({ soldOut: true }), 404, 'ITEM_NOT_FOUND');
  });

  it('C2: lists tables, answers one table and the visit check, refusing bad table ids', async () => {
    const tables = await http().get('/api/tables');
    expect(tables.body.tables).toHaveLength(10);
    expect((await http().get('/api/tables/5')).body).toEqual({ id: 5, label: 'Table 5', currentVisitId: null });
    expectError(await http().get('/api/tables/99'), 404, 'TABLE_NOT_FOUND');
    expectError(await http().get('/api/tables/abc'), 404, 'TABLE_NOT_FOUND');
    const placed = await http().post('/api/tables/5/orders').send(placement([['garden-soup', 1]]));
    const visitId = placed.body.visitId;
    expect((await http().get(`/api/tables/5/visits/${visitId}`)).body).toEqual({ visitId, open: true, currentVisitId: visitId });
    expect((await http().get('/api/tables/5/visits/unknown')).body).toEqual({ visitId: 'unknown', open: false, currentVisitId: visitId });
    expectError(await http().get('/api/tables/0/visits/unknown'), 404, 'TABLE_NOT_FOUND');
  });

  it('C3: places, replays, lists, cancels, moves and shows the board, with every error code', async () => {
    const body = placement([['chicken-burger', 2]]);
    const placed = await http().post('/api/tables/3/orders').send(body);
    expect(placed.status).toBe(201);
    expect(placed.body).toMatchObject({ number: 1, tableId: 3, status: 'PENDING', isNew: true, subtotalCents: 2700 });
    expect(Object.keys(placed.body).sort()).toEqual(['isNew', 'lines', 'number', 'placedAt', 'status', 'statusChangedAt', 'subtotalCents', 'tableId', 'visitId']);
    const replay = await http().post('/api/tables/3/orders').send(body);
    expect(replay.status).toBe(200);
    expect(replay.body.number).toBe(1);

    expectError(await http().post('/api/tables/3/orders').send(placement([])), 400, 'VALIDATION_FAILED');
    expectError(await http().post('/api/tables/11/orders').send(placement([['garden-soup', 1]])), 404, 'TABLE_NOT_FOUND');
    expectError(await http().post('/api/tables/3/orders').send(placement([['lobster', 1]])), 404, 'ITEM_NOT_FOUND');
    await http().put('/api/menu/items/iced-coffee/availability').send({ soldOut: true });
    const soldOut = await http().post('/api/tables/3/orders').send(placement([['iced-coffee', 1]]));
    expectError(soldOut, 409, 'ITEM_SOLD_OUT');
    expect(soldOut.body.error.details.soldOutItems).toEqual([{ itemId: 'iced-coffee', name: 'Iced Coffee' }]);
    const closedVisit = await http().post('/api/tables/3/orders').send(placement([['garden-soup', 1]], { visitId: 'old-visit' }));
    expectError(closedVisit, 409, 'TABLE_CLOSED');
    expect(closedVisit.body.error.details.currentVisitId).toBe(placed.body.visitId);

    const mine = await http().get('/api/tables/3/orders');
    expect(mine.body.visitId).toBe(placed.body.visitId);
    expect(mine.body.orders.map((o: { number: number }) => o.number)).toEqual([1]);
    expectError(await http().get('/api/tables/x/orders'), 404, 'TABLE_NOT_FOUND');

    const second = await http().post('/api/tables/3/orders').send(placement([['garden-soup', 1]]));
    expectError(await http().post('/api/tables/3/orders/x/cancel'), 400, 'VALIDATION_FAILED');
    expectError(await http().post('/api/tables/4/orders/1/cancel'), 404, 'ORDER_NOT_FOUND');
    expectError(await http().post('/api/tables/99/orders/1/cancel'), 404, 'TABLE_NOT_FOUND');
    expect((await http().post(`/api/tables/3/orders/${second.body.number}/cancel`)).body.status).toBe('CANCELLED');

    const moved = await http().post('/api/orders/1/status').send({ from: 'PENDING', to: 'PREPARING' });
    expect(moved.body).toMatchObject({ number: 1, status: 'PREPARING', isNew: false });
    expectError(await http().post('/api/orders/1/status').send({ from: 'PENDING', to: 'PREPARING' }), 409, 'STATUS_CONFLICT');
    expectError(await http().post('/api/orders/1/status').send({ from: 'PREPARING', to: 'PENDING' }), 400, 'VALIDATION_FAILED');
    expectError(await http().post('/api/orders/abc/status').send({ from: 'PENDING', to: 'PREPARING' }), 400, 'VALIDATION_FAILED');
    expectError(await http().post('/api/orders/77/status').send({ from: 'PENDING', to: 'PREPARING' }), 404, 'ORDER_NOT_FOUND');
    expectError(await http().post(`/api/tables/3/orders/1/cancel`), 409, 'STATUS_CONFLICT');

    const board = await http().get('/api/board');
    expect(board.body.tables).toHaveLength(10);
    expect(board.body.tables[2].orders.map((o: { number: number; status: string }) => [o.number, o.status])).toEqual([[1, 'PREPARING'], [second.body.number, 'CANCELLED']]);
  });

  it('answers malformed JSON with VALIDATION_FAILED and an unknown route or method with NOT_FOUND', async () => {
    const malformed = await http().post('/api/tables/3/orders').set('Content-Type', 'application/json').send('{"visitId": nul');
    expectError(malformed, 400, 'VALIDATION_FAILED');
    expectError(await http().get('/api/nothing-here'), 404, 'NOT_FOUND');
    expectError(await http().delete('/api/menu'), 404, 'NOT_FOUND');
    expectError(await http().post('/api/tables/3/orders'), 400, 'VALIDATION_FAILED');
  });

  it('race: a double placement with one key gives one order', async () => {
    const body = placement([['garden-soup', 1]]);
    const [a, b] = await Promise.all([http().post('/api/tables/2/orders').send(body), http().post('/api/tables/2/orders').send(body)]);
    expect([a.status, b.status].sort()).toEqual([200, 201]);
    expect(a.body.number).toBe(b.body.number);
    expect((await http().get('/api/tables/2/orders')).body.orders).toHaveLength(1);
  });

  it('race: a cancel against a move, exactly one wins', async () => {
    const placed = await http().post('/api/tables/8/orders').send(placement([['garden-soup', 1]]));
    const n = placed.body.number;
    const [cancel, move] = await Promise.all([
      http().post(`/api/tables/8/orders/${n}/cancel`),
      http().post(`/api/orders/${n}/status`).send({ from: 'PENDING', to: 'PREPARING' }),
    ]);
    expect([cancel.status, move.status].sort()).toEqual([200, 409]);
    const loser = cancel.status === 409 ? cancel : move;
    expect(loser.body.error.code).toBe('STATUS_CONFLICT');
    expect(['CANCELLED', 'PREPARING']).toContain(loser.body.error.details.currentStatus);
  });

  it('race: two moves at once, the first wins and the second sees the current status', async () => {
    const placed = await http().post('/api/tables/7/orders').send(placement([['garden-soup', 1]]));
    const move = () => http().post(`/api/orders/${placed.body.number}/status`).send({ from: 'PENDING', to: 'PREPARING' });
    const results = await Promise.all([move(), move()]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(results.find((r) => r.status === 409)!.body.error.details).toEqual({ currentStatus: 'PREPARING' });
  });

  it('race: the test-hook close against a placement never leaves an order in a reopened visit', async () => {
    const first = await http().post('/api/tables/6/orders').send(placement([['garden-soup', 1]]));
    const visitId = first.body.visitId;
    const [close, late] = await Promise.all([
      http().post('/api/test/tables/6/close-visit'),
      http().post('/api/tables/6/orders').send(placement([['iced-coffee', 1]], { visitId })),
    ]);
    expect(close.status).toBe(200);
    expect(close.body).toMatchObject({ tableId: 6, visitId });
    if (late.status === 201) expect(late.body.visitId).toBe(visitId);
    else expectError(late, 409, 'TABLE_CLOSED');
    expect((await http().get('/api/tables/6')).body.currentVisitId).toBeNull();
    expectError(await http().post('/api/test/tables/6/close-visit'), 409, 'NO_ORDERS');
    expectError(await http().post('/api/test/tables/abc/close-visit'), 404, 'TABLE_NOT_FOUND');
    expect((await http().post('/api/test/streams/drop')).body).toEqual({ dropped: 0 });
  });
});
