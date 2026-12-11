// U6 Cart lines and refusals for the special (US5.3, US5.4; BR13.8, BR13.9): a dish missing from a loaded menu,
// the refusal texts, the Cart view's "No longer available" lines, and the menu the screens last loaded.
import { afterEach, describe, expect, it } from 'vitest';
import { buildCartView } from '../../client/src/screens/diner/parts/cartView.ts';
import type { MenuItem } from '../../client/src/screens/diner/parts/menuView.ts';
import { allergyWarning } from '../../client/src/allergies/allergyMatch.ts';
import { ENDED_HINT, endedSummary, missingFromMenu, specialLeftFor, specialRefusalNotice, specialRefusalText } from '../../client/src/specials/cartLineState.ts';
import { currentMenu, forgetMenu, knownDish, knownDishes, menuForAllergyCheck, rememberMenu } from '../../client/src/specials/menuMemory.ts';

const dish = (id: string, name: string, priceCents: number, soldOut = false): MenuItem => ({
  id,
  categoryId: 'mains',
  name,
  description: '',
  priceCents,
  image: '🍝',
  soldOut,
  position: 1,
  allergens: [],
  optionGroups: [{ optionGroupId: 'extras', name: 'Extras', kind: 'several', choices: [{ choiceId: 'extras:extra-parmesan', name: 'Extra parmesan', priceCents: 150 }] }],
});

const TRUFFLE = dish('truffle-tagliatelle', 'Truffle Tagliatelle', 1600);
const CALAMARI = dish('crispy-calamari', 'Crispy Calamari', 800);
const RISOTTO = dish('mushroom-risotto', 'Mushroom Risotto', 1400, true);

afterEach(() => forgetMenu());

describe('A Cart line whose dish left the Menu (BR13.9)', () => {
  it('is not "missing" while the menu loads, or after its read failed', () => {
    expect(missingFromMenu({ itemId: 'truffle-tagliatelle' }, { state: 'loading' })).toBe(false);
    expect(missingFromMenu({ itemId: 'truffle-tagliatelle' }, { state: 'failed' })).toBe(false);
  });

  it('is "missing" only when a loaded menu lacks the dish; an ordinary sold-out dish is not', () => {
    const items = new Map([[CALAMARI.id, CALAMARI], [RISOTTO.id, RISOTTO]]);
    expect(missingFromMenu({ itemId: 'truffle-tagliatelle' }, { state: 'ok', items })).toBe(true);
    expect(missingFromMenu({ itemId: 'crispy-calamari' }, { state: 'ok', items })).toBe(false);
    expect(missingFromMenu({ itemId: 'mushroom-risotto' }, { state: 'ok', items })).toBe(false);
  });

  it('reads "No longer available" with the remembered name, left out of the total; a sold-out line stays "Sold out"', () => {
    const items = new Map([[CALAMARI.id, CALAMARI], [RISOTTO.id, RISOTTO]]);
    const lines = [
      { cartLineId: 'truffle-tagliatelle~1', itemId: 'truffle-tagliatelle', quantity: 1, choiceIds: ['extras:extra-parmesan'] },
      { cartLineId: 'crispy-calamari', itemId: 'crispy-calamari', quantity: 1 },
      { cartLineId: 'mushroom-risotto', itemId: 'mushroom-risotto', quantity: 1 },
    ];
    const known = new Map([[TRUFFLE.id, TRUFFLE]]);
    const view = buildCartView(lines, items, { menuLoaded: true, known });
    expect(view.lines.map((line) => [line.name, line.gone, line.soldOut])).toEqual([
      ['Truffle Tagliatelle', true, true],
      ['Crispy Calamari', false, false],
      ['Mushroom Risotto', false, true],
    ]);
    expect(view.lines[0]).toMatchObject({ options: 'Extra parmesan', priceCents: 1750, lineTotalCents: 1750, canIncrease: false });
    expect(view).toMatchObject({ count: 1, totalCents: 800, canPlace: true });
    // while the menu loads nothing reads "No longer available"
    expect(buildCartView(lines, new Map(), { menuLoaded: false }).lines.every((line) => !line.gone)).toBe(true);
  });
});

describe('Refusals for the special (BR13.8)', () => {
  it('names the dish for SPECIAL_NOT_RUNNING from details.itemId, or keeps the server message for an unknown dish (AC5.3.5)', () => {
    const items = new Map([[TRUFFLE.id, TRUFFLE]]);
    expect(specialRefusalText({ code: 'SPECIAL_NOT_RUNNING', message: 'This special is no longer available.', details: { itemId: 'truffle-tagliatelle' } }, items)).toBe(
      'Truffle Tagliatelle is no longer available.',
    );
    expect(specialRefusalText({ code: 'SPECIAL_NOT_RUNNING', message: 'This special is no longer available.', details: { itemId: 'other' } }, items)).toBe(
      'This special is no longer available.',
    );
    expect(specialRefusalText({ code: 'SPECIAL_NOT_RUNNING' }, items)).toBe('This special is no longer available.');
  });

  it('passes NOT_ENOUGH_PORTIONS through as the server words it, and answers null for any other refusal (AC5.3.2)', () => {
    const items = new Map([[TRUFFLE.id, TRUFFLE]]);
    expect(specialRefusalText({ code: 'NOT_ENOUGH_PORTIONS', message: 'Only 2 Truffle Tagliatelle are left.', details: { itemId: 'truffle-tagliatelle', left: 2 } }, items)).toBe(
      'Only 2 Truffle Tagliatelle are left.',
    );
    expect(specialRefusalText({ code: 'VALIDATION_FAILED', message: 'Bad input.' }, items)).toBeNull();
  });

  it('lays the refusal out as the special-refused mockup: the refusal as heading, what to do next under it', () => {
    const items = new Map([[TRUFFLE.id, TRUFFLE]]);
    expect(specialRefusalNotice({ code: 'NOT_ENOUGH_PORTIONS', message: 'Only 2 Truffle Tagliatelle are left.', details: { itemId: TRUFFLE.id, left: 2 } }, items)).toEqual({
      title: 'Only 2 Truffle Tagliatelle are left',
      text: 'Nothing was placed. Lower the quantity to 2 or fewer and press Place order again.',
    });
    expect(specialRefusalNotice({ code: 'SPECIAL_NOT_RUNNING', message: 'This special is no longer available.', details: { itemId: TRUFFLE.id } }, items)).toEqual({
      title: 'Truffle Tagliatelle is no longer available',
      text: 'Nothing was placed. Remove it and press Place order again.',
    });
    expect(specialRefusalNotice({ code: 'ORDER_LIMIT', message: 'Too many.' }, items)).toBeNull();
  });
});

describe('The menu the screens last loaded', () => {
  it('keeps the last loaded menu, ignores a menu still loading, and remembers every dish seen', () => {
    expect(currentMenu()).toBeNull();
    rememberMenu(new Map([[TRUFFLE.id, TRUFFLE], [CALAMARI.id, CALAMARI]]));
    rememberMenu(null);
    expect(currentMenu()?.has('truffle-tagliatelle')).toBe(true);
    rememberMenu(new Map([[CALAMARI.id, CALAMARI]]));
    expect(currentMenu()?.has('truffle-tagliatelle')).toBe(false);
    expect(knownDish('truffle-tagliatelle')?.name).toBe('Truffle Tagliatelle');
    expect(knownDish('nothing')).toBeUndefined();
    expect([...knownDishes().keys()].sort()).toEqual(['crispy-calamari', 'truffle-tagliatelle']);
  });

  it('gives the Place-order allergy check the Cart\'s own menu, so the warning shows when the Menu never loaded on this page (BR12.4)', () => {
    const COFFEE: MenuItem = { ...dish('iced-coffee', 'Iced Coffee', 450), categoryId: 'drinks', allergens: ['milk'] };
    const lines = [{ itemId: 'iced-coffee', quantity: 1 }];
    // nothing loaded yet: the check lets the order through rather than block it
    expect(menuForAllergyCheck()).toBeNull();
    expect(allergyWarning(lines, { tableId: 5, action: 'place' }, menuForAllergyCheck(), ['milk'])).toBeNull();
    // the Cart reached directly records the menu it loaded (before "Place order" is enabled): the warning shows
    rememberMenu(new Map([[COFFEE.id, COFFEE]]));
    expect(allergyWarning(lines, { tableId: 5, action: 'place' }, menuForAllergyCheck(), ['milk'])?.items).toEqual(['Iced Coffee contains milk']);
  });
});

describe('The Cart line\'s special chip and the ended-special summary (BR13.3, BR13.9)', () => {
  it('shows "★ N left" from the live count of the same run, else the menu\'s count, and nothing for an ordinary dish', () => {
    const run = { runId: 'r1', endsAt: '2026-12-10T12:30:00.000Z', left: 5 };
    expect(specialLeftFor(run, null)).toBe(5);
    expect(specialLeftFor(run, { runId: 'r1', left: 2 })).toBe(2);
    expect(specialLeftFor(run, { runId: 'older', left: 1 })).toBe(5);
    expect(specialLeftFor(null, { runId: 'r1', left: 2 })).toBeNull();
    const view = buildCartView(
      [{ itemId: TRUFFLE.id, quantity: 3 }, { itemId: CALAMARI.id, quantity: 1 }],
      new Map([[TRUFFLE.id, { ...TRUFFLE, allergens: ['milk'], special: run }], [CALAMARI.id, CALAMARI]]),
      { liveLeft: { runId: 'r1', left: 2 } },
    );
    expect(view.lines.map((line) => [line.specialLeft, line.allergens])).toEqual([[2, ['milk']], [null, []]]);
  });

  it('names each ended special "(ended)" with the amount left out, then the total; nothing when no line is gone', () => {
    const known = new Map([[TRUFFLE.id, TRUFFLE]]);
    const view = buildCartView(
      [{ itemId: TRUFFLE.id, quantity: 1, choiceIds: ['extras:extra-parmesan'] }, { itemId: CALAMARI.id, quantity: 1 }],
      new Map([[CALAMARI.id, CALAMARI]]),
      { menuLoaded: true, known },
    );
    expect(endedSummary(view.lines, view.totalCents)).toEqual({ rows: [{ id: TRUFFLE.id, label: 'Truffle Tagliatelle (ended)', cents: 1750 }], totalCents: 800 });
    expect(ENDED_HINT).toBe('The ended special stays out of your order.');
    expect(endedSummary(buildCartView([{ itemId: CALAMARI.id, quantity: 1 }], new Map([[CALAMARI.id, CALAMARI]])).lines, 800)).toBeNull();
  });
});
