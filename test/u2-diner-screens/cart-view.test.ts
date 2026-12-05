// The Cart screen's rules (BR2.1 to BR2.5; US1.3, US1.4).
import { describe, expect, it } from 'vitest';
import {
  ALL_SOLD_OUT_HINT,
  EMPTY_HINT,
  buildCartView,
  focusAfterRemoval,
  steppedQuantity,
} from '../../client/src/screens/diner/parts/cartView.ts';
import { applyAvailability, indexItems } from '../../client/src/screens/diner/parts/menuView.ts';
import { sampleMenu } from './fixtures.ts';

const items = () => indexItems(sampleMenu());

describe('Cart view', () => {
  it('counts the items and adds up the total, line by line (BR2.2)', () => {
    const view = buildCartView(
      [
        { itemId: 'tomato-bruschetta', quantity: 1 },
        { itemId: 'margherita-pizza', quantity: 1 },
        { itemId: 'fresh-lemonade', quantity: 2 },
      ],
      items(),
    );
    expect(view.count).toBe(4);
    expect(view.totalCents).toBe(2650);
    expect(view.lines.map((l) => [l.name, l.lineTotalCents])).toEqual([
      ['Tomato Bruschetta', 650],
      ['Margherita Pizza', 1200],
      ['Fresh Lemonade', 800],
    ]);
    expect(view).toMatchObject({ canPlace: true, hint: null });
  });

  it('leaves a sold-out line out of the count and the total, and offers only Remove (BR2.5)', () => {
    const view = buildCartView(
      [
        { itemId: 'fresh-lemonade', quantity: 2 },
        { itemId: 'mushroom-risotto', quantity: 1 },
      ],
      items(),
    );
    expect(view.count).toBe(2);
    expect(view.totalCents).toBe(800);
    expect(view.lines[1]).toMatchObject({ soldOut: true, canIncrease: false, limitNote: null, lineTotalCents: 1400 });
    expect(view.canPlace).toBe(true);
  });

  it('disables Place order with its hint when every line is sold out (BR2.3)', () => {
    const view = buildCartView([{ itemId: 'mushroom-risotto', quantity: 3 }], items());
    expect(view).toMatchObject({ count: 0, totalCents: 0, canPlace: false, hint: ALL_SOLD_OUT_HINT });
    expect(ALL_SOLD_OUT_HINT).toBe('Remove the sold-out items to place your order.');
  });

  it('disables Place order for an empty cart with "Add an item to place an order." (BR2.3)', () => {
    const view = buildCartView([], items());
    expect(view).toMatchObject({ lines: [], count: 0, totalCents: 0, canPlace: false, hint: EMPTY_HINT });
    expect(EMPTY_HINT).toBe('Add an item to place an order.');
  });

  it('marks a restored line whose item sold out meanwhile, or left the menu (BR2.4, BR2.5)', () => {
    const restored = [
      { itemId: 'iced-coffee', quantity: 1 },
      { itemId: 'gone-item', quantity: 2 },
    ];
    const now = indexItems(applyAvailability(sampleMenu(), 'iced-coffee', true));
    const view = buildCartView(restored, now);
    expect(view.lines.map((l) => l.soldOut)).toEqual([true, true]);
    expect(view.lines[1].name).toBe('An item no longer on the menu');
    expect(view).toMatchObject({ canPlace: false, hint: ALL_SOLD_OUT_HINT });
  });

  it('keeps the stepper between 1 and 20, with "20 is the most per item" at 20 (BR2.1)', () => {
    expect(steppedQuantity(1, -1)).toBe(0); // minus at 1 removes the line
    expect(steppedQuantity(19, 1)).toBe(20);
    expect(steppedQuantity(20, 1)).toBe(20);
    const view = buildCartView(
      [
        { itemId: 'fresh-lemonade', quantity: 20 },
        { itemId: 'iced-coffee', quantity: 19 },
      ],
      items(),
    );
    expect(view.lines[0]).toMatchObject({ canIncrease: false, limitNote: '20 is the most per item' });
    expect(view.lines[1]).toMatchObject({ canIncrease: true, limitNote: null });
  });

  it('moves focus to the next line after a removal, or to "Browse the menu" when the cart empties (BR2.1)', () => {
    expect(focusAfterRemoval(['a', 'b', 'c'], 'a')).toBe('b');
    expect(focusAfterRemoval(['a', 'b', 'c'], 'b')).toBe('c');
    expect(focusAfterRemoval(['a', 'b', 'c'], 'c')).toBe('b');
    expect(focusAfterRemoval(['a'], 'a')).toBeNull();
    expect(focusAfterRemoval(['a', 'b'], 'zzz')).toBe('a');
  });
});
