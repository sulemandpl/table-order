// U6 (BR12.4, BR13.8, BR13.9): the menu the diner screens last loaded, and every dish seen while the page is open.
// The cart-add-notice check is called with the cart lines only (C15), so it reads the loaded menu from here to
// name the unsafe dishes; the Cart names a special that has left the Menu from the dishes seen earlier.
// Kept in memory only: a reload starts empty and fills again as soon as the Menu or the Cart loads.
import type { MenuItem } from '../screens/diner/parts/menuView.ts';

let current: ReadonlyMap<string, MenuItem> | null = null;
const seen = new Map<string, MenuItem>();

/** Records the menu a screen loaded; null (loading or failed) keeps the last loaded one. */
export function rememberMenu(items: ReadonlyMap<string, MenuItem> | null): void {
  if (items === null) return;
  current = items;
  items.forEach((item, id) => seen.set(id, item));
}

/** The menu last loaded, or null before any screen has loaded it. */
export function currentMenu(): ReadonlyMap<string, MenuItem> | null {
  return current;
}

/** A dish seen while the page is open, the current menu's own taking precedence. */
export function knownDish(itemId: string): MenuItem | undefined {
  return current?.get(itemId) ?? seen.get(itemId);
}

/** Every dish seen while the page is open (for the Cart's ended-special lines). */
export function knownDishes(): ReadonlyMap<string, MenuItem> {
  const all = new Map(seen);
  current?.forEach((item, id) => all.set(id, item));
  return all;
}

/**
 * BR12.4: the dishes the Place-order allergy check reads: the menu last loaded, else every dish seen on this page,
 * else null (nothing loaded yet: the check lets the order through rather than block it). The Cart records its own
 * menu in the commit that enables "Place order", so a press always finds one.
 */
export function menuForAllergyCheck(): ReadonlyMap<string, MenuItem> | null {
  if (current) return current;
  const all = knownDishes();
  return all.size > 0 ? all : null;
}

/** For tests: forget everything. */
export function forgetMenu(): void {
  current = null;
  seen.clear();
}
