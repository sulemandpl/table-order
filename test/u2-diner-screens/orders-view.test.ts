// The My orders screen's rules (BR3.1 to BR3.5; US2.1, US2.2).
import { describe, expect, it } from 'vitest';
import {
  applyOrderEvent,
  beginReload,
  canCancel,
  cancelOutcome,
  eventChange,
  finishReload,
  idleGuard,
  newestFirst,
  noteChange,
  statusView,
  upsertOrder,
  type Order,
} from '../../client/src/screens/diner/parts/ordersView.ts';
import { timeAgo } from '../../client/src/screens/diner/parts/format.ts';
import { envelope, order } from './fixtures.ts';

describe('My orders view', () => {
  it('lists the orders newest first (BR3.1)', () => {
    expect(newestFirst([order(12), order(16), order(13), order(15)]).map((o) => o.number)).toEqual([16, 15, 13, 12]);
  });

  it('a live status change replaces that one order and is announced (BR3.3)', () => {
    const list = [order(16), order(15)];
    const result = applyOrderEvent(
      list,
      envelope('order.status_changed', { number: 16, from: 'PENDING', to: 'PREPARING', statusChangedAt: '2026-12-05T10:05:00.000Z' }),
      5,
    );
    expect(result.reload).toBe(false);
    expect(result.orders.map((o) => [o.number, o.status])).toEqual([[16, 'PREPARING'], [15, 'PENDING']]);
    expect(result.orders[0]).toMatchObject({ isNew: false, statusChangedAt: '2026-12-05T10:05:00.000Z' });
    expect(result.announcement).toBe('Order #16 is now Preparing.');

    const cancelled = applyOrderEvent(result.orders, envelope('order.cancelled', { number: 15, statusChangedAt: 'x' }, 5, 2), 5);
    expect(cancelled.orders[1].status).toBe('CANCELLED');
  });

  it('an order placed from another phone is added at the top; an unknown number asks for a reload (BR3.3)', () => {
    const added = applyOrderEvent([order(15)], envelope('order.placed', { order: order(17) }), 5);
    expect(added.orders.map((o) => o.number)).toEqual([17, 15]);
    expect(added.announcement).toBe('Order #17 placed.');
    const again = applyOrderEvent(added.orders, envelope('order.placed', { order: order(17) }), 5);
    expect(again.orders).toHaveLength(2);

    const unknown = applyOrderEvent([order(15)], envelope('order.status_changed', { number: 99, from: 'PENDING', to: 'PREPARING' }), 5);
    expect(unknown).toMatchObject({ reload: true });
    // another table's event, a menu event and a reload change nothing here
    expect(applyOrderEvent([order(15)], envelope('order.placed', { order: order(18) }, 6), 5).orders).toHaveLength(1);
    expect(applyOrderEvent([order(15)], envelope('item.availability_changed', { itemId: 'x', soldOut: true }, null), 5).reload).toBe(false);
    expect(applyOrderEvent([order(15)], { type: 'stream.reload', reason: 'too-old' }, 5).reload).toBe(false);
  });

  it('Cancelled has no button and no progress bar; Preparing and Completed say so instead (BR3.4)', () => {
    expect(statusView('CANCELLED')).toMatchObject({ word: 'Cancelled', icon: '✕', progress: 0, footNote: null });
    expect(statusView('PREPARING')).toMatchObject({ word: 'Preparing', icon: '🍳', progress: 2, footNote: 'The kitchen has started it' });
    expect(statusView('COMPLETED')).toMatchObject({ word: 'Completed', icon: '✓', progress: 3, footNote: 'Served' });
    expect(statusView('PENDING')).toMatchObject({ word: 'Pending', icon: '⏳', progress: 1, chipClass: 'chip-pending' });
    expect(canCancel(order(1, 'CANCELLED'))).toBe(false);
  });

  it('only a Pending order can be cancelled (BR3.4)', () => {
    expect(canCancel(order(1, 'PENDING'))).toBe(true);
    expect(canCancel(order(1, 'PREPARING'))).toBe(false);
    expect(canCancel(order(1, 'COMPLETED'))).toBe(false);
    const done = cancelOutcome(16, { ok: true, order: order(16, 'CANCELLED') });
    expect(done).toMatchObject({ kind: 'cancelled', announcement: 'Order #16 cancelled.' });
  });

  it('STATUS_CONFLICT says "Order #<n> can\'t be cancelled" and gives the current status; other refusals show the server\'s sentence (BR3.5)', () => {
    const lost = cancelOutcome(16, {
      ok: false,
      error: { status: 409, code: 'STATUS_CONFLICT', message: 'x', details: { currentStatus: 'PREPARING' } },
    });
    expect(lost).toEqual({
      kind: 'conflict',
      status: 'PREPARING',
      notice: { kind: 'info', title: "Order #16 can't be cancelled", text: 'The kitchen has already started preparing it.' },
    });
    const gone = cancelOutcome(16, { ok: false, error: { status: 409, code: 'STATUS_CONFLICT', message: 'x', details: { currentStatus: 'CANCELLED' } } });
    expect(gone).toMatchObject({ status: 'CANCELLED', notice: { text: 'It was already cancelled.' } });
    const odd = cancelOutcome(16, { ok: false, error: { status: 409, code: 'STATUS_CONFLICT', message: 'x' } });
    expect(odd).toMatchObject({ kind: 'conflict', status: null });
    const down = cancelOutcome(16, { ok: false, error: { status: 0, code: 'NETWORK_ERROR', message: "We couldn't reach the server." } });
    expect(down).toEqual({ kind: 'error', notice: { kind: 'error', title: "Order #16 wasn't cancelled", text: "We couldn't reach the server." } });
  });

  it('a reload answer older than a live status change or a cancel result does not undo it (BR3.3, BR3.6)', () => {
    const statuses = (orders: Order[]) => orders.map((o) => [o.number, o.status]);
    let guard = idleGuard();
    // a change with no reload out is not kept
    guard = noteChange(guard, (orders) => orders);
    expect(guard.heard).toHaveLength(0);

    // a reload goes out; while it is out the kitchen starts #16, the phone cancels #15, and #17 is placed
    guard = beginReload(guard);
    guard = noteChange(guard, eventChange(envelope('order.status_changed', { number: 16, from: 'PENDING', to: 'PREPARING' }, 5, 7), 5));
    guard = noteChange(guard, (orders) => upsertOrder(orders, order(15, 'CANCELLED')));
    // a second reload started meanwhile keeps what was heard since the first
    guard = beginReload(guard);
    guard = noteChange(guard, eventChange(envelope('order.placed', { order: order(17) }, 5, 8), 5));
    expect(guard.heard).toHaveLength(3);

    // its answer was read before all three: they are replayed onto it, newest first
    const stale = finishReload(guard, [order(15), order(16)]);
    expect(statuses(stale.orders)).toEqual([[17, 'PENDING'], [16, 'PREPARING'], [15, 'CANCELLED']]);
    expect(stale.guard).toEqual(idleGuard());

    // an answer newer than a heard event keeps its status: an order never moves back
    const fresh = finishReload(
      { reloading: true, heard: [eventChange(envelope('order.status_changed', { number: 16, from: 'PENDING', to: 'PREPARING' }, 5, 7), 5)] },
      [order(16, 'COMPLETED')],
    );
    expect(statuses(fresh.orders)).toEqual([[16, 'COMPLETED']]);
  });

  it('says how long ago each order was placed', () => {
    const now = Date.parse('2026-12-05T10:14:10.000Z');
    expect(timeAgo('2026-12-05T10:14:00.000Z', now)).toBe('just now');
    expect(timeAgo('2026-12-05T10:13:00.000Z', now)).toBe('1 min ago');
    expect(timeAgo('2026-12-05T10:00:00.000Z', now)).toBe('14 min ago');
  });
});
