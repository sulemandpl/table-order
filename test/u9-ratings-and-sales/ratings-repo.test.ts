// U9 data model and repository (dish_ratings, data step ratings:1; BR27.3, BR28.1, BR31.1).
import { describe, expect, it } from 'vitest';
import { listMenu } from '../../server/components/menu/repository.ts';
import {
  countsForDate,
  createRatingsTables,
  hasRated,
  phoneCount,
  phoneRatings,
  saveRating,
  visitRatings,
  type DishRating,
} from '../../server/components/ratings/repository.ts';
import { BURGER, PIZZA, placeOn, useFreshApp } from './fixtures.ts';

const PHONE_A = 'phone-aaaaaaaa';
const PHONE_B = 'phone-bbbbbbbb';

function rating(visitId: string, overrides: Partial<DishRating> = {}): DishRating {
  return {
    visitId,
    tableId: 4,
    itemId: 'chicken-burger',
    phoneId: PHONE_A,
    rating: 'happy',
    savedAt: '2026-12-10T12:00:00.000Z',
    savedDate: '2026-12-10',
    ...overrides,
  };
}

describe('Ratings storage (U9)', () => {
  const app = useFreshApp('u9-ratings-repo');

  // ---------- Data model (step 4) ----------

  it('ratings:1 creates the table and its index once, recorded in AppMeta (BR31.1)', () => {
    const { ctx } = app();
    expect(ctx.db.getMeta('step:ratings:1')).not.toBeNull();
    const objects = ctx.withReadTransaction((tx) =>
      tx.all<{ name: string }>("SELECT name FROM sqlite_master WHERE tbl_name = 'dish_ratings' AND name NOT LIKE 'sqlite_%' ORDER BY name").map((row) => row.name),
    );
    expect(objects).toEqual(['dish_ratings', 'dish_ratings_by_date']);
  });

  it('re-running ratings:1 changes nothing: the ratings stay', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 4, [BURGER]);
    ctx.withWriteTransaction((tx) => saveRating(tx, rating(order.visitId)));
    ctx.withWriteTransaction((tx) => createRatingsTables(tx));
    expect(ctx.withReadTransaction((tx) => visitRatings(tx, order.visitId))).toHaveLength(1);
  });

  it('leaves v1, U5 and U8 data as it was: the seed menu, the special dishes, the tables and the offers table load', () => {
    const { ctx } = app();
    const { menu, tables, specials, offers } = ctx.withReadTransaction((tx) => ({
      menu: listMenu(tx),
      tables: ctx.services.tables.listTables(tx),
      specials: ctx.services.menu.listSpecialDishes(tx),
      offers: tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM recovery_offers')?.n,
    }));
    expect(menu.map((category) => category.name)).toEqual(['Starters', 'Mains', 'Desserts', 'Drinks']);
    expect(menu.flatMap((category) => category.items)).toHaveLength(12);
    expect(specials).toHaveLength(3);
    expect(tables).toHaveLength(10);
    expect(offers).toBe(0);
    expect(ctx.db.getMeta('step:recovery:1')).not.toBeNull();
  });

  it('keeps one row per (visit, dish, phone): a second insert for the same key is refused by the table', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 4, [BURGER]);
    ctx.withWriteTransaction((tx) => saveRating(tx, rating(order.visitId)));
    expect(() =>
      ctx.withWriteTransaction((tx) =>
        tx.run(
          "INSERT INTO dish_ratings (visit_id, table_id, item_id, phone_id, rating, saved_at, saved_date) VALUES (?, 4, 'chicken-burger', ?, 'neutral', 'x', 'y')",
          order.visitId,
          PHONE_A,
        ),
      ),
    ).toThrow(/UNIQUE|PRIMARY KEY/);
  });

  it('refuses a rating value that is not happy, neutral or unhappy, and a phone id that is too short', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 4, [BURGER]);
    expect(() => ctx.withWriteTransaction((tx) => saveRating(tx, rating(order.visitId, { rating: 'great' as never })))).toThrow(/CHECK/);
    expect(() => ctx.withWriteTransaction((tx) => saveRating(tx, rating(order.visitId, { phoneId: 'short' })))).toThrow(/CHECK/);
    expect(ctx.withReadTransaction((tx) => visitRatings(tx, order.visitId))).toEqual([]);
  });

  // ---------- Repository (step 6) ----------

  it('a later save replaces the rating: one row, with the new rating, savedAt and savedDate (BR27.3)', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 4, [BURGER]);
    ctx.withWriteTransaction((tx) => saveRating(tx, rating(order.visitId, { savedAt: '2026-12-09T22:00:00.000Z', savedDate: '2026-12-09' })));
    ctx.withWriteTransaction((tx) => saveRating(tx, rating(order.visitId, { rating: 'unhappy' })));
    expect(ctx.withReadTransaction((tx) => visitRatings(tx, order.visitId))).toEqual([rating(order.visitId, { rating: 'unhappy' })]);
  });

  it("reads one phone's ratings for a visit, and no other phone's or visit's", () => {
    const { ctx } = app();
    const order = placeOn(ctx, 4, [BURGER, PIZZA]);
    const other = placeOn(ctx, 6, [BURGER]);
    ctx.withWriteTransaction((tx) => {
      saveRating(tx, rating(order.visitId));
      saveRating(tx, rating(order.visitId, { itemId: 'margherita-pizza', rating: 'neutral' }));
      saveRating(tx, rating(order.visitId, { phoneId: PHONE_B, rating: 'unhappy' }));
      saveRating(tx, rating(other.visitId, { tableId: 6, rating: 'unhappy' }));
    });
    const mine = ctx.withReadTransaction((tx) => phoneRatings(tx, order.visitId, PHONE_A));
    expect(Object.fromEntries(mine)).toEqual({ 'chicken-burger': 'happy', 'margherita-pizza': 'neutral' });
  });

  it('counts the different phone ids on a visit, and knows which have rated', () => {
    const { ctx } = app();
    const order = placeOn(ctx, 4, [BURGER, PIZZA]);
    expect(ctx.withReadTransaction((tx) => phoneCount(tx, order.visitId))).toBe(0);
    ctx.withWriteTransaction((tx) => {
      saveRating(tx, rating(order.visitId));
      saveRating(tx, rating(order.visitId, { itemId: 'margherita-pizza' }));
      saveRating(tx, rating(order.visitId, { phoneId: PHONE_B }));
    });
    expect(ctx.withReadTransaction((tx) => phoneCount(tx, order.visitId))).toBe(2);
    expect(ctx.withReadTransaction((tx) => hasRated(tx, order.visitId, PHONE_B))).toBe(true);
    expect(ctx.withReadTransaction((tx) => hasRated(tx, order.visitId, 'phone-cccccccc'))).toBe(false);
  });

  it("counts a day's ratings per dish and leaves out ratings last saved on another day (BR28.1)", () => {
    const { ctx } = app();
    const order = placeOn(ctx, 4, [BURGER, PIZZA]);
    ctx.withWriteTransaction((tx) => {
      saveRating(tx, rating(order.visitId));
      saveRating(tx, rating(order.visitId, { phoneId: PHONE_B, rating: 'unhappy' }));
      saveRating(tx, rating(order.visitId, { itemId: 'margherita-pizza', rating: 'neutral' }));
      saveRating(tx, rating(order.visitId, { itemId: 'margherita-pizza', phoneId: PHONE_B, savedDate: '2026-12-09' }));
    });
    expect(ctx.withReadTransaction((tx) => countsForDate(tx, '2026-12-10'))).toEqual([
      { itemId: 'chicken-burger', happy: 1, neutral: 0, unhappy: 1 },
      { itemId: 'margherita-pizza', happy: 0, neutral: 1, unhappy: 0 },
    ]);
    expect(ctx.withReadTransaction((tx) => countsForDate(tx, '2026-12-08'))).toEqual([]);
  });
});
