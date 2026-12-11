// U6 allergy marks and the unsafe-dish warning (US4.2, US4.3; BR12.1 to BR12.5): which allergens match, the mark's
// words, the unsafe dishes at "Place order" and the notice's wording.
import { describe, expect, it } from 'vitest';
import {
  WARNING_CANCEL,
  WARNING_CONFIRM,
  WARNING_TITLE,
  allergyMatches,
  allergyWarning,
  markText,
  unsafeDishes,
  warningNotice,
  type AllergyDish,
} from '../../client/src/allergies/allergyMatch.ts';

const dish = (id: string, name: string, allergens: string[], soldOut = false): AllergyDish => ({ id, name, allergens, soldOut });

const MENU = new Map<string, AllergyDish>([
  ['iced-coffee', dish('iced-coffee', 'Iced Coffee', ['milk'])],
  ['chocolate-lava-cake', dish('chocolate-lava-cake', 'Chocolate Lava Cake', ['gluten', 'eggs', 'milk', 'soya'])],
  ['crispy-calamari', dish('crispy-calamari', 'Crispy Calamari', ['molluscs', 'gluten', 'eggs'])],
  ['fresh-lemonade', dish('fresh-lemonade', 'Fresh Lemonade', [])],
  ['vanilla-ice-cream', dish('vanilla-ice-cream', 'Vanilla Ice Cream', ['milk', 'eggs'], true)],
]);

describe('Allergy marks (BR12.1, BR12.2)', () => {
  it('marks nothing when the phone has no allergies set (AC4.2.3)', () => {
    expect(allergyMatches(['milk', 'eggs'], [])).toEqual([]);
    expect(markText([])).toBeNull();
  });

  it('names one matching allergen in lower case: "Contains milk" (AC4.2.1)', () => {
    const matches = allergyMatches(['gluten', 'milk'], ['milk', 'peanuts']);
    expect(matches).toEqual(['milk']);
    expect(markText(matches)).toBe('Contains milk');
    expect(allergyMatches(['gluten'], ['milk'])).toEqual([]);
  });

  it('names several matches alphabetically, in lower case, once each (AC4.2.2)', () => {
    const matches = allergyMatches(['milk', 'tree-nuts', 'eggs', 'milk'], ['tree-nuts', 'milk', 'eggs']);
    expect(matches).toEqual(['eggs', 'milk', 'tree nuts']);
    expect(markText(matches)).toBe('Contains eggs, milk, tree nuts');
  });

  it('ignores codes the phone does not know, and a dish without allergens', () => {
    expect(allergyMatches(undefined, ['milk'])).toEqual([]);
    expect(allergyMatches(['MILK', 'unknown'], ['milk', 'unknown'])).toEqual([]);
  });
});

describe('The warning at Place order (BR12.4)', () => {
  it('names each unsafe dish once, in cart order, even when it is on several lines (AC4.3.1)', () => {
    const lines = [
      { itemId: 'crispy-calamari', quantity: 1 },
      { itemId: 'iced-coffee', quantity: 1, choiceIds: ['size:regular'] },
      { itemId: 'iced-coffee', quantity: 2, choiceIds: ['size:large'] },
      { itemId: 'fresh-lemonade', quantity: 1 },
    ];
    const unsafe = unsafeDishes(lines, MENU, ['milk', 'eggs']);
    expect(unsafe.map((d) => d.text)).toEqual(['Crispy Calamari contains eggs', 'Iced Coffee contains milk']);
    expect(unsafe[1]).toMatchObject({ itemId: 'iced-coffee', name: 'Iced Coffee', matches: ['milk'] });
  });

  it('leaves out sold-out dishes and dishes no longer on the Menu, which are not sent', () => {
    const lines = [
      { itemId: 'vanilla-ice-cream', quantity: 1 },
      { itemId: 'truffle-tagliatelle', quantity: 1 },
    ];
    expect(unsafeDishes(lines, MENU, ['milk', 'eggs'])).toEqual([]);
    expect(allergyWarning(lines, { tableId: 5, action: 'place' }, MENU, ['milk'])).toBeNull();
  });

  it("answers null when adding a dish, with no allergies, with a safe cart or without a loaded menu (AC4.3.4) [Q4]", () => {
    const unsafeLine = [{ itemId: 'iced-coffee', quantity: 1 }];
    expect(allergyWarning(unsafeLine, { tableId: 5, action: 'add' }, MENU, ['milk'])).toBeNull();
    expect(allergyWarning(unsafeLine, { tableId: 5, action: 'place' }, MENU, [])).toBeNull();
    expect(allergyWarning([{ itemId: 'fresh-lemonade', quantity: 1 }], { tableId: 5, action: 'place' }, MENU, ['milk'])).toBeNull();
    expect(allergyWarning(unsafeLine, { tableId: 5, action: 'place' }, null, ['milk'])).toBeNull();
  });

  it('words the notice as the mockup: title, items, "Go back" and "Order anyway"', () => {
    const notice = allergyWarning([{ itemId: 'iced-coffee', quantity: 1 }], { tableId: 5, action: 'place' }, MENU, ['milk']);
    expect(notice).toEqual({
      title: "This order has something you're allergic to",
      text: 'Before we send it to the kitchen:',
      items: ['Iced Coffee contains milk'],
      cancelLabel: 'Go back',
      confirmLabel: 'Order anyway',
    });
    expect([WARNING_TITLE, WARNING_CANCEL, WARNING_CONFIRM]).toEqual([notice!.title, 'Go back', 'Order anyway']);
    expect(warningNotice([])).toBeNull();
  });
});
