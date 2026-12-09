// Pricing with options (U5): defaults, checks and the server-side price (C14 priceWithChoices; BR3.1, BR3.2, BR3.8, BR8.2).
import { describe, expect, it } from 'vitest';
import type { ItemFacts } from '../../server/context.ts';
import { AppError } from '../../server/errors.ts';
import { priceFor } from '../../server/components/menu/pricing.ts';
import { appErrorOf, useFreshApp } from './fixtures.ts';

describe('Pricing with options (U5)', () => {
  const app = useFreshApp('u5-pricing');
  const facts = (itemId: string): ItemFacts => app().ctx.withReadTransaction((tx) => app().ctx.services.menu.getItemFacts(tx, [itemId])[0]);
  const price = (itemId: string, choiceIds: string[] | undefined, options?: { fillMissing?: boolean }) =>
    app().ctx.withReadTransaction((tx) => app().ctx.services.menu.priceWithChoices(tx, itemId, choiceIds, options));

  it('takes the first choice of each one-choice group, and no extras, when no choices are sent (BR3.1)', () => {
    expect(price('chicken-burger', undefined)).toEqual({
      unitPriceCents: 1350,
      options: [{ choiceId: 'spice:mild', groupName: 'Spice level', choiceName: 'Mild', priceCents: 0 }],
    });
    expect(price('garden-soup', undefined)).toEqual({ unitPriceCents: 550, options: [] });
    expect(price('sparkling-water', undefined).options.map((option) => option.choiceName)).toEqual(['Small']);
  });

  it('adds every chosen option to the dish price, in whole cents (BR3.2)', () => {
    const priced = price('chicken-burger', ['extras:add-bacon', 'spice:hot', 'extras:extra-cheese']);
    expect(priced.unitPriceCents).toBe(1350 + 150 + 200);
    expect(price('fresh-lemonade', ['size:large']).unitPriceCents).toBe(500);
    expect(price('tomato-bruschetta', []).unitPriceCents).toBe(650);
    // AC3.1.3: Margherita Pizza (12.00) with Medium (+0.00) and Extra cheese (+1.50), two of them: 27.00.
    expect(2 * price('margherita-pizza', ['spice:medium', 'extras:extra-cheese']).unitPriceCents).toBe(2700);
  });

  it('lists the options in menu order, whatever order they were sent in (BR3.8)', () => {
    const priced = price('chicken-burger', ['extras:add-bacon', 'extras:no-onions', 'spice:medium']);
    expect(priced.options.map((option) => option.choiceId)).toEqual(['spice:medium', 'extras:no-onions', 'extras:add-bacon']);
  });

  it('refuses a choice that is not the dish\'s, or the same choice twice (OPTIONS_INVALID)', () => {
    const foreign = appErrorOf(() => price('chicken-burger', ['spice:mild', 'size:large']));
    expect(foreign).toMatchObject({ code: 'OPTIONS_INVALID', httpStatus: 400, details: { itemId: 'chicken-burger', choiceId: 'size:large' } });
    const twice = appErrorOf(() => price('chicken-burger', ['spice:mild', 'extras:add-bacon', 'extras:add-bacon']));
    expect(twice.code).toBe('OPTIONS_INVALID');
    expect(appErrorOf(() => price('chicken-burger', [42 as unknown as string])).code).toBe('OPTIONS_INVALID');
  });

  it('needs exactly one choice in each one-choice group once choices are sent', () => {
    const none = appErrorOf(() => price('chicken-burger', ['extras:add-bacon']));
    expect(none).toMatchObject({ code: 'OPTIONS_INVALID', details: { optionGroupId: 'spice', group: 'Spice level' } });
    expect(none.message).toBe('Choose exactly one spice level for Chicken Burger.');
    expect(appErrorOf(() => price('fresh-lemonade', ['size:regular', 'size:large'])).details).toMatchObject({ optionGroupId: 'size' });
  });

  it('fills an empty one-choice group with its first choice for a swap (fillMissing, BR8.2)', () => {
    expect(price('chicken-burger', ['extras:no-onions'], { fillMissing: true }).options.map((option) => option.choiceId)).toEqual([
      'spice:mild',
      'extras:no-onions',
    ]);
    // fillMissing never hides a real mistake.
    expect(appErrorOf(() => price('fresh-lemonade', ['size:regular', 'size:large'], { fillMissing: true })).code).toBe('OPTIONS_INVALID');
  });

  it('refuses an unknown dish, and choices that are not a list', () => {
    expect(appErrorOf(() => price('nope', undefined))).toMatchObject({ code: 'ITEM_NOT_FOUND', httpStatus: 404 });
    const notList = (() => {
      try {
        priceFor(facts('chicken-burger'), 'spice:hot');
      } catch (error) {
        return error;
      }
      return null;
    })();
    expect(notList).toBeInstanceOf(AppError);
    expect((notList as AppError).details).toMatchObject({ field: 'choiceIds' });
  });
});
