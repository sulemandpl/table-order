// U6 (US4.2, US4.3; BR12.1 to BR12.5): which of a dish's allergens this phone has set, the mark's words, and the
// warning shown at "Place order". Plain functions, so every rule is tested without a browser. The phone's
// allergies come from U5's allergy store (C15); this file only reads them.
import type { CartAddContext, CartAddLine, CartAddNotice } from '../slots/slotRegistry.ts';
import { allergenName, unsafeAllergens } from './allergyStore.ts';

export const WARNING_TITLE = "This order has something you're allergic to";
export const WARNING_TEXT = 'Before we send it to the kitchen:';
export const WARNING_CANCEL = 'Go back';
export const WARNING_CONFIRM = 'Order anyway';

/** A dish as the allergy rules need it (C9 MenuItem fields). */
export interface AllergyDish {
  id: string;
  name: string;
  allergens?: readonly string[];
  soldOut?: boolean;
}

/** One unsafe dish named in the warning (entities: UnsafeDish). */
export interface UnsafeDish {
  itemId: string;
  name: string;
  matches: string[];
  /** "Iced Coffee contains milk" */
  text: string;
}

/**
 * BR12.1, BR12.2: the dish's allergens this phone has set, as names in lower case, sorted alphabetically, each
 * once. Empty when nothing matches (or no allergies are set).
 */
export function allergyMatches(itemAllergens: readonly string[] | undefined, profile: readonly string[]): string[] {
  const codes = unsafeAllergens({ allergens: itemAllergens ?? [] }, profile);
  const names = codes.map((code) => allergenName(code).toLowerCase());
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

/** BR12.2: "Contains eggs, milk", or null when there is nothing to mark. */
export function markText(matches: readonly string[]): string | null {
  return matches.length === 0 ? null : `Contains ${matches.join(', ')}`;
}

/**
 * BR12.4: the unsafe dishes of the lines that will be sent: the dish is on the Menu and not sold out, and holds
 * one of the phone's allergens. Each dish once, in cart order.
 */
export function unsafeDishes(
  lines: readonly Pick<CartAddLine, 'itemId'>[],
  menuItems: ReadonlyMap<string, AllergyDish>,
  profile: readonly string[],
): UnsafeDish[] {
  if (profile.length === 0) return [];
  const seen = new Set<string>();
  const unsafe: UnsafeDish[] = [];
  for (const line of lines) {
    if (seen.has(line.itemId)) continue;
    seen.add(line.itemId);
    const dish = menuItems.get(line.itemId);
    if (!dish || dish.soldOut) continue;
    const matches = allergyMatches(dish.allergens, profile);
    if (matches.length === 0) continue;
    unsafe.push({ itemId: dish.id, name: dish.name, matches, text: `${dish.name} contains ${matches.join(', ')}` });
  }
  return unsafe;
}

/** BR12.4: the C15 notice for the unsafe dishes, or null when there are none. */
export function warningNotice(unsafe: readonly UnsafeDish[]): CartAddNotice | null {
  if (unsafe.length === 0) return null;
  return {
    title: WARNING_TITLE,
    text: WARNING_TEXT,
    items: unsafe.map((dish) => dish.text),
    cancelLabel: WARNING_CANCEL,
    confirmLabel: WARNING_CONFIRM,
  };
}

/**
 * BR12.4 [Q4]: the cart-add-notice check. Adding a dish never warns; placing warns when an unsafe dish would be
 * sent. Without a loaded menu nothing can be named, so the check lets the order through (as U5's gate does for
 * a check that cannot answer).
 */
export function allergyWarning(
  lines: readonly CartAddLine[],
  context: CartAddContext,
  menuItems: ReadonlyMap<string, AllergyDish> | null,
  profile: readonly string[],
): CartAddNotice | null {
  if (context.action !== 'place' || menuItems === null) return null;
  return warningNotice(unsafeDishes(lines, menuItems, profile));
}
