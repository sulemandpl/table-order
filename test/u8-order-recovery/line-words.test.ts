// U8 LineWords (BR24.3, BR25.4, BR25.5): the same words on the ticket, My orders and the bill, and the countdown.
import { describe, expect, it } from 'vitest';
import {
  askedText,
  billWasText,
  chooseByText,
  clockSpoken,
  clockText,
  inPlaceText,
  lineLabel,
  wasText,
} from '../../client/src/recovery/lineWords.ts';

const risotto = { lineId: 'L1', itemId: 'mushroom-risotto', itemName: 'Mushroom Risotto', quantity: 1, lineTotalCents: 1400, unitPriceCents: 1400, state: 'removed' as const, removedReason: 'swapped' as const, replacedBy: 'L2' };
const burger = { lineId: 'L2', itemId: 'chicken-burger', itemName: 'Chicken Burger', quantity: 1, lineTotalCents: 1350, unitPriceCents: 1350, state: 'changed' as const, removedReason: null, replacedBy: null };

describe('LineWords (U8)', () => {
  it('labels a changed line "⇄ Changed" everywhere', () => {
    for (const place of ['ticket', 'orders', 'bill'] as const) {
      expect(lineLabel(burger, place)).toEqual({ tone: 'changed', icon: '⇄', words: 'Changed', text: '⇄ Changed' });
    }
  });

  it('labels a removed line by its reason, adding "not charged" on the bill only', () => {
    expect(lineLabel({ state: 'removed', removedReason: 'unavailable' }, 'orders')?.text).toBe('✕ Removed: unavailable');
    expect(lineLabel({ state: 'removed', removedReason: 'unavailable' }, 'bill')?.text).toBe('✕ Removed: unavailable · not charged');
    expect(lineLabel({ state: 'removed', removedReason: 'diner' }, 'ticket')?.text).toBe('✕ Removed by you');
  });

  it('gives no label to an active line or to the line a swap replaced', () => {
    expect(lineLabel({ state: 'active', removedReason: null }, 'bill')).toBeNull();
    expect(lineLabel({ state: undefined, removedReason: undefined }, 'orders')).toBeNull();
    expect(lineLabel(risotto, 'orders')).toBeNull();
  });

  it('counts down in m:ss, rounding up and never below 0:00', () => {
    expect(clockText(300_000)).toBe('5:00');
    expect(clockText(252_001)).toBe('4:13');
    expect(clockText(500)).toBe('0:01');
    expect(clockText(-4_000)).toBe('0:00');
    expect(chooseByText(298_000)).toBe('Choose by 4:58');
    expect(askedText(298_000)).toBe('⏳ Asked table · 4:58');
    expect(clockSpoken(252_000)).toBe('4 minutes 12 seconds');
    expect(clockSpoken(1_000)).toBe('1 second');
  });

  it('names the dish a changed line replaced, in each screen\'s words', () => {
    const lines = [risotto, burger];
    expect(wasText(lines, burger)).toBe('was Mushroom Risotto');
    expect(billWasText(lines, burger)).toBe('was Mushroom Risotto ($14.00)');
    expect(inPlaceText(lines, burger, 'unavailable')).toBe('in place of Mushroom Risotto, which ran out');
    expect(wasText([burger], burger)).toBeNull();
  });
});
