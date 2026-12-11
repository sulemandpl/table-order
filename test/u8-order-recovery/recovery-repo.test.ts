// U8 data model and repository (recovery_offers, data step recovery:1; BR21.1, BR21.2, BR23.1 to BR23.5, BR26.1).
import { describe, expect, it } from 'vitest';
import { listMenu } from '../../server/components/menu/repository.ts';
import {
  getOffer,
  listOpenOffers,
  listOpenOffersForOrder,
  listOverdueOfferIds,
  listVisitOffers,
  openOfferForLine,
  recoveryStep1,
  settleOffer,
  upgradeToUnavailable,
} from '../../server/components/recovery/repository.ts';
import { placeOn, storeOffer, useFreshApp } from './fixtures.ts';

const RISOTTO = { itemId: 'mushroom-risotto', quantity: 1, choiceIds: ['spice:medium'] };

describe('Recovery storage (U8)', () => {
  const app = useFreshApp('u8-recovery-repo');

  it('recovery:1 creates the table and its indexes once, recorded in AppMeta (BR21.1)', () => {
    const { ctx } = app();
    expect(ctx.db.getMeta('step:recovery:1')).not.toBeNull();
    const objects = ctx.withReadTransaction((tx) =>
      tx.all<{ name: string }>("SELECT name FROM sqlite_master WHERE tbl_name = 'recovery_offers' AND name NOT LIKE 'sqlite_%' ORDER BY name").map((row) => row.name),
    );
    expect(objects).toEqual(['recovery_offers', 'recovery_offers_by_visit', 'recovery_offers_due', 'recovery_offers_one_open']);
  });

  it('re-running recovery:1 changes nothing: the offers stay (BR26.1)', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO]);
    const offerId = storeOffer(ctx, order);
    ctx.withWriteTransaction((tx) => recoveryStep1(tx));
    expect(ctx.withReadTransaction((tx) => getOffer(tx, offerId))?.status).toBe('open');
  });

  it('leaves v1 and U5 data as it was: the seed menu, the special dishes and the 10 tables still load', () => {
    const { ctx } = app();
    const { menu, tables, specials } = ctx.withReadTransaction((tx) => ({
      menu: listMenu(tx),
      tables: ctx.services.tables.listTables(tx),
      specials: ctx.services.menu.listSpecialDishes(tx),
    }));
    expect(menu.map((category) => category.name)).toEqual(['Starters', 'Mains', 'Desserts', 'Drinks']);
    expect(menu.flatMap((category) => category.items)).toHaveLength(12);
    expect(specials).toHaveLength(3);
    expect(tables).toHaveLength(10);
  });

  it('allows one open offer per line; a settled one makes room for the next (entities: partial unique index)', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO]);
    const first = storeOffer(ctx, order);
    expect(() => storeOffer(ctx, order)).toThrow(/UNIQUE/);
    ctx.withWriteTransaction((tx) => settleOffer(tx, first, { status: 'kept', by: 'diner', at: new Date().toISOString() }));
    const second = storeOffer(ctx, order, { kind: 'delayed' });
    expect(ctx.withReadTransaction((tx) => openOfferForLine(tx, order.lines[0].lineId))?.offerId).toBe(second);
  });

  it('round-trips every field and every settled state (C16 RecoveryOffer)', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO, { itemId: 'chicken-burger', quantity: 2 }, { itemId: 'margherita-pizza', quantity: 1 }]);
    const alternatives = [{ itemId: 'chicken-burger', name: 'Chicken Burger', prepMinutes: 15, unitPriceCents: 1350, allergens: ['gluten'], carriedChoiceIds: ['spice:medium'], options: ['Medium'], image: '🍔' }];
    const ids = [0, 1, 2].map((lineIndex) => storeOffer(ctx, order, { lineIndex, alternatives }));
    const at = new Date().toISOString();
    ctx.withWriteTransaction((tx) => {
      settleOffer(tx, ids[0], { status: 'swapped', by: 'diner', at, chosenItemId: 'chicken-burger' });
      settleOffer(tx, ids[1], { status: 'removed', by: 'timeout', at });
      settleOffer(tx, ids[2], { status: 'closed', by: 'order-finished', at });
    });
    const offers = ctx.withReadTransaction((tx) => ids.map((id) => getOffer(tx, id)!));
    expect(offers.map((offer) => [offer.status, offer.settledBy, offer.chosenItemId])).toEqual([
      ['swapped', 'diner', 'chicken-burger'],
      ['removed', 'timeout', null],
      ['closed', 'order-finished', null],
    ]);
    expect(offers[0]).toMatchObject({
      tableId: 3,
      visitId: order.visitId,
      number: order.number,
      lineId: order.lines[0].lineId,
      itemId: 'mushroom-risotto',
      itemName: 'Mushroom Risotto',
      quantity: 1,
      kind: 'unavailable',
      alternatives,
      options: ['Medium'],
      unitPriceCents: 1400,
      settledAt: at,
    });
    expect(Date.parse(offers[0].expiresAt) - Date.parse(offers[0].markedAt)).toBe(5 * 60_000);
    // An open offer has no settledBy and no settledAt; the table refuses an open one that has (entities constraint).
    expect(() => ctx.withWriteTransaction((tx) => tx.run("UPDATE recovery_offers SET status = 'open' WHERE offer_id = ?", ids[0]))).toThrow(/CHECK/);
  });

  it('lists overdue open offers by expiresAt only (BR23.3)', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO, { itemId: 'chicken-burger', quantity: 1 }, { itemId: 'margherita-pizza', quantity: 1 }]);
    const now = Date.parse('2026-12-10T12:00:00.000Z');
    const iso = (ms: number) => new Date(ms).toISOString();
    const late = storeOffer(ctx, order, { lineIndex: 0, markedAt: iso(now - 6 * 60_000), expiresAt: iso(now - 60_000) });
    const exactly = storeOffer(ctx, order, { lineIndex: 1, markedAt: iso(now - 5 * 60_000), expiresAt: iso(now) });
    storeOffer(ctx, order, { lineIndex: 2, markedAt: iso(now - 60_000), expiresAt: iso(now + 4 * 60_000) });
    expect(ctx.withReadTransaction((tx) => listOverdueOfferIds(tx, iso(now)))).toEqual([late, exactly]);
    ctx.withWriteTransaction((tx) => settleOffer(tx, late, { status: 'kept', by: 'timeout', at: iso(now) }));
    expect(ctx.withReadTransaction((tx) => listOverdueOfferIds(tx, iso(now)))).toEqual([exactly]);
  });

  it('settles only an open offer: a settled one stays as it was (BR23.1 state guard)', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO]);
    const offerId = storeOffer(ctx, order);
    const at = new Date().toISOString();
    expect(ctx.withWriteTransaction((tx) => settleOffer(tx, offerId, { status: 'swapped', by: 'diner', at, chosenItemId: 'chicken-burger' }))).toBe(true);
    expect(ctx.withWriteTransaction((tx) => settleOffer(tx, offerId, { status: 'removed', by: 'timeout', at: new Date(Date.now() + 1000).toISOString() }))).toBe(false);
    expect(ctx.withReadTransaction((tx) => getOffer(tx, offerId))).toMatchObject({ status: 'swapped', settledBy: 'diner', settledAt: at, chosenItemId: 'chicken-burger' });
  });

  it('upgrades an open delayed offer to unavailable in place with a fresh 5 minutes; nothing else upgrades (BR21.1)', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO, { itemId: 'chicken-burger', quantity: 1 }]);
    const delayed = storeOffer(ctx, order, { kind: 'delayed' });
    const unavailable = storeOffer(ctx, order, { lineIndex: 1, kind: 'unavailable' });
    const markedAt = new Date(Date.now() + 60_000).toISOString();
    const expiresAt = new Date(Date.parse(markedAt) + 5 * 60_000).toISOString();
    const alternatives = [{ itemId: 'margherita-pizza', name: 'Margherita Pizza', prepMinutes: 14, unitPriceCents: 1200, allergens: [], carriedChoiceIds: [], options: [], image: '' }];
    expect(ctx.withWriteTransaction((tx) => upgradeToUnavailable(tx, delayed, { markedAt, expiresAt, alternatives }))).toBe(true);
    expect(ctx.withWriteTransaction((tx) => upgradeToUnavailable(tx, unavailable, { markedAt, expiresAt, alternatives }))).toBe(false);
    expect(ctx.withReadTransaction((tx) => getOffer(tx, delayed))).toMatchObject({ offerId: delayed, kind: 'unavailable', markedAt, expiresAt, alternatives, status: 'open' });
  });

  it('lists a visit\'s offers, open and settled, by markedAt, and never another visit\'s (BR23.5)', () => {
    const { ctx } = app();
    const first = placeOn(ctx, 3, [RISOTTO]);
    const second = placeOn(ctx, 3, [RISOTTO]);
    const other = placeOn(ctx, 9, [RISOTTO]);
    const a = storeOffer(ctx, first, { markedAt: '2026-12-10T12:00:00.000Z' });
    const b = storeOffer(ctx, second, { markedAt: '2026-12-10T11:00:00.000Z' });
    storeOffer(ctx, other);
    ctx.withWriteTransaction((tx) => settleOffer(tx, a, { status: 'kept', by: 'diner', at: new Date().toISOString() }));
    expect(ctx.withReadTransaction((tx) => listVisitOffers(tx, 3, first.visitId)).map((offer) => offer.offerId)).toEqual([b, a]);
    expect(ctx.withReadTransaction((tx) => listVisitOffers(tx, 9, first.visitId))).toEqual([]);
  });

  it('lists the open offers of one order, and every open offer for the board (BR23.4, BR24.3)', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 3, [RISOTTO, { itemId: 'chicken-burger', quantity: 1 }]);
    const other = placeOn(ctx, 9, [RISOTTO]);
    const one = storeOffer(ctx, order);
    const two = storeOffer(ctx, order, { lineIndex: 1 });
    const three = storeOffer(ctx, other);
    ctx.withWriteTransaction((tx) => settleOffer(tx, two, { status: 'kept', by: 'diner', at: new Date().toISOString() }));
    expect(ctx.withReadTransaction((tx) => listOpenOffersForOrder(tx, order.number)).map((offer) => offer.offerId)).toEqual([one]);
    expect(ctx.withReadTransaction((tx) => listOpenOffers(tx)).map((offer) => offer.offerId).sort()).toEqual([one, three].sort());
  });
});
