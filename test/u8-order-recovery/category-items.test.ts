// U8's Menu category read (C14 addition; BR21.4): the dish ids of a dish's category, in menu order.
import { describe, expect, it } from 'vitest';
import { listCategoryItemIds } from '../../server/components/menu/categoryItems.ts';
import { useFreshApp } from './fixtures.ts';

type MenuWithCategory = { listCategoryItemIds(tx: unknown, itemId: string): string[] };

describe('Menu listCategoryItemIds (U8)', () => {
  const app = useFreshApp('u8-category-items');

  it('answers the dish\'s category in menu order, the dish itself included, through Menu\'s service list', () => {
    const { ctx } = app();
    const viaService = ctx.withReadTransaction((tx) => (ctx.services.menu as unknown as MenuWithCategory).listCategoryItemIds(tx, 'mushroom-risotto'));
    expect(viaService).toEqual(['margherita-pizza', 'chicken-burger', 'mushroom-risotto', 'truffle-tagliatelle', 'spiced-lamb-flatbread']);
    expect(ctx.withReadTransaction((tx) => listCategoryItemIds(tx, 'iced-coffee'))).toEqual(['fresh-lemonade', 'iced-coffee', 'sparkling-water']);
  });

  it('answers nothing for an unknown dish', () => {
    const { ctx } = app();
    expect(ctx.withReadTransaction((tx) => listCategoryItemIds(tx, 'no-such-dish'))).toEqual([]);
    expect(ctx.withReadTransaction((tx) => listCategoryItemIds(tx, ''))).toEqual([]);
  });

  it('includes sold-out and special dishes, for the caller to filter with getItemFacts', () => {
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => ctx.services.menu.setSoldOut(tx, 'chicken-burger', true));
    const ids = ctx.withReadTransaction((tx) => listCategoryItemIds(tx, 'margherita-pizza'));
    expect(ids).toContain('chicken-burger');
    const facts = ctx.withReadTransaction((tx) => ctx.services.menu.getItemFacts(tx, ids));
    expect(facts.filter((dish) => dish.soldOut).map((dish) => dish.itemId)).toEqual(['chicken-burger']);
    expect(facts.filter((dish) => dish.isSpecial).map((dish) => dish.itemId)).toEqual(['truffle-tagliatelle', 'spiced-lamb-flatbread']);
  });
});
