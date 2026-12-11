// The Cart screen's rules as plain functions (BR2.1 to BR2.5), so they are tested without a browser.
// v2 (U5; BR3.2, BR3.5, BR3.6, BR3.8): lines keyed by cartLineId, each priced with its options and showing them
// under the name; the 12-line limit.
import { MAX_LINES, MAX_QUANTITY, type CartLine } from '../../../cart/cartStore.ts';
import { choiceNames, unitPriceCents } from '../../../menu/optionsView.ts';
import { missingFromMenu, specialLeftFor } from '../../../specials/cartLineState.ts';
import type { MenuItem } from './menuView.ts';

export const EMPTY_HINT = 'Add an item to place an order.';
export const ALL_SOLD_OUT_HINT = 'Remove the sold-out items to place your order.';
export const LIMIT_NOTE = `${MAX_QUANTITY} is the most per item`;

/** A cart line as the view takes it: v1-shaped lines (no cartLineId) are keyed by their item id. */
export type CartLineInput = Pick<CartLine, 'itemId' | 'quantity'> & Partial<Pick<CartLine, 'cartLineId' | 'choiceIds'>>;

export interface CartLineView {
  /** The line's key (the item id for a dish added without options). */
  cartLineId: string;
  itemId: string;
  quantity: number;
  name: string;
  image: string;
  categoryId: string;
  /** "Hot · No onions"; '' when the dish has no options. */
  options: string;
  /** Dish plus its options (BR3.2). */
  priceCents: number;
  lineTotalCents: number;
  /** The item is sold out, or no longer on the menu: the line can only be removed and is not in the total. */
  soldOut: boolean;
  /** U6 (BR13.9): the dish is missing from a loaded menu (a special that ended): "No longer available". */
  gone: boolean;
  /** U6 (BR12.1): the dish's allergens, for the Cart line's allergy mark. */
  allergens: string[];
  /** U6 (BR13.3): portions left when the dish is the running special, otherwise null. */
  specialLeft: number | null;
  canIncrease: boolean;
  /** "20 is the most per item" at the limit, otherwise null. */
  limitNote: string | null;
}

export interface CartView {
  lines: CartLineView[];
  /** Items that will be ordered: sold-out lines left out. */
  count: number;
  totalCents: number;
  canPlace: boolean;
  /** Why "Place order" is disabled, or null when it is not. */
  hint: string | null;
  /** BR3.5: the cart already holds 12 lines, so no new line can be added. */
  atLineLimit: boolean;
}

/**
 * BR2.1 to BR2.5: the cart lines joined to the menu, with the count, the total and whether it can be placed.
 * U6 (BR13.9): `menuLoaded` says whether `items` is a loaded menu (default true, as v1 called it); a line whose dish
 * is missing from it is `gone`, and `known` (the dishes seen earlier on this page) still names and pictures it.
 */
export function buildCartView(
  lines: CartLineInput[],
  items: ReadonlyMap<string, MenuItem>,
  options: { menuLoaded?: boolean; known?: ReadonlyMap<string, MenuItem>; liveLeft?: { runId: string; left: number } | null } = {},
): CartView {
  const menuLoaded = options.menuLoaded ?? true;
  const views: CartLineView[] = lines.map((line) => {
    const item = items.get(line.itemId);
    const soldOut = !item || item.soldOut;
    const gone = missingFromMenu(line, menuLoaded ? { state: 'ok', items } : { state: 'loading' });
    const shown = item ?? (gone ? options.known?.get(line.itemId) : undefined);
    const priceCents = shown ? unitPriceCents(shown, line.choiceIds) : 0;
    return {
      cartLineId: line.cartLineId ?? line.itemId,
      itemId: line.itemId,
      quantity: line.quantity,
      name: shown?.name ?? 'An item no longer on the menu',
      image: shown?.image ?? '🍽️',
      categoryId: shown?.categoryId ?? '',
      options: shown ? choiceNames(shown.optionGroups, line.choiceIds) : '',
      priceCents,
      lineTotalCents: priceCents * line.quantity,
      soldOut,
      gone,
      allergens: shown?.allergens ?? [],
      specialLeft: soldOut ? null : specialLeftFor(item?.special, options.liveLeft ?? null),
      canIncrease: !soldOut && line.quantity < MAX_QUANTITY,
      limitNote: !soldOut && line.quantity >= MAX_QUANTITY ? LIMIT_NOTE : null,
    };
  });
  const orderable = views.filter((line) => !line.soldOut);
  const count = orderable.reduce((sum, line) => sum + line.quantity, 0);
  const totalCents = orderable.reduce((sum, line) => sum + line.lineTotalCents, 0);
  const hint = views.length === 0 ? EMPTY_HINT : orderable.length === 0 ? ALL_SOLD_OUT_HINT : null;
  return { lines: views, count, totalCents, canPlace: hint === null, hint, atLineLimit: lines.length >= MAX_LINES };
}

/** BR2.1: the quantity after a stepper press; 0 means the line is removed, and it never goes above 20. */
export function steppedQuantity(quantity: number, delta: 1 | -1): number {
  return Math.max(0, Math.min(MAX_QUANTITY, quantity + delta));
}

/**
 * BR2.1: where focus goes after a line is removed: the next line, else the one before it,
 * else null, which means "Browse the menu" (the cart is now empty). v2: the keys are cart line ids.
 */
export function focusAfterRemoval(lineIds: string[], removedId: string): string | null {
  const index = lineIds.indexOf(removedId);
  const rest = lineIds.filter((id) => id !== removedId);
  if (rest.length === 0) return null;
  if (index === -1) return rest[0];
  return rest[Math.min(index, rest.length - 1)];
}
