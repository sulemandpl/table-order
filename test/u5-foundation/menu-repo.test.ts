// Menu repository (U5): dish facts, option groups, special dishes on the Menu only while running
// (C9; BR2.3, BR6.2, BR8.5).
import { describe, expect, it } from 'vitest';
import { getItemFacts, getMenuItemV2, groupsFor, listMenu } from '../../server/components/menu/repository.ts';
import { eventTypes, useFreshApp } from './fixtures.ts';

describe('Menu repository (U5)', () => {
  const app = useFreshApp('u5-menu-repo');

  it('lists every dish with its C9 fields, allergens sorted and groups in menu order', () => {
    const categories = app().ctx.withReadTransaction((tx) => listMenu(tx));
    const pizza = categories[1].items.find((item) => item.id === 'margherita-pizza')!;
    expect(pizza).toMatchObject({ priceCents: 1200, allergens: ['gluten', 'milk'], prepMinutes: 14, isSpecial: false, special: null });
    expect(pizza.optionGroups.map((group) => [group.optionGroupId, group.name, group.kind])).toEqual([
      ['spice', 'Spice level', 'one'],
      ['extras', 'Extras', 'several'],
    ]);
    expect(pizza.optionGroups[0].choices.map((choice) => choice.name)).toEqual(['Mild', 'Medium', 'Hot']);
    const calamari = categories[0].items.find((item) => item.id === 'crispy-calamari')!;
    expect(calamari.allergens).toEqual(['eggs', 'gluten', 'molluscs']);
    expect(calamari.optionGroups).toEqual([]);
  });

  it('shows a special dish only while its special runs, with special set (BR6.2)', () => {
    const running = { runId: 'run-1', endsAt: '2030-01-01T00:00:00.000Z', left: 4 };
    const { hidden, shown } = app().ctx.withReadTransaction((tx) => ({
      hidden: listMenu(tx, () => null),
      shown: listMenu(tx, (itemId) => (itemId === 'truffle-tagliatelle' ? running : null)),
    }));
    const ids = (menu: typeof hidden) => menu.flatMap((category) => category.items.map((item) => item.id));
    expect(ids(hidden)).not.toContain('truffle-tagliatelle');
    expect(ids(hidden)).toHaveLength(12);
    const mains = shown.find((category) => category.id === 'mains')!.items;
    expect(mains.map((item) => item.id)).toEqual(['margherita-pizza', 'chicken-burger', 'mushroom-risotto', 'truffle-tagliatelle']);
    expect(mains[3]).toMatchObject({ isSpecial: true, special: running, priceCents: 1600, image: '🍝' });
    expect(ids(shown)).not.toContain('mango-passion-pavlova');
  });

  it('answers getItemFacts for special dishes too, in the order asked, skipping unknown ids', () => {
    const facts = app().ctx.withReadTransaction((tx) =>
      getItemFacts(tx, ['mango-passion-pavlova', 'nope', 'fresh-lemonade', 'fresh-lemonade']),
    );
    expect(facts.map((fact) => fact.itemId)).toEqual(['mango-passion-pavlova', 'fresh-lemonade']);
    expect(facts[0]).toMatchObject({ categoryId: 'desserts', isSpecial: true, allergens: ['eggs', 'milk'], prepMinutes: 5, optionGroups: [] });
    expect(facts[1].optionGroups[0]).toEqual({
      optionGroupId: 'size',
      name: 'Size',
      kind: 'one',
      choices: [
        { choiceId: 'size:regular', name: 'Regular', priceCents: 0 },
        { choiceId: 'size:large', name: 'Large', priceCents: 100 },
      ],
    });
    expect(app().ctx.withReadTransaction((tx) => getItemFacts(tx, []))).toEqual([]);
  });

  it('keeps a dish\'s groups to itself and answers none for a dish without groups', () => {
    const groups = app().ctx.withReadTransaction((tx) => groupsFor(tx, ['chicken-burger', 'garden-soup', 'truffle-tagliatelle']));
    expect(groups.get('chicken-burger')!.map((group) => group.choices.length)).toEqual([3, 3]);
    expect(groups.get('truffle-tagliatelle')![1].choices).toEqual([{ choiceId: 'extras:extra-parmesan', name: 'Extra parmesan', priceCents: 150 }]);
    expect(groups.has('garden-soup')).toBe(false);
    expect(app().ctx.withReadTransaction((tx) => groupsFor(tx, []).size)).toBe(0);
  });

  it('sets a sold-out mark through the C14 service, publishing only on a change, and answers null for an unknown dish', () => {
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => ctx.services.menu.setSoldOut(tx, 'garden-soup', true));
    ctx.withWriteTransaction((tx) => ctx.services.menu.setSoldOut(tx, 'garden-soup', true));
    expect(eventTypes(ctx).filter((type) => type === 'item.availability_changed')).toHaveLength(1);
    expect(ctx.withReadTransaction((tx) => getItemFacts(tx, ['garden-soup'])[0].soldOut)).toBe(true);
    expect(ctx.withReadTransaction((tx) => getMenuItemV2(tx, 'nope'))).toBeNull();
    expect(() => ctx.withWriteTransaction((tx) => ctx.services.menu.setSoldOut(tx, 'nope', true))).toThrow('does not exist');
  });
});
