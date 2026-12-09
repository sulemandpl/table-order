// Menu: listing, sold-out marks and their event (BR1.1, BR1.2; US1.1, US1.2, US3.3).
import { describe, expect, it } from 'vitest';
import { listMenu } from '../../server/components/menu/repository.ts';
import { setAvailability } from '../../server/components/menu/index.ts';
import { appErrorOf, useFreshApp } from './fixtures.ts';

const app = useFreshApp('u1-menu');

const eventCount = () =>
  app().ctx.withReadTransaction((tx) => tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM events')!.n);

describe('Menu', () => {
  it('lists the 4 categories in seed order, each with its items in seed order', () => {
    const menu = app().ctx.withReadTransaction((tx) => listMenu(tx));
    expect(menu.map((category) => category.name)).toEqual(['Starters', 'Mains', 'Desserts', 'Drinks']);
    expect(menu.map((category) => category.items.map((item) => item.name))).toEqual([
      ['Tomato Bruschetta', 'Crispy Calamari', 'Garden Soup'],
      ['Margherita Pizza', 'Chicken Burger', 'Mushroom Risotto'],
      ['Chocolate Lava Cake', 'Lemon Cheesecake', 'Vanilla Ice Cream'],
      ['Fresh Lemonade', 'Iced Coffee', 'Sparkling Water'],
    ]);
  });

  it('gives every item its fields as plain text and whole cents', () => {
    const items = app().ctx.withReadTransaction((tx) => listMenu(tx)).flatMap((category) => category.items);
    for (const item of items) {
      // v2 (U5, C9): allergens, prepMinutes, optionGroups, isSpecial and special are added; v1's fields are all still there
      expect(Object.keys(item)).toEqual(expect.arrayContaining(['categoryId', 'description', 'id', 'image', 'name', 'position', 'priceCents', 'soldOut']));
      expect(item.name).not.toMatch(/[<>]/);
      expect(item.description).not.toMatch(/[<>]/);
      expect(Number.isInteger(item.priceCents)).toBe(true);
      expect(item.soldOut).toBe(false);
    }
    expect(items.find((item) => item.id === 'iced-coffee')).toMatchObject({ priceCents: 450, image: '☕' });
  });

  it('stores a changed mark and publishes item.availability_changed in the same transaction', () => {
    const { ctx } = app();
    const item = ctx.withWriteTransaction((tx) => setAvailability(ctx, tx, 'mushroom-risotto', { soldOut: true }));
    expect(item).toMatchObject({ id: 'mushroom-risotto', soldOut: true });
    const event = ctx.withReadTransaction((tx) => tx.get<{ type: string; table_id: number | null; payload: string }>('SELECT type, table_id, payload FROM events'));
    expect(event).toEqual({ type: 'item.availability_changed', table_id: null, payload: JSON.stringify({ itemId: 'mushroom-risotto', soldOut: true }) });
  });

  it('publishes nothing when the mark is set to the value it already has', () => {
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => setAvailability(ctx, tx, 'garden-soup', { soldOut: false }));
    expect(eventCount()).toBe(0);
    ctx.withWriteTransaction((tx) => setAvailability(ctx, tx, 'garden-soup', { soldOut: true }));
    ctx.withWriteTransaction((tx) => setAvailability(ctx, tx, 'garden-soup', { soldOut: true }));
    expect(eventCount()).toBe(1);
  });

  it('refuses an unknown item and a mark that is not true or false', () => {
    const { ctx } = app();
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => setAvailability(ctx, tx, 'lobster', { soldOut: true })))).toMatchObject({
      code: 'ITEM_NOT_FOUND',
      httpStatus: 404,
    });
    for (const body of [{ soldOut: 'yes' }, {}, null, [true]]) {
      expect(appErrorOf(() => ctx.withWriteTransaction((tx) => setAvailability(ctx, tx, 'garden-soup', body))).code).toBe('VALIDATION_FAILED');
    }
  });

  it('answers getItems with only the requested items', () => {
    const { ctx } = app();
    const items = ctx.withReadTransaction((tx) => ctx.services.menu.getItems(tx, ['garden-soup', 'iced-coffee', 'nope']));
    expect(items.map((item) => item.id).sort()).toEqual(['garden-soup', 'iced-coffee']);
    expect(ctx.withReadTransaction((tx) => ctx.services.menu.getItems(tx, []))).toEqual([]);
  });
});
