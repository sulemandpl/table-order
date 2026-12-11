// U8 offer state table (functional-spec.md "Offer states"; BR23.1 to BR23.4): every row, through the Recovery
// service inside real write transactions, with the order changes made by Ordering (ADR-011).
import { describe, expect, it } from 'vitest';
import { cancelOrder, moveOrder } from '../../server/components/ordering/service.ts';
import type { Order, ServerContext } from '../../server/context.ts';
import { appErrorOf, eventTypes, placeOn, recoveryOf, useFreshApp } from './fixtures.ts';

const RISOTTO = { itemId: 'mushroom-risotto', quantity: 1, choiceIds: ['spice:medium'] };
const SIX_MINUTES = 6 * 60_000;

function mark(ctx: ServerContext, itemId: string, kind: 'unavailable' | 'delayed') {
  return ctx.withWriteTransaction((tx) => recoveryOf(ctx).markDish(tx, { itemId, kind })).offers;
}

function answer(ctx: ServerContext, order: Order, offerId: string, choice: string, itemId?: string) {
  return ctx.withWriteTransaction((tx) => recoveryOf(ctx).answer(tx, offerId, { tableId: order.tableId, visitId: order.visitId, choice, itemId }));
}

function linesOf(ctx: ServerContext, order: Order) {
  return ctx.withReadTransaction((tx) => ctx.services.ordering.listVisitOrders(tx, order.visitId)).find((o) => o.number === order.number)!;
}

describe('Recovery offer states (U8)', () => {
  const app = useFreshApp('u8-offer-state');

  it('open -> swapped by the diner, through swapLine', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO]);
    const [offer] = mark(ctx, 'mushroom-risotto', 'unavailable');
    const result = answer(ctx, order, offer.offerId, 'swap', 'chicken-burger');
    expect(result).toMatchObject({ kind: 'settled', offer: { status: 'swapped', settledBy: 'diner', chosenItemId: 'chicken-burger' } });
    const after = linesOf(ctx, order);
    expect(after.lines.map((line) => [line.itemId, line.state])).toEqual([
      ['mushroom-risotto', 'removed'],
      ['chicken-burger', 'changed'],
    ]);
    expect(after.lines[1].options.map((option) => option.choiceId)).toContain('spice:medium');
  });

  it('open -> removed by the diner, through removeLine (unavailable reason for an unavailable dish)', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO, { itemId: 'iced-coffee', quantity: 1 }]);
    const [offer] = mark(ctx, 'mushroom-risotto', 'unavailable');
    expect(answer(ctx, order, offer.offerId, 'remove').offer).toMatchObject({ status: 'removed', settledBy: 'diner' });
    expect(linesOf(ctx, order).lines[0]).toMatchObject({ state: 'removed', removedReason: 'unavailable' });
  });

  it('open -> kept by the diner for a delayed dish; keep on an unavailable dish is refused and stays open', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO, { itemId: 'chicken-burger', quantity: 1 }]);
    const [delayed] = mark(ctx, 'mushroom-risotto', 'delayed');
    expect(answer(ctx, order, delayed.offerId, 'wait').offer).toMatchObject({ status: 'kept', settledBy: 'diner' });
    expect(linesOf(ctx, order).lines[0].state).toBe('active');

    const [unavailable] = mark(ctx, 'chicken-burger', 'unavailable');
    const refused = appErrorOf(() => answer(ctx, order, unavailable.offerId, 'wait'));
    expect([refused.code, refused.httpStatus]).toEqual(['VALIDATION_FAILED', 400]);
    expect(ctx.withReadTransaction((tx) => recoveryOf(ctx).listOpen(tx)).map((o) => o.offerId)).toEqual([unavailable.offerId]);
  });

  it('open -> removed by timeout after 5 minutes for an unavailable dish (reason unavailable)', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO, { itemId: 'iced-coffee', quantity: 1 }]);
    const [offer] = mark(ctx, 'mushroom-risotto', 'unavailable');
    const service = recoveryOf(ctx);
    expect(ctx.withWriteTransaction((tx) => service.timeout(tx, offer.offerId))).toBeNull(); // not yet due
    service.clock.setClockForTests(SIX_MINUTES);
    try {
      expect(ctx.withWriteTransaction((tx) => service.timeout(tx, offer.offerId))).toMatchObject({ status: 'removed', settledBy: 'timeout' });
    } finally {
      service.clock.setClockForTests(0);
    }
    expect(linesOf(ctx, order).lines[0]).toMatchObject({ state: 'removed', removedReason: 'unavailable' });
  });

  it('open -> kept by timeout after 5 minutes for a delayed dish, with no order change', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO]);
    const [offer] = mark(ctx, 'mushroom-risotto', 'delayed');
    const service = recoveryOf(ctx);
    service.clock.setClockForTests(SIX_MINUTES);
    try {
      expect(ctx.withWriteTransaction((tx) => service.timeout(tx, offer.offerId))).toMatchObject({ status: 'kept', settledBy: 'timeout' });
    } finally {
      service.clock.setClockForTests(0);
    }
    expect(linesOf(ctx, order).lines.map((line) => line.state)).toEqual(['active']);
  });

  it('open -> closed as order-finished when the order is Completed or Cancelled first', () => {
    const { ctx } = app();
    const completed = placeOn(ctx, 3, [RISOTTO]);
    const cancelled = placeOn(ctx, 9, [RISOTTO]);
    const offers = mark(ctx, 'mushroom-risotto', 'delayed');
    ctx.withWriteTransaction((tx) => {
      moveOrder(ctx, tx, String(completed.number), { from: 'PENDING', to: 'PREPARING' });
      moveOrder(ctx, tx, String(completed.number), { from: 'PREPARING', to: 'COMPLETED' });
      cancelOrder(ctx, tx, 9, String(cancelled.number));
    });
    const settled = ctx.withReadTransaction((tx) => offers.map((offer) => recoveryOf(ctx).listForVisit(tx, offer.tableId, offer.visitId!)[0]));
    expect(settled.map((offer) => [offer.status, offer.settledBy])).toEqual([
      ['closed', 'order-finished'],
      ['closed', 'order-finished'],
    ]);
    expect(eventTypes(ctx).filter((type) => type === 'recovery.settled')).toHaveLength(2);
  });

  it('a swap refused as sold out rolls the whole answer back: the offer stays open and the line unchanged', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO]);
    const [offer] = mark(ctx, 'mushroom-risotto', 'unavailable');
    ctx.withWriteTransaction((tx) => ctx.services.menu.setSoldOut(tx, 'chicken-burger', true));
    const refused = appErrorOf(() => answer(ctx, order, offer.offerId, 'swap', 'chicken-burger'));
    expect(refused.code).toBe('ITEM_SOLD_OUT');
    expect(ctx.withReadTransaction((tx) => recoveryOf(ctx).listOpen(tx)).map((o) => [o.offerId, o.status])).toEqual([[offer.offerId, 'open']]);
    expect(linesOf(ctx, order).lines.map((line) => [line.itemId, line.state])).toEqual([['mushroom-risotto', 'active']]);
  });

  it('any answer to a settled offer is refused with 409 OFFER_SETTLED, carrying the offer, and changes nothing', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO]);
    const [offer] = mark(ctx, 'mushroom-risotto', 'unavailable');
    answer(ctx, order, offer.offerId, 'swap', 'chicken-burger');
    const events = eventTypes(ctx).length;
    for (const [choice, itemId] of [['remove'], ['swap', 'margherita-pizza'], ['wait']] as Array<[string, string?]>) {
      const refused = appErrorOf(() => answer(ctx, order, offer.offerId, choice, itemId));
      expect([refused.code, refused.httpStatus]).toEqual(['OFFER_SETTLED', 409]);
      expect((refused.details as { offer: { status: string } }).offer.status).toBe('swapped');
    }
    expect(eventTypes(ctx)).toHaveLength(events);
    expect(linesOf(ctx, order).lines.map((line) => line.state)).toEqual(['removed', 'changed']);
  });
});
