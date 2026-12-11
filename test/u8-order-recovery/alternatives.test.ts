// U8 alternatives (BR22.1; AC6.2.1, AC6.2.2, AC6.3.4): pure rules over dish facts, priced with Menu's own pricing.
import { describe, expect, it, vi } from 'vitest';
import type { ItemFacts, OptionGroupView } from '../../server/context.ts';
import { priceFor } from '../../server/components/menu/pricing.ts';
import { MAX_ALTERNATIVES, carriedChoiceIds, pickAlternatives } from '../../server/components/recovery/alternatives.ts';

const SPICE: OptionGroupView = {
  optionGroupId: 'spice',
  name: 'Spice level',
  kind: 'one',
  choices: [
    { choiceId: 'spice:mild', name: 'Mild', priceCents: 0 },
    { choiceId: 'spice:medium', name: 'Medium', priceCents: 0 },
    { choiceId: 'spice:hot', name: 'Hot', priceCents: 0 },
  ],
};
const extras = (...choices: Array<[string, string, number]>): OptionGroupView => ({
  optionGroupId: 'extras',
  name: 'Extras',
  kind: 'several',
  choices: choices.map(([choiceId, name, priceCents]) => ({ choiceId, name, priceCents })),
});

const dish = (itemId: string, priceCents: number, prepMinutes: number, extra: Partial<ItemFacts> = {}): ItemFacts => ({
  itemId,
  categoryId: 'mains',
  name: itemId.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
  allergens: [],
  prepMinutes,
  optionGroups: [],
  priceCents,
  soldOut: false,
  isSpecial: false,
  ...extra,
});

const risotto = dish('mushroom-risotto', 1400, 18, { optionGroups: [SPICE], allergens: ['celery', 'milk'] });
const pizza = dish('margherita-pizza', 1200, 14, { optionGroups: [SPICE, extras(['extras:extra-cheese', 'Extra cheese', 150])], allergens: ['gluten', 'milk'] });
const burger = dish('chicken-burger', 1350, 15, { optionGroups: [SPICE, extras(['extras:add-bacon', 'Add bacon', 200])], allergens: ['gluten'] });

function run(candidates: ItemFacts[], line: { unitPriceCents: number; choiceIds?: string[] } = { unitPriceCents: 1400, choiceIds: ['spice:medium'] }, marked = risotto) {
  const byId = new Map(candidates.map((candidate) => [candidate.itemId, candidate]));
  return pickAlternatives({
    marked,
    line: { unitPriceCents: line.unitPriceCents, options: (line.choiceIds ?? []).map((choiceId) => ({ choiceId })) },
    candidates,
    price: (itemId, choiceIds) => priceFor(byId.get(itemId)!, choiceIds, { fillMissing: true }),
    imageOf: (itemId) => (itemId === 'chicken-burger' ? '🍔' : '🍕'),
  });
}

describe('Recovery alternatives (U8, BR22.1)', () => {
  it('keeps the same category only, never the marked dish itself', () => {
    const drink = dish('iced-coffee', 450, 3, { categoryId: 'drinks' });
    expect(run([risotto, pizza, drink]).map((a) => a.itemId)).toEqual(['margherita-pizza']);
  });

  it('leaves out a dish slower than the marked one; one exactly as quick stays', () => {
    const slow = dish('slow-stew', 900, 25);
    const same = dish('same-speed', 900, 18);
    expect(run([slow, same, pizza]).map((a) => a.itemId)).toEqual(['margherita-pizza', 'same-speed']);
  });

  it('prices a candidate with the options it would carry, and leaves it out when that makes it dearer (AC6.2.2)', () => {
    // A line of a slow pizza (20 min) Hot + Extra cheese at $13.50; Chicken Burger Hot carries only the spice: $13.50, kept.
    const slowPizza = { ...pizza, itemId: 'slow-pizza', prepMinutes: 20 };
    const line = { unitPriceCents: 1350, choiceIds: ['spice:hot', 'extras:extra-cheese'] };
    const kept = run([slowPizza, burger], line, slowPizza);
    expect(kept.map((a) => [a.itemId, a.unitPriceCents, a.carriedChoiceIds, a.options])).toEqual([['chicken-burger', 1350, ['spice:hot'], ['Hot']]]);
    // The same line at $13.49 makes the burger dearer, so it is left out.
    expect(run([slowPizza, burger], { ...line, unitPriceCents: 1349 }, slowPizza)).toEqual([]);
    expect(carriedChoiceIds(burger, [{ choiceId: 'spice:hot' }, { choiceId: 'extras:extra-cheese' }])).toEqual(['spice:hot']);
  });

  it('gives the candidate its own defaults for a group the line did not have (AC6.3.4)', () => {
    const plainLine = { unitPriceCents: 1400 }; // a v1 line: no options at all
    const [first] = run([pizza], plainLine);
    expect(first).toMatchObject({ itemId: 'margherita-pizza', carriedChoiceIds: [], options: ['Mild'], unitPriceCents: 1200, image: '🍕', allergens: ['gluten', 'milk'] });
  });

  it('leaves out sold-out and special dishes', () => {
    const special = dish('truffle-tagliatelle', 1000, 15, { isSpecial: true });
    const soldOut = { ...burger, soldOut: true };
    expect(run([special, soldOut, pizza]).map((a) => a.itemId)).toEqual(['margherita-pizza']);
  });

  it('orders them quickest, then cheapest, then by name (AC6.2.1)', () => {
    const a = dish('b-dish', 1000, 10);
    const b = dish('a-dish', 1000, 10);
    const c = dish('c-dish', 900, 10);
    const d = dish('d-dish', 500, 12);
    expect(run([d, a, b, c]).map((x) => x.itemId)).toEqual(['c-dish', 'a-dish', 'b-dish', 'd-dish']);
  });

  it(`keeps at most ${MAX_ALTERNATIVES}`, () => {
    const many = Array.from({ length: 14 }, (_, i) => dish(`dish-${String(i).padStart(2, '0')}`, 500 + i, 5));
    const kept = run(many);
    expect(kept).toHaveLength(10);
    expect(kept.at(-1)?.itemId).toBe('dish-09');
  });

  it('answers none when nothing fits, and skips a candidate that cannot be priced', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(run([dish('dear', 1500, 10), dish('slow', 500, 30)])).toEqual([]);
    const broken = pickAlternatives({
      marked: risotto,
      line: { unitPriceCents: 1400, options: [] },
      candidates: [pizza],
      price: () => {
        throw new Error('no price');
      },
    });
    expect(broken).toEqual([]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('margherita-pizza'));
    warn.mockRestore();
  });
});
