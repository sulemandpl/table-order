// The Menu screen's rules (BR1.1 to BR1.6, BR4.1; US1.1 to US1.3).
import { describe, expect, it } from 'vitest';
import {
  activeCategoryIndex,
  addPillState,
  addedAnnouncement,
  applyAvailability,
  groupMenu,
  indexItems,
  quantities,
  summaryBar,
} from '../../client/src/screens/diner/parts/menuView.ts';
import { itemsLabel, joinNames, money, timeAgo } from '../../client/src/screens/diner/parts/format.ts';
import { item, sampleMenu } from './fixtures.ts';

describe('Menu view', () => {
  it('groups the categories and their items in menu order (BR1.1)', () => {
    const grouped = groupMenu(sampleMenu());
    expect(grouped.map((c) => c.name)).toEqual(['Starters', 'Mains', 'Desserts', 'Drinks']);
    expect(grouped[3].items.map((i) => i.id)).toEqual(['fresh-lemonade', 'iced-coffee']);
    expect(grouped[1].items.map((i) => i.id)).toEqual(['margherita-pizza', 'mushroom-risotto']);
  });

  it('turns "+ Add" into a disabled "Sold out" for a sold-out item (BR1.4)', () => {
    const pill = addPillState({ name: 'Mushroom Risotto', soldOut: true }, 0);
    expect(pill).toMatchObject({ disabled: true, soldOut: true, text: 'Sold out', ariaLabel: 'Mushroom Risotto is sold out', note: null });
    expect(addPillState({ name: 'Garden Soup', soldOut: false }, 0)).toMatchObject({ disabled: false, text: '+ Add', note: null });
  });

  it('disables "+ Add" at 20 of an item with "20 in cart, the most per item" (BR1.5)', () => {
    expect(addPillState({ name: 'Fresh Lemonade', soldOut: false }, 19)).toMatchObject({ disabled: false, note: '✓ 19 in cart' });
    expect(addPillState({ name: 'Fresh Lemonade', soldOut: false }, 20)).toMatchObject({
      disabled: true,
      soldOut: false,
      text: '+ Add',
      note: '20 in cart, the most per item',
    });
  });

  it('turns "+ Add" off while an order from this cart is being sent, keeping its count and "Sold out" (BR2.8)', () => {
    expect(addPillState({ name: 'Garden Soup', soldOut: false }, 2, true)).toEqual({
      disabled: true,
      soldOut: false,
      text: '+ Add',
      ariaLabel: 'Add Garden Soup: not until your order being sent goes through',
      note: '✓ 2 in cart',
    });
    expect(addPillState({ name: 'Garden Soup', soldOut: false }, 0, true)).toMatchObject({ disabled: true, note: null });
    expect(addPillState({ name: 'Mushroom Risotto', soldOut: true }, 0, true)).toMatchObject({ soldOut: true, text: 'Sold out' });
    expect(addPillState({ name: 'Garden Soup', soldOut: false }, 2, false)).toMatchObject({ disabled: false });
  });

  it('shows "✓ N in cart", the announcement and the "View cart" bar, leaving sold-out lines out of the amount (BR1.5, BR1.6)', () => {
    expect(addPillState({ name: 'Margherita Pizza', soldOut: false }, 2)).toMatchObject({
      note: '✓ 2 in cart',
      ariaLabel: 'Add Margherita Pizza, 2 in cart',
    });
    expect(addedAnnouncement('Crispy Calamari', 5)).toBe('Crispy Calamari added. 5 items in cart.');
    expect(addedAnnouncement('Crispy Calamari', 1)).toBe('Crispy Calamari added. 1 item in cart.');

    const items = indexItems(sampleMenu());
    const lines = [
      { itemId: 'tomato-bruschetta', quantity: 1 },
      { itemId: 'fresh-lemonade', quantity: 2 },
      { itemId: 'mushroom-risotto', quantity: 1 },
    ];
    expect(quantities(lines).get('fresh-lemonade')).toBe(2);
    expect(summaryBar(lines, items)).toEqual({ visible: true, count: 4, totalCents: 1450, meta: '4 items · $14.50' });
    expect(summaryBar([], items)).toMatchObject({ visible: false, count: 0 });
  });

  it('applies a live availability change to one item only, and ignores an unknown item (BR1.4)', () => {
    const menu = sampleMenu();
    const soldOut = applyAvailability(menu, 'iced-coffee', true);
    expect(indexItems(soldOut).get('iced-coffee')?.soldOut).toBe(true);
    expect(indexItems(soldOut).get('fresh-lemonade')?.soldOut).toBe(false);
    expect(indexItems(menu).get('iced-coffee')?.soldOut).toBe(false); // the old menu is not changed
    const back = applyAvailability(soldOut, 'iced-coffee', false);
    expect(indexItems(back).get('iced-coffee')?.soldOut).toBe(false);
    expect(applyAvailability(menu, 'no-such-item', true)).toBe(menu);
    expect(applyAvailability(menu, 'mushroom-risotto', true)).toBe(menu); // already sold out: no change
  });

  it('keeps a name holding markup as the characters written (BR4.1)', () => {
    const name = '<img src=x onerror=alert(1)> Soup & "Bread"';
    const menu = { categories: [{ id: 'starters', name: 'Starters', position: 1, items: [item('soup', 'starters', 1, 500, { name })] }] };
    expect(groupMenu(menu)[0].items[0].name).toBe(name);
    expect(addPillState({ name, soldOut: false }, 0).ariaLabel).toBe(`Add ${name}`);
    expect(addedAnnouncement(name, 1)).toBe(`${name} added. 1 item in cart.`);
  });

  it('fills the pill of the category under the bar, the first before any, and the last at the end (BR1.2)', () => {
    expect(activeCategoryIndex([150, 600, 1200, 1800], 130, false)).toBe(0);
    expect(activeCategoryIndex([-400, 120, 700, 1300], 130, false)).toBe(1);
    expect(activeCategoryIndex([-900, -300, 131, 700], 130, false)).toBe(2);
    expect(activeCategoryIndex([-900, -300, 200, 500], 130, true)).toBe(3);
    expect(activeCategoryIndex([], 130, false)).toBe(-1);
  });

  it('words money, counts and times as the mockups do', () => {
    expect(money(650)).toBe('$6.50');
    expect(money(9850)).toBe('$98.50');
    expect(itemsLabel(1)).toBe('1 item');
    expect(itemsLabel(22)).toBe('22 items');
    const now = Date.parse('2026-12-05T10:06:30.000Z');
    expect(timeAgo('2026-12-05T10:06:00.000Z', now)).toBe('just now');
    expect(timeAgo('2026-12-05T10:00:00.000Z', now)).toBe('6 min ago');
    expect(timeAgo('2026-12-05T10:08:00.000Z', now)).toBe('just now');
    expect(timeAgo('not a time', now)).toBe('');
    expect(joinNames(['A'])).toBe('A');
    expect(joinNames(['A', 'B', 'C'])).toBe('A, B and C');
    expect(joinNames([])).toBe('');
  });
});
