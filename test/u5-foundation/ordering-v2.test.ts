// Ordering v2 rules (U5): options, repeated dishes, the 12-line limit, swaps and removals, status listeners
// (C3, C10, C14; BR3.1 to BR3.11, BR8.2 to BR8.4).
import { describe, expect, it } from 'vitest';
import type { StatusChange } from '../../server/context.ts';
import { cancelOrder, moveOrder, onStatusChange, placeOrder, removeLine, swapLine } from '../../server/components/ordering/service.ts';
import { appErrorOf, eventTypes, placeV2, placementV2, storedEvents, useFreshApp } from './fixtures.ts';

describe('Ordering v2 (U5)', () => {
  const app = useFreshApp('u5-ordering-v2');

  it('places lines with options, priced on the server, the same dish on separate lines (BR3.2, BR3.6)', () => {
    const order = placeV2(app().ctx, 3, [
      { itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:hot', 'extras:add-bacon'] },
      { itemId: 'chicken-burger', quantity: 2 },
      { itemId: 'fresh-lemonade', quantity: 1, choiceIds: ['size:large'] },
    ]);
    expect(order.lines.map((line) => [line.itemName, line.unitPriceCents, line.quantity, line.lineTotalCents])).toEqual([
      ['Chicken Burger', 1550, 1, 1550],
      ['Chicken Burger', 1350, 2, 2700],
      ['Fresh Lemonade', 500, 1, 500],
    ]);
    expect(order.lines[1].options.map((option) => option.choiceName)).toEqual(['Mild']);
    expect(order.subtotalCents).toBe(4750);
    expect(eventTypes(app().ctx)).toContain('order.placed');
    // Copied prices: a later menu change leaves the placed order as it was.
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => tx.run("UPDATE items SET price_cents = 9999 WHERE id = 'chicken-burger'"));
    const again = ctx.withReadTransaction((tx) => ctx.services.ordering.listVisitOrders(tx, order.visitId)[0]);
    expect(again.subtotalCents).toBe(4750);
  });

  it('ignores any price or name sent with a line (BR3.3)', () => {
    const { ctx } = app();
    const body = placementV2([{ itemId: 'garden-soup', quantity: 1 }]);
    (body.lines[0] as Record<string, unknown>).unitPriceCents = 1;
    (body.lines[0] as Record<string, unknown>).itemName = 'Free soup';
    const order = ctx.withWriteTransaction((tx) => placeOrder(ctx, tx, 2, body).order);
    expect(order.lines[0]).toMatchObject({ itemName: 'Garden Soup', unitPriceCents: 550 });
  });

  it('refuses more than 12 lines, and refuses bad options without placing anything (BR3.5)', () => {
    const { ctx } = app();
    const thirteen = Array.from({ length: 13 }, () => ({ itemId: 'garden-soup', quantity: 1 }));
    const tooMany = appErrorOf(() => ctx.withWriteTransaction((tx) => placeOrder(ctx, tx, 2, placementV2(thirteen))));
    expect(tooMany).toMatchObject({ code: 'VALIDATION_FAILED', details: { field: 'lines', max: 12 } });
    const twelve = placeV2(ctx, 2, thirteen.slice(1));
    expect(twelve.lines).toHaveLength(12);
    const bad = appErrorOf(() =>
      ctx.withWriteTransaction((tx) =>
        placeOrder(ctx, tx, 4, placementV2([{ itemId: 'chicken-burger', quantity: 1, choiceIds: ['size:large'] }])),
      ),
    );
    expect(bad.code).toBe('OPTIONS_INVALID');
    const notList = appErrorOf(() =>
      ctx.withWriteTransaction((tx) =>
        placeOrder(ctx, tx, 4, placementV2([{ itemId: 'chicken-burger', quantity: 1, choiceIds: 'spice:hot' as unknown as string[] }])),
      ),
    );
    expect(notList.code).toBe('OPTIONS_INVALID');
    expect(ctx.withReadTransaction((tx) => ctx.services.tables.getCurrentVisitId(tx, 4))).toBeNull();
  });

  it('swaps a line for a dish that costs no more, keeping the old line as swapped (BR8.2)', () => {
    const { ctx } = app();
    const order = placeV2(ctx, 5, [{ itemId: 'chicken-burger', quantity: 2 }]);
    const oldId = order.lines[0].lineId;
    const swapped = ctx.withWriteTransaction((tx) => swapLine(ctx, tx, order.number, oldId, { itemId: 'margherita-pizza', choiceIds: ['spice:hot'] }));
    expect(swapped.lines[1].options.map((option) => option.choiceId)).toEqual(['spice:hot']);
    // With no choice sent for a one-choice group, the swap takes its first choice (fillMissing).
    const second = placeV2(ctx, 5, [{ itemId: 'chicken-burger', quantity: 1 }]);
    const filled = ctx.withWriteTransaction((tx) => swapLine(ctx, tx, second.number, second.lines[0].lineId, { itemId: 'margherita-pizza', choiceIds: [] }));
    expect(filled.lines[1].options.map((option) => option.choiceId)).toEqual(['spice:mild']);
    expect(swapped.lines.map((line) => [line.itemName, line.state, line.removedReason])).toEqual([
      ['Chicken Burger', 'removed', 'swapped'],
      ['Margherita Pizza', 'changed', null],
    ]);
    expect(swapped.lines[0].replacedBy).toBe(swapped.lines[1].lineId);
    expect(swapped.subtotalCents).toBe(2400);
    const event = storedEvents(ctx).find((stored) => stored.type === 'order.line_swapped')!;
    expect(event.data).toMatchObject({ number: order.number, oldLineId: oldId, totalCents: 2400 });
  });

  it('refuses a dearer swap, a sold-out dish and a closed order', () => {
    const { ctx } = app();
    const order = placeV2(ctx, 5, [{ itemId: 'garden-soup', quantity: 1 }]);
    const lineId = order.lines[0].lineId;
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => swapLine(ctx, tx, order.number, lineId, { itemId: 'chicken-burger' }))).details).toEqual({
      reason: 'dearer',
    });
    ctx.withWriteTransaction((tx) => ctx.services.menu.setSoldOut(tx, 'vanilla-ice-cream', true));
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => swapLine(ctx, tx, order.number, lineId, { itemId: 'vanilla-ice-cream' }))).code).toBe(
      'ITEM_SOLD_OUT',
    );
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => swapLine(ctx, tx, order.number, 'nope', { itemId: 'garden-soup' }))).code).toBe(
      'LINE_NOT_FOUND',
    );
    ctx.withWriteTransaction((tx) => cancelOrder(ctx, tx, 5, String(order.number)));
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => swapLine(ctx, tx, order.number, lineId, { itemId: 'garden-soup' }))).code).toBe(
      'STATUS_CONFLICT',
    );
  });

  it('removes a line and lowers the total; removing the last live line cancels the order (BR8.3)', () => {
    const { ctx } = app();
    const order = placeV2(ctx, 6, [
      { itemId: 'garden-soup', quantity: 1 },
      { itemId: 'iced-coffee', quantity: 2 },
    ]);
    const first = ctx.withWriteTransaction((tx) => removeLine(ctx, tx, order.number, order.lines[0].lineId, 'unavailable'));
    expect(first.status).toBe('PENDING');
    expect(first.subtotalCents).toBe(900);
    const last = ctx.withWriteTransaction((tx) => removeLine(ctx, tx, order.number, order.lines[1].lineId, 'diner'));
    expect(last.status).toBe('CANCELLED');
    expect(eventTypes(ctx).slice(-3)).toEqual(['order.line_removed', 'order.line_removed', 'order.cancelled']);
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => removeLine(ctx, tx, order.number, order.lines[0].lineId, 'chef' as 'diner'))).code).toBe(
      'VALIDATION_FAILED',
    );
  });

  it('tells status listeners inside the change\'s transaction, and a listener that throws rolls the change back (BR8.4)', () => {
    const { ctx } = app();
    const seen: StatusChange[] = [];
    onStatusChange(ctx, (_tx, change) => {
      seen.push(change);
      if (change.to === 'COMPLETED') throw new Error('listener refused');
    });
    const order = placeV2(ctx, 7, [{ itemId: 'garden-soup', quantity: 1 }]);
    ctx.withWriteTransaction((tx) => moveOrder(ctx, tx, String(order.number), { from: 'PENDING', to: 'PREPARING' }));
    expect(() => ctx.withWriteTransaction((tx) => moveOrder(ctx, tx, String(order.number), { from: 'PREPARING', to: 'COMPLETED' }))).toThrow(
      'listener refused',
    );
    expect(seen.map((change) => [change.from, change.to, change.tableId])).toEqual([
      ['PENDING', 'PREPARING', 7],
      ['PREPARING', 'COMPLETED', 7],
    ]);
    expect(ctx.withReadTransaction((tx) => ctx.services.ordering.listVisitOrders(tx, order.visitId)[0].status)).toBe('PREPARING');
  });

  it('lists the open orders holding a dish, for the sold-out flow (C14 listOpenOrdersWithItem)', () => {
    const { ctx } = app();
    const a = placeV2(ctx, 8, [{ itemId: 'lemon-cheesecake', quantity: 1 }]);
    placeV2(ctx, 9, [{ itemId: 'garden-soup', quantity: 1 }]);
    const c = placeV2(ctx, 9, [{ itemId: 'lemon-cheesecake', quantity: 2 }]);
    ctx.withWriteTransaction((tx) => cancelOrder(ctx, tx, 9, String(c.number)));
    expect(ctx.withReadTransaction((tx) => ctx.services.ordering.listOpenOrdersWithItem(tx, 'lemon-cheesecake')).map((order) => order.number)).toEqual([
      a.number,
    ]);
  });
});
