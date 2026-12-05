// The Menu availability panel's state (U3; BR3.1 to BR3.3): the 12 items grouped by category, each switch's
// "Saving…" state, and live sold-out changes. Pure functions, covered by Vitest.
import { ApiError } from '../../../api/client.ts';

/** The MenuItem of contract C1. */
export interface MenuItemDto {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  priceCents: number;
  image: string;
  soldOut: boolean;
  position: number;
}

export interface CategoryDto {
  id: string;
  name: string;
  position: number;
  items: MenuItemDto[];
}

export interface MenuDto {
  categories: CategoryDto[];
}

export interface AvailabilityItem {
  id: string;
  name: string;
  image: string;
  /** What the server last confirmed. */
  soldOut: boolean;
  /** The value being saved, or null when no save is out. */
  saving: boolean | null;
  /** The server's sentence after a failed save. */
  error: string | null;
}

export interface AvailabilityGroup {
  id: string;
  name: string;
  items: AvailabilityItem[];
}

export interface AvailabilityState {
  groups: AvailabilityGroup[];
}

export const SAVING_WORD = 'Saving…';
export const SOLD_OUT_WORD = '⊘ Sold out';
export const AVAILABLE_WORD = 'Available';

const byPosition = <T extends { position: number }>(a: T, b: T) => a.position - b.position;

/** BR3.1: the items by category, in menu order. */
export function buildAvailability(menu: MenuDto): AvailabilityState {
  if (!menu || !Array.isArray(menu.categories)) throw new Error('The menu answer has no categories.');
  return {
    groups: [...menu.categories].sort(byPosition).map((category) => ({
      id: category.id,
      name: category.name,
      items: [...(category.items ?? [])].sort(byPosition).map((item) => ({
        id: item.id,
        name: item.name,
        image: item.image,
        soldOut: item.soldOut,
        saving: null,
        error: null,
      })),
    })),
  };
}

export function findItem(state: AvailabilityState, itemId: string): AvailabilityItem | null {
  for (const group of state.groups) {
    const item = group.items.find((i) => i.id === itemId);
    if (item) return item;
  }
  return null;
}

function updateItem(state: AvailabilityState, itemId: string, change: (item: AvailabilityItem) => AvailabilityItem): AvailabilityState {
  return {
    groups: state.groups.map((group) =>
      group.items.some((i) => i.id === itemId) ? { ...group, items: group.items.map((i) => (i.id === itemId ? change(i) : i)) } : group,
    ),
  };
}

/** The switch shows the value being saved while "Saving…", then what the server confirmed. */
export function switchOn(item: AvailabilityItem): boolean {
  return item.saving ?? item.soldOut;
}

/** The word beside the switch (BR3.2). */
export function stateWord(item: AvailabilityItem): string {
  if (item.saving !== null) return SAVING_WORD;
  return item.soldOut ? SOLD_OUT_WORD : AVAILABLE_WORD;
}

/**
 * BR3.2: a toggle starts a save of the opposite value. A second toggle while saving, or an unknown item,
 * sends nothing (request null).
 */
export function startSaving(state: AvailabilityState, itemId: string): { state: AvailabilityState; request: { itemId: string; soldOut: boolean } | null } {
  const item = findItem(state, itemId);
  if (!item || item.saving !== null) return { state, request: null };
  const soldOut = !item.soldOut;
  return { state: updateItem(state, itemId, (i) => ({ ...i, saving: soldOut, error: null })), request: { itemId, soldOut } };
}

/** BR3.2: success shows the new state; failure puts the switch back with the server's sentence. */
export function finishSaving(
  state: AvailabilityState,
  itemId: string,
  answer: { ok: true; soldOut: boolean } | { ok: false; error: unknown },
): AvailabilityState {
  return updateItem(state, itemId, (item) => {
    if (answer.ok) return { ...item, soldOut: answer.soldOut, saving: null, error: null };
    const error = answer.error;
    const message =
      error instanceof ApiError
        ? error.unreachable
          ? "We couldn't reach the server. Try again."
          : error.message
        : 'Something went wrong. Please try again.';
    return { ...item, saving: null, error: message };
  });
}

/** BR3.3: item.availability_changed sets one item, wherever it was changed. */
export function applyAvailabilityChange(state: AvailabilityState, itemId: unknown, soldOut: unknown): AvailabilityState {
  if (typeof itemId !== 'string' || typeof soldOut !== 'boolean' || !findItem(state, itemId)) return state;
  return updateItem(state, itemId, (item) => ({ ...item, soldOut, error: null }));
}

export interface AvailabilityChange {
  itemId: unknown;
  soldOut: unknown;
}

/**
 * BR3.3: the changes heard while the menu was loading, applied in the order they arrived to the menu that
 * just loaded, so a change published during the load is never lost.
 */
export function applyAvailabilityChanges(state: AvailabilityState, changes: readonly AvailabilityChange[]): AvailabilityState {
  return changes.reduce((current, change) => applyAvailabilityChange(current, change.itemId, change.soldOut), state);
}
