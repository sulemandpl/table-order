// U5 options sheet rules (US3.1, US3.2; BR3.1, BR3.2, BR3.4, BR3.7, BR3.8) and the Menu card's options hint.
import { describe, expect, it } from 'vitest';
import {
  addButtonText,
  choiceNames,
  choicePriceText,
  hasOptions,
  initialSelection,
  inMenuOrder,
  optionsHint,
  ruleText,
  sameChoices,
  toggleChoice,
  unitPriceCents,
} from '../../client/src/menu/optionsView.ts';
import { addPillState } from '../../client/src/screens/diner/parts/menuView.ts';
import { BURGER_EXTRAS, SIZE, SPICE, burger, lemonade, soup } from './client-fixtures.ts';

describe('Options sheet rules', () => {
  it('BR3.1, BR3.7: one-choice groups start on their first choice; several-choice groups start empty', () => {
    expect(initialSelection([SPICE, BURGER_EXTRAS])).toEqual(['spice-mild']);
    expect(initialSelection([SIZE])).toEqual(['size-regular']);
    expect(initialSelection()).toEqual([]);
    expect(initialSelection([{ ...SPICE, choices: [] }])).toEqual([]);
  });

  it('BR3.7: a one-choice group swaps its choice; a several-choice group toggles; an unknown id changes nothing', () => {
    const groups = [SPICE, BURGER_EXTRAS];
    let selected = initialSelection(groups);
    selected = toggleChoice(groups, selected, 'spice-hot');
    expect(selected).toEqual(['spice-hot']);
    selected = toggleChoice(groups, selected, 'no-onions');
    selected = toggleChoice(groups, selected, 'extra-cheese');
    expect(selected).toEqual(['spice-hot', 'no-onions', 'extra-cheese']);
    selected = toggleChoice(groups, selected, 'no-onions');
    expect(selected).toEqual(['spice-hot', 'extra-cheese']);
    expect(toggleChoice(groups, selected, 'nope')).toBe(selected);
  });

  it('BR3.2: the price is the dish plus its chosen options; no choices means the defaults (AC3.1.3: 2700 for two)', () => {
    expect(unitPriceCents(burger, ['spice-hot', 'no-onions'])).toBe(1350);
    expect(unitPriceCents(burger, ['extra-cheese', 'add-bacon', 'spice-hot']) * 2).toBe(3400);
    expect(unitPriceCents(burger, ['spice-mild']) + unitPriceCents(burger, ['spice-hot', 'no-onions'])).toBe(2700);
    expect(unitPriceCents(lemonade, undefined)).toBe(400);
    expect(unitPriceCents(lemonade, ['size-large'])).toBe(500);
    expect(unitPriceCents(soup, undefined)).toBe(650);
  });

  it('BR3.8: options show in menu order, joined by " · "', () => {
    expect(inMenuOrder([SPICE, BURGER_EXTRAS], ['add-bacon', 'spice-hot', 'nope'])).toEqual(['spice-hot', 'add-bacon']);
    expect(choiceNames([SPICE, BURGER_EXTRAS], ['no-onions', 'spice-hot'])).toBe('Hot · No onions');
    expect(choiceNames([SPICE], undefined)).toBe('Mild');
    expect(choiceNames([], undefined)).toBe('');
    expect(sameChoices(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameChoices(['a'], ['a', 'b'])).toBe(false);
    expect(sameChoices(undefined, undefined)).toBe(true);
    expect(sameChoices(['a'], undefined)).toBe(false);
    expect(sameChoices(['a', 'c'], ['a', 'b'])).toBe(false);
  });

  it('the sheet words: "Choose 1", "Choose any", "+$1.50", "Add 2 to cart"', () => {
    expect(ruleText(SPICE)).toBe('Choose 1');
    expect(ruleText(BURGER_EXTRAS)).toBe('Choose any');
    expect(choicePriceText(150)).toBe('+$1.50');
    expect(choicePriceText(0)).toBe('+$0.00');
    expect(addButtonText(2)).toBe('Add 2 to cart');
  });

  it('BR3.4: the Menu card hint and "+ Add" for a dish with options; a dish without keeps v1 behaviour', () => {
    expect(hasOptions(burger)).toBe(true);
    expect(hasOptions(soup)).toBe(false);
    expect(hasOptions({})).toBe(false);
    expect(optionsHint([SPICE, BURGER_EXTRAS])).toBe('Choose spice · options available');
    expect(optionsHint([SIZE])).toBe('Choose a size');
    expect(optionsHint([BURGER_EXTRAS])).toBe('Options available');
    expect(optionsHint([SPICE])).toBe('Choose spice');
    expect(optionsHint([{ ...SIZE, optionGroupId: 'sauce', name: 'Sauce' }])).toBe('Choose sauce');
    expect(optionsHint([])).toBeNull();
    expect(addPillState(burger, 0)).toMatchObject({ disabled: false, text: '+ Add', ariaLabel: 'Add Chicken Burger, choose options', note: null });
    expect(addPillState(burger, 25)).toMatchObject({ disabled: false, note: '✓ 25 in cart' });
    expect(addPillState(soup, 0).ariaLabel).toBe('Add Garden Soup');
    expect(addPillState({ ...burger, soldOut: true }, 0)).toMatchObject({ disabled: true, soldOut: true });
  });
});
