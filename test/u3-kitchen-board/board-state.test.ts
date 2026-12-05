// The Kitchen board's state (U3; BR1.1 to BR1.4): cards, New highlight, counts and live events.
import { describe, expect, it } from 'vitest';
import {
  advanceOrderStatus,
  applyEvent,
  buildBoard,
  cardView,
  countOpen,
  findOrder,
  setOrderStatus,
} from '../../client/src/screens/staff/board/boardState.ts';
import { formatMoney, timeAgo } from '../../client/src/screens/staff/board/format.ts';
import { boardDto, envelope, order } from './fixtures.ts';

describe('board state', () => {
  it('builds 10 cards in table order, Free tables with no orders (BR1.1)', () => {
    const state = buildBoard(boardDto({ 5: [order(12, 5, 'COMPLETED')] }));
    expect(state.cards.map((c) => c.tableId)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(cardView(state.cards[0])).toEqual({ free: true, totalCents: 0, hasNew: false, hasOpen: false });
    expect(cardView(state.cards[4]).free).toBe(false);
  });

  it('shows tickets newest first by number (BR1.1)', () => {
    const state = buildBoard(boardDto({ 5: [order(12, 5, 'COMPLETED'), order(13, 5, 'CANCELLED'), order(16, 5, 'PENDING'), order(15, 5, 'PREPARING')] }));
    expect(state.cards[4].orders.map((o) => o.number)).toEqual([16, 15, 13, 12]);
  });

  it('highlights every Pending order as New and rings its card; the total leaves out cancelled orders (BR1.2)', () => {
    const state = buildBoard(
      boardDto({
        3: [order(14, 3, 'PREPARING', 2700), order(17, 3, 'PENDING', 1750, { isNew: false })],
        5: [order(13, 5, 'CANCELLED', 900), order(16, 5, 'PENDING', 900)],
        2: [order(11, 2, 'COMPLETED', 1650)],
      }),
    );
    const pendings = state.cards.flatMap((c) => c.orders).filter((o) => o.status === 'PENDING');
    expect(pendings.every((o) => o.isNew)).toBe(true);
    expect(cardView(state.cards[2])).toMatchObject({ hasNew: true, totalCents: 4450, hasOpen: true });
    expect(cardView(state.cards[4])).toMatchObject({ hasNew: true, totalCents: 900 });
    expect(cardView(state.cards[1])).toMatchObject({ hasNew: false, hasOpen: false, totalCents: 1650 });
  });

  it('counts Pending and Preparing orders (BR1.4)', () => {
    const state = buildBoard(
      boardDto({ 3: [order(14, 3, 'PREPARING'), order(17, 3, 'PENDING')], 5: [order(15, 5, 'PREPARING'), order(16, 5, 'PENDING'), order(13, 5, 'CANCELLED')], 7: [order(18, 7, 'PENDING')] }),
    );
    expect(countOpen(state)).toEqual({ pending: 3, preparing: 2 });
  });

  it('a live placement on a Free table makes it occupied, New, and announced (BR1.3)', () => {
    const state = buildBoard(boardDto());
    const result = applyEvent(state, envelope('order.placed', 6, { order: order(20, 6, 'PENDING', 1200) }));
    expect(result.reload).toBe(false);
    expect(result.announce).toBe('New order #20 at Table 6');
    const card = result.state.cards[5];
    expect(card.visitId).toBe('v-6');
    expect(cardView(card)).toMatchObject({ free: false, hasNew: true, totalCents: 1200 });
    expect(countOpen(result.state)).toEqual({ pending: 1, preparing: 0 });
  });

  it('a live move replaces exactly one ticket and removes New; a cancel greys it out (BR1.3)', () => {
    const state = buildBoard(boardDto({ 5: [order(15, 5, 'PENDING'), order(16, 5, 'PENDING')] }));
    const moved = applyEvent(state, envelope('order.status_changed', 5, { number: 16, from: 'PENDING', to: 'PREPARING', statusChangedAt: '2026-12-05T12:05:00.000Z' }));
    expect(findOrder(moved.state, 16)).toMatchObject({ status: 'PREPARING', isNew: false, statusChangedAt: '2026-12-05T12:05:00.000Z' });
    expect(findOrder(moved.state, 15)).toMatchObject({ status: 'PENDING', isNew: true });
    const cancelled = applyEvent(moved.state, envelope('order.cancelled', 5, { number: 15, statusChangedAt: '2026-12-05T12:06:00.000Z' }));
    expect(findOrder(cancelled.state, 15)?.status).toBe('CANCELLED');
    expect(cardView(cancelled.state.cards[4]).hasNew).toBe(false);
  });

  it('table.closed empties the card named by the event tableId to Free (BR1.3)', () => {
    const state = buildBoard(boardDto({ 9: [order(8, 9, 'COMPLETED')], 5: [order(12, 5, 'COMPLETED')] }));
    const result = applyEvent(state, envelope('table.closed', 9, { visitId: 'v-9', closedAt: '2026-12-05T13:00:00.000Z' }));
    expect(result.reload).toBe(false);
    expect(cardView(result.state.cards[8]).free).toBe(true);
    expect(result.state.cards[8].visitId).toBeNull();
    expect(cardView(result.state.cards[4]).free).toBe(false);
  });

  it('an event naming an order or table not on the board asks for a reload (BR1.3)', () => {
    const state = buildBoard(boardDto({ 5: [order(12, 5, 'PENDING')] }));
    expect(applyEvent(state, envelope('order.status_changed', 5, { number: 99, from: 'PENDING', to: 'PREPARING' })).reload).toBe(true);
    expect(applyEvent(state, envelope('order.cancelled', 5, { number: 98 })).reload).toBe(true);
    expect(applyEvent(state, envelope('table.closed', 42, { visitId: 'x' })).reload).toBe(true);
    expect(applyEvent(state, envelope('order.placed', 42, { order: order(30, 42, 'PENDING') })).reload).toBe(true);
    const unknown = applyEvent(state, envelope('item.availability_changed', null, { itemId: 'iced-coffee', soldOut: true }));
    expect(unknown).toEqual({ state, reload: false });
  });

  it('setting a status an order already has changes nothing visible, and an unknown order answers null', () => {
    const state = buildBoard(boardDto({ 5: [order(16, 5, 'PREPARING')] }));
    expect(findOrder(setOrderStatus(state, 16, 'PREPARING')!, 16)?.status).toBe('PREPARING');
    expect(setOrderStatus(state, 404, 'COMPLETED')).toBeNull();
  });

  it("a move's answer moves an order forward but never back behind a later change (BR2.2, BR2.3)", () => {
    const state = buildBoard(boardDto({ 5: [order(16, 5, 'PENDING'), order(17, 5, 'COMPLETED'), order(18, 5, 'CANCELLED'), order(19, 5, 'PREPARING')] }));
    const forward = advanceOrderStatus(state, 16, 'PREPARING', '2026-12-05T12:05:00.000Z');
    expect(findOrder(forward, 16)).toMatchObject({ status: 'PREPARING', isNew: false, statusChangedAt: '2026-12-05T12:05:00.000Z' });
    // a late 200 (Preparing) after the board heard Completed or Cancelled changes nothing
    expect(advanceOrderStatus(state, 17, 'PREPARING')).toBe(state);
    expect(advanceOrderStatus(state, 18, 'PREPARING')).toBe(state);
    expect(advanceOrderStatus(state, 17, 'CANCELLED')).toBe(state);
    // nor does a Pending answer once Preparing, the same status, or an order not on the board
    expect(advanceOrderStatus(state, 19, 'PENDING')).toBe(state);
    expect(advanceOrderStatus(state, 19, 'PREPARING')).toBe(state);
    expect(advanceOrderStatus(state, 404, 'COMPLETED')).toBe(state);
    expect(findOrder(advanceOrderStatus(state, 19, 'COMPLETED'), 19)?.status).toBe('COMPLETED');
  });

  it('refuses a board answer with no tables', () => {
    expect(() => buildBoard({} as never)).toThrow('The board answer has no tables.');
  });

  it('formats money and time ago', () => {
    const now = Date.parse('2026-12-05T12:09:30.000Z');
    expect(formatMoney(1650)).toBe('$16.50');
    expect(timeAgo('2026-12-05T12:09:10.000Z', now)).toBe('just now');
    expect(timeAgo('2026-12-05T12:06:00.000Z', now)).toBe('3 min ago');
    expect(timeAgo('2026-12-05T10:00:00.000Z', now)).toBe('2 h ago');
    expect(timeAgo('not a date', now)).toBe('just now');
  });
});
