// The Menu availability panel (U3; BR3.1 to BR3.3): grouping, "Saving…", success, failure and live changes.
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../client/src/api/client.ts';
import {
  applyAvailabilityChange,
  applyAvailabilityChanges,
  buildAvailability,
  findItem,
  finishSaving,
  startSaving,
  stateWord,
  switchOn,
  type MenuDto,
} from '../../client/src/screens/staff/board/availability.ts';

function menu(): MenuDto {
  const item = (id: string, categoryId: string, position: number, soldOut = false) => ({
    id,
    categoryId,
    name: id,
    description: '',
    priceCents: 500,
    image: '🍽️',
    soldOut,
    position,
  });
  return {
    categories: [
      { id: 'mains', name: 'Mains', position: 2, items: [item('chicken-burger', 'mains', 2), item('margherita-pizza', 'mains', 1), item('mushroom-risotto', 'mains', 3, true)] },
      { id: 'starters', name: 'Starters', position: 1, items: [item('tomato-bruschetta', 'starters', 1)] },
    ],
  };
}

describe('availability', () => {
  it('groups the items by category in menu order (BR3.1)', () => {
    const state = buildAvailability(menu());
    expect(state.groups.map((g) => g.name)).toEqual(['Starters', 'Mains']);
    expect(state.groups[1].items.map((i) => i.id)).toEqual(['margherita-pizza', 'chicken-burger', 'mushroom-risotto']);
    expect(stateWord(findItem(state, 'mushroom-risotto')!)).toBe('⊘ Sold out');
    expect(stateWord(findItem(state, 'chicken-burger')!)).toBe('Available');
    expect(() => buildAvailability({} as never)).toThrow();
  });

  it('a toggle reads "Saving…" and shows the value being saved (BR3.2)', () => {
    const { state, request } = startSaving(buildAvailability(menu()), 'chicken-burger');
    expect(request).toEqual({ itemId: 'chicken-burger', soldOut: true });
    const item = findItem(state, 'chicken-burger')!;
    expect(stateWord(item)).toBe('Saving…');
    expect(switchOn(item)).toBe(true);
  });

  it('success shows "⊘ Sold out", and "Available" when marked back (BR3.2)', () => {
    let { state } = startSaving(buildAvailability(menu()), 'chicken-burger');
    state = finishSaving(state, 'chicken-burger', { ok: true, soldOut: true });
    expect(stateWord(findItem(state, 'chicken-burger')!)).toBe('⊘ Sold out');
    ({ state } = startSaving(state, 'chicken-burger'));
    state = finishSaving(state, 'chicken-burger', { ok: true, soldOut: false });
    const item = findItem(state, 'chicken-burger')!;
    expect(stateWord(item)).toBe('Available');
    expect(switchOn(item)).toBe(false);
  });

  it('a failure puts the switch back and shows the server sentence (BR3.2)', () => {
    let { state } = startSaving(buildAvailability(menu()), 'margherita-pizza');
    state = finishSaving(state, 'margherita-pizza', { ok: false, error: new ApiError(404, 'ITEM_NOT_FOUND', 'This menu item does not exist.') });
    const item = findItem(state, 'margherita-pizza')!;
    expect(switchOn(item)).toBe(false);
    expect(stateWord(item)).toBe('Available');
    expect(item.error).toBe('This menu item does not exist.');
    ({ state } = startSaving(state, 'margherita-pizza'));
    expect(findItem(state, 'margherita-pizza')!.error).toBeNull();
    state = finishSaving(state, 'margherita-pizza', { ok: false, error: new ApiError(0, 'NETWORK_ERROR', 'x') });
    expect(findItem(state, 'margherita-pizza')!.error).toBe("We couldn't reach the server. Try again.");
    state = finishSaving(state, 'margherita-pizza', { ok: false, error: 'boom' });
    expect(findItem(state, 'margherita-pizza')!.error).toBe('Something went wrong. Please try again.');
  });

  it('a live change sets one item; unknown items and bad payloads change nothing (BR3.3)', () => {
    const state = buildAvailability(menu());
    const next = applyAvailabilityChange(state, 'tomato-bruschetta', true);
    expect(stateWord(findItem(next, 'tomato-bruschetta')!)).toBe('⊘ Sold out');
    expect(findItem(next, 'chicken-burger')!.soldOut).toBe(false);
    expect(applyAvailabilityChange(state, 'no-such-item', true)).toBe(state);
    expect(applyAvailabilityChange(state, 'tomato-bruschetta', 'yes')).toBe(state);
  });

  it('changes heard during a menu load are applied, in order, to the menu that lands (BR3.3)', () => {
    // the load answered with the item available; meanwhile it was marked sold out, then a bad payload arrived
    const loaded = buildAvailability(menu());
    const state = applyAvailabilityChanges(loaded, [
      { itemId: 'chicken-burger', soldOut: true },
      { itemId: 'margherita-pizza', soldOut: true },
      { itemId: 'margherita-pizza', soldOut: false },
      { itemId: 'no-such-item', soldOut: true },
      { itemId: 'tomato-bruschetta', soldOut: 'yes' },
    ]);
    expect(stateWord(findItem(state, 'chicken-burger')!)).toBe('⊘ Sold out');
    expect(stateWord(findItem(state, 'margherita-pizza')!)).toBe('Available');
    expect(findItem(state, 'tomato-bruschetta')!.soldOut).toBe(false);
    expect(applyAvailabilityChanges(loaded, [])).toBe(loaded);
  });

  it('a second toggle while saving sends nothing (BR3.2)', () => {
    const first = startSaving(buildAvailability(menu()), 'chicken-burger');
    const second = startSaving(first.state, 'chicken-burger');
    expect(second.request).toBeNull();
    expect(second.state).toBe(first.state);
    expect(startSaving(first.state, 'no-such-item').request).toBeNull();
  });
});
