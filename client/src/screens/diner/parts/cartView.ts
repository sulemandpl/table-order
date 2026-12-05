// The Cart screen's rules as plain functions (BR2.1 to BR2.5), so they are tested without a browser.
import { MAX_QUANTITY, type CartLine } from '../../../cart/cartStore.ts';
import type { MenuItem } from './menuView.ts';

export const EMPTY_HINT = 'Add an item to place an order.';
export const ALL_SOLD_OUT_HINT = 'Remove the sold-out items to place your order.';
export const LIMIT_NOTE = `${MAX_QUANTITY} is the most per item`;

export interface CartLineView {
  itemId: string;
  quantity: number;
  name: string;
  image: string;
  priceCents: number;
  lineTotalCents: number;
  /** The item is sold out, or no longer on the menu: the line can only be removed and is not in the total. */
  soldOut: boolean;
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
}

/** BR2.1 to BR2.5: the cart lines joined to the menu, with the count, the total and whether it can be placed. */
export function buildCartView(lines: CartLine[], items: ReadonlyMap<string, MenuItem>): CartView {
  const views: CartLineView[] = lines.map((line) => {
    const item = items.get(line.itemId);
    const soldOut = !item || item.soldOut;
    const priceCents = item?.priceCents ?? 0;
    return {
      itemId: line.itemId,
      quantity: line.quantity,
      name: item?.name ?? 'An item no longer on the menu',
      image: item?.image ?? '🍽️',
      priceCents,
      lineTotalCents: priceCents * line.quantity,
      soldOut,
      canIncrease: !soldOut && line.quantity < MAX_QUANTITY,
      limitNote: !soldOut && line.quantity >= MAX_QUANTITY ? LIMIT_NOTE : null,
    };
  });
  const orderable = views.filter((line) => !line.soldOut);
  const count = orderable.reduce((sum, line) => sum + line.quantity, 0);
  const totalCents = orderable.reduce((sum, line) => sum + line.lineTotalCents, 0);
  const hint = views.length === 0 ? EMPTY_HINT : orderable.length === 0 ? ALL_SOLD_OUT_HINT : null;
  return { lines: views, count, totalCents, canPlace: hint === null, hint };
}

/** BR2.1: the quantity after a stepper press; 0 means the line is removed, and it never goes above 20. */
export function steppedQuantity(quantity: number, delta: 1 | -1): number {
  return Math.max(0, Math.min(MAX_QUANTITY, quantity + delta));
}

/**
 * BR2.1: where focus goes after a line is removed: the next line, else the one before it,
 * else null, which means "Browse the menu" (the cart is now empty).
 */
export function focusAfterRemoval(itemIds: string[], removedId: string): string | null {
  const index = itemIds.indexOf(removedId);
  const rest = itemIds.filter((id) => id !== removedId);
  if (rest.length === 0) return null;
  if (index === -1) return rest[0];
  return rest[Math.min(index, rest.length - 1)];
}
