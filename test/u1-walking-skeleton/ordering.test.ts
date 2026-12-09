// Ordering: place, key replay, sold-out, visit check, cancel, moves, the board (BR3.1 to BR3.11).
import { describe, expect, it } from 'vitest';
import type { ServerContext } from '../../server/context.ts';
import { board, cancelOrder, listTableOrders, moveOrder, placeOrder } from '../../server/components/ordering/service.ts';
import { setAvailability } from '../../server/components/menu/index.ts';
import { appErrorOf, newKey, placement, useFreshApp } from './fixtures.ts';

const app = useFreshApp('u1-ordering');

const place = (ctx: ServerContext, tableId: number, body: unknown) =>
  ctx.withWriteTransaction((tx) => placeOrder(ctx, tx, tableId, body));
const orderCount = (ctx: ServerContext) =>
  ctx.withReadTransaction((tx) => tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM orders')!.n);

describe('Ordering', () => {
  it('opens a visit on the first order and copies names and prices from the menu', () => {
    const { ctx } = app();
    const { order, created } = place(ctx, 5, placement([['margherita-pizza', 2], ['fresh-lemonade', 1]], { priceCents: 1 }));
    expect(created).toBe(true);
    expect(order).toMatchObject({ number: 1, tableId: 5, status: 'PENDING', isNew: true, subtotalCents: 2800 });
    // v2 (U5, C10/BR3.10): lines carry lineId, options, state and the rest beside v1's fields, which are unchanged
    expect(order.lines).toEqual([
      expect.objectContaining({ itemId: 'margherita-pizza', itemName: 'Margherita Pizza', unitPriceCents: 1200, quantity: 2, lineTotalCents: 2400 }),
      expect.objectContaining({ itemId: 'fresh-lemonade', itemName: 'Fresh Lemonade', unitPriceCents: 400, quantity: 1, lineTotalCents: 400 }),
    ]);
    expect(ctx.withReadTransaction((tx) => ctx.services.tables.getCurrentVisitId(tx, 5))).toBe(order.visitId);
  });

  it('numbers orders one running sequence for the whole restaurant', () => {
    const { ctx } = app();
    const numbers = [3, 8, 3].map((tableId) => place(ctx, tableId, placement([['garden-soup', 1]])).order.number);
    expect(numbers).toEqual([1, 2, 3]);
  });

  it('refuses the whole order when any item is sold out, naming every sold-out item', () => {
    const { ctx } = app();
    for (const itemId of ['mushroom-risotto', 'iced-coffee']) {
      ctx.withWriteTransaction((tx) => setAvailability(ctx, tx, itemId, { soldOut: true }));
    }
    const error = appErrorOf(() => place(ctx, 2, placement([['garden-soup', 1], ['mushroom-risotto', 1], ['iced-coffee', 2]])));
    expect(error).toMatchObject({ code: 'ITEM_SOLD_OUT', httpStatus: 409 });
    expect(error.details).toEqual({
      soldOutItems: [
        { itemId: 'mushroom-risotto', name: 'Mushroom Risotto' },
        { itemId: 'iced-coffee', name: 'Iced Coffee' },
      ],
    });
    expect(orderCount(ctx)).toBe(0);
    expect(ctx.withReadTransaction((tx) => ctx.services.tables.getCurrentVisitId(tx, 2))).toBeNull();
  });

  it('replays the first order for a key already used at this table, and refuses it at another table', () => {
    const { ctx } = app();
    const body = placement([['chicken-burger', 1]]);
    const first = place(ctx, 4, body).order;
    ctx.withWriteTransaction((tx) => moveOrder(ctx, tx, String(first.number), { from: 'PENDING', to: 'PREPARING' }));
    const replay = place(ctx, 4, { ...body, lines: [{ itemId: 'garden-soup', quantity: 9 }] });
    expect(replay.created).toBe(false);
    expect(replay.order).toMatchObject({ number: first.number, status: 'PREPARING', subtotalCents: 1350 });
    expect(orderCount(ctx)).toBe(1);
    expect(appErrorOf(() => place(ctx, 6, body))).toMatchObject({ code: 'VALIDATION_FAILED', httpStatus: 400 });
  });

  it('refuses a placement for a visit that is no longer open, and joins the open visit the phone saw', () => {
    const { ctx } = app();
    const first = place(ctx, 9, placement([['garden-soup', 1]])).order;
    const joined = place(ctx, 9, placement([['garden-soup', 1]], { visitId: first.visitId })).order;
    expect(joined.visitId).toBe(first.visitId);
    ctx.withWriteTransaction((tx) => ctx.services.tables.closeVisit(tx, first.visitId));
    const error = appErrorOf(() => place(ctx, 9, placement([['garden-soup', 1]], { visitId: first.visitId })));
    expect(error).toMatchObject({ code: 'TABLE_CLOSED', httpStatus: 409, details: { currentVisitId: null } });
    const fresh = place(ctx, 9, placement([['garden-soup', 1]])).order;
    expect(fresh.visitId).not.toBe(first.visitId);
  });

  it('validates every placement field and places nothing on a refusal', () => {
    const { ctx } = app();
    const thirteen = Array.from({ length: 13 }, (_v, i) => ({ itemId: `item-${i}`, quantity: 1 }));
    const cases: Array<[unknown, string]> = [
      [null, 'VALIDATION_FAILED'],
      [{ ...placement([['garden-soup', 1]]), idempotencyKey: 'short' }, 'VALIDATION_FAILED'],
      [{ ...placement([['garden-soup', 1]]), idempotencyKey: 'x'.repeat(65) }, 'VALIDATION_FAILED'],
      [{ idempotencyKey: newKey(), lines: [{ itemId: 'garden-soup', quantity: 1 }] }, 'VALIDATION_FAILED'],
      [{ ...placement([]), visitId: 7 }, 'VALIDATION_FAILED'],
      [placement([]), 'VALIDATION_FAILED'],
      [{ ...placement([]), lines: thirteen }, 'VALIDATION_FAILED'],
      [placement([['garden-soup', 0]]), 'VALIDATION_FAILED'],
      [placement([['garden-soup', 21]]), 'VALIDATION_FAILED'],
      [placement([['garden-soup', 1.5]]), 'VALIDATION_FAILED'],
      // v2 (U5, US3.2): the same dish on two lines is now allowed (two ways), so v1's duplicate-dish refusal is gone
      [{ ...placement([]), lines: [{ quantity: 1 }] }, 'VALIDATION_FAILED'],
      [placement([['lobster', 1]]), 'ITEM_NOT_FOUND'],
    ];
    for (const [body, code] of cases) {
      expect(appErrorOf(() => place(ctx, 1, body)).code, JSON.stringify(body)).toBe(code);
    }
    expect(orderCount(ctx)).toBe(0);
  });

  it('cancels only a Pending order of the same table; the first change wins', () => {
    const { ctx } = app();
    const order = place(ctx, 3, placement([['garden-soup', 1]])).order;
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => cancelOrder(ctx, tx, 4, String(order.number)))).code).toBe('ORDER_NOT_FOUND');
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => cancelOrder(ctx, tx, 3, '999'))).code).toBe('ORDER_NOT_FOUND');
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => cancelOrder(ctx, tx, 3, 'abc'))).code).toBe('VALIDATION_FAILED');
    const cancelled = ctx.withWriteTransaction((tx) => cancelOrder(ctx, tx, 3, String(order.number)));
    expect(cancelled).toMatchObject({ status: 'CANCELLED', isNew: false });
    const again = appErrorOf(() => ctx.withWriteTransaction((tx) => cancelOrder(ctx, tx, 3, String(order.number))));
    expect(again).toMatchObject({ code: 'STATUS_CONFLICT', httpStatus: 409, details: { currentStatus: 'CANCELLED' } });
  });

  it('moves one step forward from the status seen; backward or skipped moves are refused', () => {
    const { ctx } = app();
    const n = String(place(ctx, 1, placement([['garden-soup', 1]])).order.number);
    const move = (body: unknown) => ctx.withWriteTransaction((tx) => moveOrder(ctx, tx, n, body));
    expect(appErrorOf(() => move({ from: 'PENDING', to: 'COMPLETED' })).code).toBe('VALIDATION_FAILED');
    expect(appErrorOf(() => move({ from: 'PREPARING', to: 'PENDING' })).code).toBe('VALIDATION_FAILED');
    expect(appErrorOf(() => move({ to: 'PREPARING' })).code).toBe('VALIDATION_FAILED');
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => moveOrder(ctx, tx, '999', { from: 'PENDING', to: 'PREPARING' }))).code).toBe('ORDER_NOT_FOUND');
    expect(move({ from: 'PENDING', to: 'PREPARING' })).toMatchObject({ status: 'PREPARING', isNew: false });
    expect(appErrorOf(() => move({ from: 'PENDING', to: 'PREPARING' }))).toMatchObject({ code: 'STATUS_CONFLICT', details: { currentStatus: 'PREPARING' } });
    expect(move({ from: 'PREPARING', to: 'COMPLETED' }).status).toBe('COMPLETED');
  });

  it('marks only Pending orders as new, lists My orders newest first and the board oldest first', () => {
    const { ctx } = app();
    const a = place(ctx, 6, placement([['garden-soup', 1]])).order;
    const b = place(ctx, 6, placement([['iced-coffee', 1]])).order;
    ctx.withWriteTransaction((tx) => moveOrder(ctx, tx, String(a.number), { from: 'PENDING', to: 'PREPARING' }));
    const mine = ctx.withReadTransaction((tx) => listTableOrders(ctx, tx, 6));
    expect(mine.orders.map((o) => [o.number, o.isNew])).toEqual([[b.number, true], [a.number, false]]);
    expect(ctx.withReadTransaction((tx) => listTableOrders(ctx, tx, 7))).toEqual({ visitId: null, orders: [] });
    const view = ctx.withReadTransaction((tx) => board(ctx, tx));
    expect(view.tables).toHaveLength(10);
    expect(view.tables[5].orders.map((o) => o.number)).toEqual([a.number, b.number]);
    expect(view.tables[0]).toEqual({ tableId: 1, label: 'Table 1', visitId: null, orders: [] });
  });
});
