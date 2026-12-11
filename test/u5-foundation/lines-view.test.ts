// U5 order lines on My orders, the kitchen ticket and the bill (C10; BR3.8, BR3.11), and the line events that
// make those screens load again (C13).
import { describe, expect, it } from 'vitest';
import { isHidden, isStruck, lineKey, optionsText, shownTotalCents, visibleLines, type LineLike } from '../../client/src/orders/lineView.ts';
import { applyOrderEvent, type Order } from '../../client/src/screens/diner/parts/ordersView.ts';
import { applyEvent, buildBoard } from '../../client/src/screens/staff/board/boardState.ts';
import { buildBillView, type Bill } from '../../client/src/screens/staff/bill/billView.ts';

const option = (choiceName: string, priceCents = 0) => ({ groupName: 'g', choiceName, priceCents });

const active: LineLike = { lineId: 'l1', itemId: 'chicken-burger', itemName: 'Chicken Burger', quantity: 1, lineTotalCents: 1350, options: [option('Hot'), option('No onions')], state: 'active' };
const swappedAway: LineLike = { lineId: 'l2', itemId: 'mushroom-risotto', itemName: 'Mushroom Risotto', quantity: 1, lineTotalCents: 0, state: 'removed', removedReason: 'swapped', replacedBy: 'l3' };
const changed: LineLike = { lineId: 'l3', itemId: 'margherita-pizza', itemName: 'Margherita Pizza', quantity: 1, lineTotalCents: 1200, state: 'changed', options: [option('Mild')] };
const removed: LineLike = { lineId: 'l4', itemId: 'iced-coffee', itemName: 'Iced Coffee', quantity: 2, lineTotalCents: 0, state: 'removed', removedReason: 'unavailable' };
const v1Line: LineLike = { itemId: 'garden-soup', itemName: 'Garden Soup', quantity: 2, lineTotalCents: 1300 };

const envelope = (type: string, tableId: number, data: Record<string, unknown> = {}) => ({ sequence: 9, streamId: 's', type, tableId, at: '2026-12-09T12:00:00.000Z', data });

describe('Order lines', () => {
  it('BR3.8: options show under the name joined by " · "; a line without options shows none', () => {
    expect(optionsText(active)).toBe('Hot · No onions');
    expect(optionsText(v1Line)).toBe('');
    expect(optionsText({ options: [] })).toBe('');
  });

  it('BR3.11: a line replaced by a swap is hidden; one taken off is struck through at $0.00; others stay', () => {
    const lines = [active, swappedAway, changed, removed, v1Line];
    expect(visibleLines(lines).map((l) => l.itemId)).toEqual(['chicken-burger', 'margherita-pizza', 'iced-coffee', 'garden-soup']);
    expect(isHidden(swappedAway)).toBe(true);
    expect(isStruck(removed)).toBe(true);
    expect(isStruck(changed)).toBe(false);
    expect(isStruck(v1Line)).toBe(false);
    expect(shownTotalCents(removed)).toBe(0);
    expect(shownTotalCents({ ...removed, lineTotalCents: 900 })).toBe(0);
    expect(shownTotalCents(active)).toBe(1350);
    expect(lineKey(active, 0)).toBe('l1');
    expect(lineKey(v1Line, 4)).toBe('garden-soup-4');
  });

  it('the bill shows option text and struck rows only where they apply, so a v1 row is as before', () => {
    const bill = {
      tableId: 5,
      visitId: 'v',
      totalCents: 2550,
      openOrders: [],
      orderCount: 1,
      canClose: true,
      orders: [{ number: 1, status: 'COMPLETED', subtotalCents: 2550, lines: [{ ...active, unitPriceCents: 1350 }, { ...swappedAway, unitPriceCents: 1600 }, { ...changed, unitPriceCents: 1200 }, { ...removed, unitPriceCents: 450 }, { ...v1Line, unitPriceCents: 650 }] }],
    } as unknown as Bill;
    const rows = buildBillView(bill).orders[0].rows;
    expect(rows).toHaveLength(4);
    expect(rows[0]).toEqual({ name: 'Chicken Burger', quantity: 1, price: '$13.50', amount: '$13.50', options: 'Hot · No onions' });
    // U8 (BR25.5): a dish removed as unavailable also carries its bill label.
    expect(rows[2]).toEqual({ name: 'Iced Coffee', quantity: '—', price: '—', amount: '$0.00', removed: true, label: '✕ Removed: unavailable · not charged' });
    expect(rows[3]).toEqual({ name: 'Garden Soup', quantity: 2, price: '$6.50', amount: '$13.00' });
  });

  it('C13: a swapped or removed line makes My orders load again; other tables are ignored', () => {
    const orders: Order[] = [];
    expect(applyOrderEvent(orders, envelope('order.line_swapped', 5, { number: 1 }), 5).reload).toBe(true);
    expect(applyOrderEvent(orders, envelope('order.line_removed', 5, { number: 1 }), 5).reload).toBe(true);
    expect(applyOrderEvent(orders, envelope('order.line_removed', 6, { number: 1 }), 5).reload).toBe(false);
    expect(applyOrderEvent(orders, envelope('call.opened', 5, {}), 5)).toMatchObject({ reload: false, orders });
  });

  it('C13: a swapped or removed line makes the kitchen board load again; v2 events it does not use change nothing', () => {
    const board = buildBoard({ tables: [{ tableId: 5, label: 'Table 5', visitId: null, orders: [] }] } as never);
    expect(applyEvent(board, envelope('order.line_swapped', 5))).toEqual({ state: board, reload: true });
    expect(applyEvent(board, envelope('order.line_removed', 5))).toEqual({ state: board, reload: true });
    expect(applyEvent(board, envelope('call.opened', 5))).toEqual({ state: board, reload: false });
  });
});
