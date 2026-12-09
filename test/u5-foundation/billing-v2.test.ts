// Billing v2 (U5): options and line states on the bill, totals from live lines, calls ended at close
// (C7, C10; BR10.1, BR3.11, BR7.4).
import { describe, expect, it } from 'vitest';
import type { ServerContext } from '../../server/context.ts';
import { createBillingService } from '../../server/components/billing/service.ts';
import type { CallsService } from '../../server/components/calls/service.ts';
import { cancelOrder, moveOrder, removeLine, swapLine } from '../../server/components/ordering/service.ts';
import { eventTypes, placeV2, useFreshApp } from './fixtures.ts';

const complete = (ctx: ServerContext, number: number) => {
  ctx.withWriteTransaction((tx) => moveOrder(ctx, tx, String(number), { from: 'PENDING', to: 'PREPARING' }));
  ctx.withWriteTransaction((tx) => moveOrder(ctx, tx, String(number), { from: 'PREPARING', to: 'COMPLETED' }));
};

describe('Billing v2 (U5)', () => {
  const app = useFreshApp('u5-billing-v2');
  const bill = (tableId: number) => app().ctx.withReadTransaction((tx) => createBillingService(app().ctx.services).getBill(tx, tableId));

  it('shows each line\'s options and prices them into the total', () => {
    placeV2(app().ctx, 3, [{ itemId: 'chicken-burger', quantity: 2, choiceIds: ['spice:hot', 'extras:extra-cheese'] }]);
    const answer = bill(3);
    expect(answer.orders[0].lines[0].options.map((option) => `${option.choiceName} +${option.priceCents}`)).toEqual(['Hot +0', 'Extra cheese +150']);
    expect(answer.totalCents).toBe(2 * 1500);
  });

  it('leaves removed lines out of the total but keeps them on the bill, marked (BR10.1)', () => {
    const { ctx } = app();
    const order = placeV2(ctx, 3, [
      { itemId: 'garden-soup', quantity: 1 },
      { itemId: 'iced-coffee', quantity: 1 },
    ]);
    ctx.withWriteTransaction((tx) => removeLine(ctx, tx, order.number, order.lines[0].lineId, 'unavailable'));
    const answer = bill(3);
    expect(answer.orders[0].lines.map((line) => [line.itemName, line.state, line.removedReason])).toEqual([
      ['Garden Soup', 'removed', 'unavailable'],
      ['Iced Coffee', 'active', null],
    ]);
    expect(answer.totalCents).toBe(450);
  });

  it('counts a swapped line at its new price only (BR3.11)', () => {
    const { ctx } = app();
    const order = placeV2(ctx, 4, [{ itemId: 'chicken-burger', quantity: 1 }]);
    ctx.withWriteTransaction((tx) => swapLine(ctx, tx, order.number, order.lines[0].lineId, { itemId: 'garden-soup' }));
    expect(bill(4).totalCents).toBe(550);
  });

  it('keeps a bill of v1-style lines (no options) exactly as v1 counted it', () => {
    placeV2(app().ctx, 6, [
      { itemId: 'garden-soup', quantity: 2, choiceIds: [] },
      { itemId: 'lemon-cheesecake', quantity: 1 },
    ]);
    const cancelled = placeV2(app().ctx, 6, [{ itemId: 'chicken-burger', quantity: 1 }]);
    app().ctx.withWriteTransaction((tx) => cancelOrder(app().ctx, tx, 6, String(cancelled.number)));
    const answer = bill(6);
    // The cancelled order is left off the bill, as in v1.
    expect(answer.orders.map((order) => order.number)).not.toContain(cancelled.number);
    expect(answer.orderCount).toBe(2);
    expect(answer.totalCents).toBe(2 * 550 + 650);
    expect(answer.orders[0].lines.every((line) => line.options.length === 0)).toBe(true);
  });

  it('ends the visit\'s open calls in the close transaction, before table.closed (BR7.4)', () => {
    const { ctx } = app();
    const order = placeV2(ctx, 7, [{ itemId: 'garden-soup', quantity: 1 }]);
    ctx.withWriteTransaction((tx) => (ctx.services.calls as unknown as CallsService).open(tx, 7, { type: 'bill', visitId: order.visitId }));
    complete(ctx, order.number);
    ctx.withWriteTransaction((tx) => createBillingService(ctx.services).closeTable(tx, 7, order.visitId));
    expect(eventTypes(ctx).slice(-2)).toEqual(['call.done', 'table.closed']);
    expect(ctx.withReadTransaction((tx) => (ctx.services.calls as unknown as CallsService).listOpen(tx))).toEqual([]);
  });
});
