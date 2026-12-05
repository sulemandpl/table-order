// Billing rules (U4; BR1.1 to BR2.4): the bill, every close refusal in its order, the all-cancelled close,
// and table.closed published in the close's own transaction.
import { describe, expect, it } from 'vitest';
import { appErrorOf, billing, cancel, complete, move, place, storedEvents, useFreshApp } from './fixtures.ts';

const app = useFreshApp('u4-billing');

describe('Billing: the bill', () => {
  it('lists each order with its lines and subtotal, oldest first, and one table total (BR1.1)', () => {
    const { ctx } = app();
    const first = place(ctx, 2, [['chicken-burger', 1], ['sparkling-water', 1]]);
    const second = place(ctx, 2, [['garden-soup', 2]], first.visitId);
    complete(ctx, first.number);
    complete(ctx, second.number);

    const bill = ctx.withReadTransaction((tx) => billing(ctx).getBill(tx, 2));
    expect(bill.tableId).toBe(2);
    expect(bill.visitId).toBe(first.visitId);
    expect(bill.orders.map((order) => order.number)).toEqual([first.number, second.number]);
    expect(bill.orders[0].lines.map((line) => [line.itemName, line.quantity, line.lineTotalCents])).toEqual([
      ['Chicken Burger', 1, 1350],
      ['Sparkling Water', 1, 300],
    ]);
    expect(bill.orders.map((order) => order.subtotalCents)).toEqual([1650, 1100]);
    expect(bill.totalCents).toBe(2750);
    expect(bill).toMatchObject({ openOrders: [], orderCount: 2, canClose: true });
  });

  it('leaves a cancelled order off the bill and its total, but counts it (BR1.2)', () => {
    const { ctx } = app();
    const kept = place(ctx, 3, [['garden-soup', 1]]);
    const dropped = place(ctx, 3, [['margherita-pizza', 3]], kept.visitId);
    cancel(ctx, 3, dropped.number);
    complete(ctx, kept.number);

    const bill = ctx.withReadTransaction((tx) => billing(ctx).getBill(tx, 3));
    expect(bill.orders.map((order) => order.number)).toEqual([kept.number]);
    expect(bill.totalCents).toBe(kept.subtotalCents);
    expect(bill.orderCount).toBe(2);
    expect(bill.canClose).toBe(true);
  });

  it('names every Pending and Preparing order, and the table cannot close (BR1.3)', () => {
    const { ctx } = app();
    const pending = place(ctx, 4, [['iced-coffee', 1]]);
    const preparing = place(ctx, 4, [['garden-soup', 1]], pending.visitId);
    const done = place(ctx, 4, [['fresh-lemonade', 1]], pending.visitId);
    move(ctx, preparing.number, 'PENDING', 'PREPARING');
    complete(ctx, done.number);

    const bill = ctx.withReadTransaction((tx) => billing(ctx).getBill(tx, 4));
    expect(bill.openOrders).toEqual([pending.number, preparing.number]);
    expect(bill.canClose).toBe(false);
    expect(bill.orders.map((order) => order.status)).toEqual(['PENDING', 'PREPARING', 'COMPLETED']);
  });

  it('answers an empty bill with no visit for a free table (BR1.4)', () => {
    const { ctx } = app();
    const bill = ctx.withReadTransaction((tx) => billing(ctx).getBill(tx, 7));
    expect(bill).toEqual({ tableId: 7, visitId: null, orders: [], totalCents: 0, openOrders: [], orderCount: 0, canClose: false });
  });
});

describe('Billing: Close table', () => {
  it('closes a finished table, stamps the visit and publishes table.closed in the same transaction (BR2.1)', () => {
    const { ctx } = app();
    const order = place(ctx, 2, [['chicken-burger', 1]]);
    complete(ctx, order.number);

    const result = ctx.withWriteTransaction((tx) => billing(ctx).closeTable(tx, 2, order.visitId));
    expect(result).toEqual({ tableId: 2, visitId: order.visitId, closedAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT/) });
    expect(ctx.withReadTransaction((tx) => ctx.services.tables.getCurrentVisitId(tx, 2))).toBeNull();
    const closed = storedEvents(ctx).filter((event) => event.type === 'table.closed');
    expect(closed).toEqual([{ type: 'table.closed', tableId: 2, data: { visitId: order.visitId, closedAt: result.closedAt } }]);
  });

  it('refuses in order: TABLE_CLOSED first, then ORDERS_STILL_OPEN with the open orders, and publishes nothing (BR2.1)', () => {
    const { ctx } = app();
    const open = place(ctx, 5, [['garden-soup', 1]]);
    const before = storedEvents(ctx).length;

    // a visit that is not the open one is TABLE_CLOSED, even while orders are open
    const stale = appErrorOf(() => ctx.withWriteTransaction((tx) => billing(ctx).closeTable(tx, 5, 'not-the-open-visit')));
    expect(stale).toMatchObject({ code: 'TABLE_CLOSED', httpStatus: 409, details: { currentVisitId: open.visitId } });

    const stillOpen = appErrorOf(() => ctx.withWriteTransaction((tx) => billing(ctx).closeTable(tx, 5, open.visitId)));
    expect(stillOpen).toMatchObject({ code: 'ORDERS_STILL_OPEN', httpStatus: 409, details: { openOrders: [open.number] } });

    // a free table: TABLE_CLOSED
    const free = appErrorOf(() => ctx.withWriteTransaction((tx) => billing(ctx).closeTable(tx, 8, open.visitId)));
    expect(free).toMatchObject({ code: 'TABLE_CLOSED', details: { currentVisitId: null } });

    // a visit id that never existed, on a free table: also TABLE_CLOSED ("already closed"), as the spec says
    const unknown = appErrorOf(() => ctx.withWriteTransaction((tx) => billing(ctx).closeTable(tx, 8, 'never-existed')));
    expect(unknown).toMatchObject({ code: 'TABLE_CLOSED', httpStatus: 409, details: { currentVisitId: null } });

    expect(ctx.withReadTransaction((tx) => ctx.services.tables.getCurrentVisitId(tx, 5))).toBe(open.visitId);
    expect(storedEvents(ctx)).toHaveLength(before);
  });

  it('refuses NO_ORDERS for an open visit without orders (defensive; BR2.1)', () => {
    const { ctx } = app();
    // U1 never opens a visit without its first order, so the row is set up directly in this test database.
    ctx.withWriteTransaction((tx) =>
      tx.run("INSERT INTO visits (id, table_id, opened_at, closed_at) VALUES ('empty-visit', 9, ?, NULL)", new Date().toISOString()),
    );
    const error = appErrorOf(() => ctx.withWriteTransaction((tx) => billing(ctx).closeTable(tx, 9, 'empty-visit')));
    expect(error).toMatchObject({ code: 'NO_ORDERS', httpStatus: 409 });
    expect(ctx.withReadTransaction((tx) => ctx.services.tables.getCurrentVisitId(tx, 9))).toBe('empty-visit');
    expect(ctx.withReadTransaction((tx) => billing(ctx).getBill(tx, 9))).toMatchObject({ orderCount: 0, canClose: false });
  });

  it('closes a table whose orders were all cancelled, with a $0.00 bill (BR2.4)', () => {
    const { ctx } = app();
    const first = place(ctx, 6, [['iced-coffee', 2]]);
    const second = place(ctx, 6, [['garden-soup', 1]], first.visitId);
    cancel(ctx, 6, first.number);
    cancel(ctx, 6, second.number);

    const bill = ctx.withReadTransaction((tx) => billing(ctx).getBill(tx, 6));
    expect(bill).toMatchObject({ orders: [], totalCents: 0, openOrders: [], orderCount: 2, canClose: true });
    const result = ctx.withWriteTransaction((tx) => billing(ctx).closeTable(tx, 6, first.visitId));
    expect(result.visitId).toBe(first.visitId);
  });

  it('keeps the table open and publishes nothing when the close transaction rolls back (BR2.1)', () => {
    const { ctx } = app();
    const order = place(ctx, 10, [['vanilla-ice-cream', 1]]);
    complete(ctx, order.number);
    const before = storedEvents(ctx).length;

    expect(() =>
      ctx.withWriteTransaction((tx) => {
        billing(ctx).closeTable(tx, 10, order.visitId);
        throw new Error('a later step failed');
      }),
    ).toThrow('a later step failed');

    expect(ctx.withReadTransaction((tx) => ctx.services.tables.getCurrentVisitId(tx, 10))).toBe(order.visitId);
    expect(storedEvents(ctx)).toHaveLength(before);
  });
});
