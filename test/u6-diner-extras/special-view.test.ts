// U6 special card (US5.2 to US5.4; BR13.1 to BR13.4, BR15.5): which special runs on the phone, the countdown and its
// screen-reader label, portions from the run's events, and the Specials screen's numbers.
import { describe, expect, it } from 'vitest';
import type { Menu, MenuItem } from '../../client/src/screens/diner/parts/menuView.ts';
import {
  applyPortions,
  countdownLabel,
  countdownText,
  portionsText,
  remainingSeconds,
  runStats,
  runningSpecial,
  shiftForSpecialPill,
  specialView,
} from '../../client/src/specials/specialView.ts';

const NOW = Date.parse('2026-12-10T12:00:00.000Z');
const at = (secondsFromNow: number) => new Date(NOW + secondsFromNow * 1000).toISOString();

function item(id: string, special: MenuItem['special'] = null): MenuItem {
  return { id, categoryId: 'mains', name: id, description: '', priceCents: 1600, image: '🍝', soldOut: false, position: 1, allergens: ['milk'], special };
}

function menuWith(...items: MenuItem[]): Menu {
  return { categories: [{ id: 'mains', name: 'Mains', position: 2, items }] };
}

describe('The running special (BR13.1, BR13.4)', () => {
  it('finds the dish whose special runs, with its run, end and portions', () => {
    const menu = menuWith(item('chicken-burger'), item('truffle-tagliatelle', { runId: 'r1', endsAt: at(1452), left: 7 }));
    const info = runningSpecial(menu, NOW);
    expect(info).toMatchObject({ runId: 'r1', endsAt: at(1452), left: 7 });
    expect(info?.item.id).toBe('truffle-tagliatelle');
    expect(runningSpecial(menuWith(item('chicken-burger')), NOW)).toBeNull();
    expect(runningSpecial(null, NOW)).toBeNull();
  });

  it('answers null once the time has run out on the phone clock, or no portions are left', () => {
    expect(runningSpecial(menuWith(item('t', { runId: 'r1', endsAt: at(0), left: 3 })), NOW)).toBeNull();
    expect(runningSpecial(menuWith(item('t', { runId: 'r1', endsAt: at(-5), left: 3 })), NOW)).toBeNull();
    expect(runningSpecial(menuWith(item('t', { runId: 'r1', endsAt: at(600), left: 0 })), NOW)).toBeNull();
    expect(runningSpecial(menuWith(item('t', { runId: 'r1', endsAt: 'not a time', left: 3 })), NOW)).toBeNull();
  });

  it('builds the card view, which hides at 0:00 and at 0 left', () => {
    const info = { item: item('t'), runId: 'r1', endsAt: at(1452), left: 7 };
    expect(specialView(info, NOW)).toMatchObject({ remainingSeconds: 1452, countdownText: '24:12', countdownLabel: '25 minutes left', leftText: '🍽 7 left' });
    expect(specialView(info, NOW + 1452 * 1000)).toBeNull();
    expect(specialView({ ...info, left: 0 }, NOW)).toBeNull();
    expect(specialView(null, NOW)).toBeNull();
  });
});

describe('Countdown (BR13.2)', () => {
  it('shows m:ss under an hour and h:mm:ss from an hour: 0:00, 0:59, 59:59, 1:00:00', () => {
    expect(countdownText(0)).toBe('0:00');
    expect(countdownText(59)).toBe('0:59');
    expect(countdownText(3599)).toBe('59:59');
    expect(countdownText(3600)).toBe('1:00:00');
    expect(countdownText(-4)).toBe('0:00');
  });

  it('labels whole minutes rounded up, so the label changes once a minute (AC5.2.3)', () => {
    expect(countdownLabel(1800)).toBe('30 minutes left');
    expect(countdownLabel(1799)).toBe('30 minutes left');
    expect(countdownLabel(1740)).toBe('29 minutes left');
    expect(countdownLabel(59)).toBe('1 minute left');
    expect(countdownLabel(0)).toBe('0 minutes left');
  });

  it('counts whole seconds to the end, never below 0', () => {
    expect(remainingSeconds(at(30), NOW)).toBe(30);
    expect(remainingSeconds(at(30), NOW + 500)).toBe(30);
    expect(remainingSeconds(at(30), NOW + 40_000)).toBe(0);
  });
});

describe('Portions (BR13.3, BR15.5)', () => {
  it("applies a portions change of the same run, and ignores an older run's", () => {
    const shown = { runId: 'r2', left: 10 };
    expect(applyPortions(shown, { runId: 'r2', left: 8 })).toEqual({ runId: 'r2', left: 8 });
    expect(applyPortions(shown, { runId: 'r1', left: 1 })).toBe(shown);
    expect(applyPortions(shown, { runId: 'r2', left: -1 })).toBe(shown);
    expect(applyPortions(shown, { runId: 'r2', left: 10 })).toBe(shown);
  });

  it('words the portions and the Specials screen numbers', () => {
    expect(portionsText(7)).toBe('🍽 7 left');
    expect(runStats({ portions: 10, left: 7 })).toEqual({ portionsLabel: 'Portions left of 10', ordered: 3 });
    expect(runStats({ portions: 10, left: 10 }).ordered).toBe(0);
  });

  it('keeps the same category pill highlighted when the "★ Special" pill comes or goes in front (BR13.6)', () => {
    // pills Starters, Mains, Desserts, Drinks with Desserts (2) highlighted; "★ Special" arrives in front
    expect(shiftForSpecialPill(2, false, true)).toBe(3);
    // it goes again: Desserts is back at 2
    expect(shiftForSpecialPill(3, true, false)).toBe(2);
    // "★ Special" itself was highlighted: the first category takes over
    expect(shiftForSpecialPill(0, true, false)).toBe(0);
    // no change, no shift
    expect(shiftForSpecialPill(1, true, true)).toBe(1);
    expect(shiftForSpecialPill(1, false, false)).toBe(1);
  });
});
