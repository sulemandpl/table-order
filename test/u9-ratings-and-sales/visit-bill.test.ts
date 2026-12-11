// U9's Billing read answer (C14 getVisitBill; BR27.2, BR29.2): any visit's bill, with the table bill's rules.
import { describe, expect, it } from 'vitest';
import { BURGER, COFFEE, PIZZA, billingReads, closeVisitAt, placeOn, useFreshApp } from './fixtures.ts';

describe('Visit bill (U9, Billing C14)', () => {
  const app = useFreshApp('u9-visit-bill');

  it("answers a closed visit's lines and total, in bill order", () => {
    const { ctx } = app();
    const first = placeOn(ctx, 4, [BURGER, { ...COFFEE, quantity: 2 }]);
    const second = placeOn(ctx, 4, [PIZZA]);
    closeVisitAt(ctx, first.visitId, new Date(Date.now() - 3_600_000).toISOString(), new Date().toISOString());
    const bill = ctx.withReadTransaction((tx) => billingReads(ctx).getVisitBill(tx, first.visitId));
    expect(bill.lines.map((line) => [line.orderNumber, line.itemId, line.quantity, line.lineTotalCents, line.state])).toEqual([
      [first.number, 'chicken-burger', 1, 1350, 'active'],
      [first.number, 'iced-coffee', 2, 900, 'active'],
      [second.number, 'margherita-pizza', 1, 1200, 'active'],
    ]);
    expect(bill.totalCents).toBe(1350 + 900 + 1200);
  });

  it('leaves out removed lines', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 4, [BURGER, COFFEE]);
    ctx.withWriteTransaction((tx) => ctx.services.ordering.removeLine(tx, order.number, order.lines[1].lineId, 'diner'));
    const bill = ctx.withReadTransaction((tx) => billingReads(ctx).getVisitBill(tx, order.visitId));
    expect(bill.lines.map((line) => line.itemId)).toEqual(['chicken-burger']);
    expect(bill.totalCents).toBe(1350);
  });

  it('leaves out a cancelled order and its lines', () => {
    const { ctx } = app();
    const kept = placeOn(ctx, 4, [PIZZA]);
    const cancelled = placeOn(ctx, 4, [BURGER]);
    // Removing an order's last line cancels it (C14).
    const after = ctx.withWriteTransaction((tx) => ctx.services.ordering.removeLine(tx, cancelled.number, cancelled.lines[0].lineId, 'diner'));
    expect(after.status).toBe('CANCELLED');
    const bill = ctx.withReadTransaction((tx) => billingReads(ctx).getVisitBill(tx, kept.visitId));
    expect(bill.lines.map((line) => line.itemId)).toEqual(['margherita-pizza']);
    expect(bill.totalCents).toBe(1200);
  });

  it('prices a changed line as changed: the swapped-in dish, not the one it replaced', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 4, [BURGER]);
    ctx.withWriteTransaction((tx) => ctx.services.ordering.swapLine(tx, order.number, order.lines[0].lineId, { itemId: 'margherita-pizza', choiceIds: ['spice:mild'] }));
    const bill = ctx.withReadTransaction((tx) => billingReads(ctx).getVisitBill(tx, order.visitId));
    expect(bill.lines.map((line) => [line.itemId, line.state, line.lineTotalCents])).toEqual([['margherita-pizza', 'changed', 1200]]);
    expect(bill.totalCents).toBe(1200);
  });

  it("matches the open table bill's total for the same visit, and an unknown visit is an empty bill", () => {
    const { ctx } = app();
    const order = placeOn(ctx, 4, [BURGER, { ...COFFEE, quantity: 3 }]);
    placeOn(ctx, 4, [PIZZA]);
    ctx.withWriteTransaction((tx) => ctx.services.ordering.removeLine(tx, order.number, order.lines[0].lineId, 'diner'));
    const { visitBill, tableBill } = ctx.withReadTransaction((tx) => ({
      visitBill: billingReads(ctx).getVisitBill(tx, order.visitId),
      tableBill: billingReads(ctx).getBill(tx, 4),
    }));
    expect(tableBill.visitId).toBe(order.visitId);
    expect(visitBill.totalCents).toBe(tableBill.totalCents);
    expect(ctx.withReadTransaction((tx) => billingReads(ctx).getVisitBill(tx, 'no-such-visit'))).toEqual({ lines: [], totalCents: 0 });
  });
});
