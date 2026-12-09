// The Menu screen's rules as plain functions (BR1.1 to BR1.6), so they are tested without a browser.
// v2 (U5): the C9 fields; a dish with options opens the options sheet instead of adding at once (BR3.4).
import type { CartLine } from '../../../cart/cartStore.ts';
import { MAX_QUANTITY, cartCount, cartTotalCents } from '../../../cart/cartStore.ts';
import type { OptionGroup } from '../../../menu/optionsView.ts';
import { itemsLabel, money } from './format.ts';

/** C9: a running special as the Menu sees it. */
export interface RunningSpecial {
  runId: string;
  endsAt: string;
  left: number;
}

/** Contract C1, with v2's C9 fields (optional, so v1-shaped data still reads). */
export interface MenuItem {
  id: string;
  categoryId: string;
  name: string;
  description: string;
  priceCents: number;
  image: string;
  soldOut: boolean;
  position: number;
  allergens?: string[];
  prepMinutes?: number;
  optionGroups?: OptionGroup[];
  isSpecial?: boolean;
  special?: RunningSpecial | null;
}

/** Contract C1: one category with its items. */
export interface Category {
  id: string;
  name: string;
  position: number;
  items: MenuItem[];
}

export interface Menu {
  categories: Category[];
}

/** BR1.1: the categories in menu order, each with its items in menu order. */
export function groupMenu(menu: Menu): Category[] {
  return [...menu.categories]
    .sort((a, b) => a.position - b.position)
    .map((category) => ({ ...category, items: [...category.items].sort((a, b) => a.position - b.position) }));
}

/** Every item by id, for the cart and the summary bar. */
export function indexItems(menu: Menu): Map<string, MenuItem> {
  const map = new Map<string, MenuItem>();
  for (const category of menu.categories) for (const item of category.items) map.set(item.id, item);
  return map;
}

/** BR1.4: a live item.availability_changed applied to one item; an unknown item leaves the menu as it is. */
export function applyAvailability(menu: Menu, itemId: string, soldOut: boolean): Menu {
  let changed = false;
  const categories = menu.categories.map((category) => {
    if (!category.items.some((item) => item.id === itemId && item.soldOut !== soldOut)) return category;
    changed = true;
    return { ...category, items: category.items.map((item) => (item.id === itemId ? { ...item, soldOut } : item)) };
  });
  return changed ? { ...menu, categories } : menu;
}

export interface AddPillState {
  disabled: boolean;
  soldOut: boolean;
  /** The pill's words: "+ Add" or "Sold out" (the ⊘ icon is drawn beside it). */
  text: string;
  ariaLabel: string;
  /** "✓ N in cart" or "20 in cart, the most per item"; null when there is nothing to say. */
  note: string | null;
}

/**
 * BR1.4, BR1.5: what the "+ Add" pill shows for an item with `inCart` of it already in the cart. v2 (BR3.4): a
 * dish with options opens the options sheet, so its pill says so and is never held back by the 20-per-line limit
 * (each sheet adds its own line).
 */
export function addPillState(item: Pick<MenuItem, 'name' | 'soldOut' | 'optionGroups'>, inCart: number, locked = false): AddPillState {
  const withOptions = (item.optionGroups ?? []).length > 0;
  if (withOptions && !item.soldOut && !locked) {
    return {
      disabled: false,
      soldOut: false,
      text: '+ Add',
      ariaLabel: `Add ${item.name}, choose options${inCart > 0 ? `, ${inCart} in cart` : ''}`,
      note: inCart > 0 ? `✓ ${inCart} in cart` : null,
    };
  }
  if (item.soldOut) {
    return { disabled: true, soldOut: true, text: 'Sold out', ariaLabel: `${item.name} is sold out`, note: null };
  }
  if (locked) {
    // BR2.8: an order being sent can't change; "+ Add" comes back once it goes through or is refused.
    return {
      disabled: true,
      soldOut: false,
      text: '+ Add',
      ariaLabel: `Add ${item.name}: not until your order being sent goes through`,
      note: inCart > 0 ? `✓ ${inCart} in cart` : null,
    };
  }
  if (inCart >= MAX_QUANTITY) {
    return { disabled: true, soldOut: false, text: '+ Add', ariaLabel: `Add ${item.name}`, note: `${MAX_QUANTITY} in cart, the most per item` };
  }
  if (inCart > 0) {
    return { disabled: false, soldOut: false, text: '+ Add', ariaLabel: `Add ${item.name}, ${inCart} in cart`, note: `✓ ${inCart} in cart` };
  }
  return { disabled: false, soldOut: false, text: '+ Add', ariaLabel: `Add ${item.name}`, note: null };
}

/** How many of each item the cart holds, over all its lines (v2: one dish may be on several lines, BR3.6). */
export function quantities(lines: Array<Pick<CartLine, 'itemId' | 'quantity'>>): Map<string, number> {
  const map = new Map<string, number>();
  for (const line of lines) map.set(line.itemId, (map.get(line.itemId) ?? 0) + line.quantity);
  return map;
}

/** BR1.5: the polite announcement after "+ Add". */
export function addedAnnouncement(itemName: string, cartItems: number): string {
  return `${itemName} added. ${itemsLabel(cartItems)} in cart.`;
}

export interface SummaryBar {
  visible: boolean;
  count: number;
  totalCents: number;
  /** "4 items · $26.50" */
  meta: string;
}

/** BR1.6: the "View cart" bar: every item counted, sold-out lines left out of the amount; hidden when empty. */
export function summaryBar(lines: Array<Pick<CartLine, 'itemId' | 'quantity'> & Partial<Pick<CartLine, 'choiceIds'>>>, items: ReadonlyMap<string, MenuItem>): SummaryBar {
  const count = cartCount(lines);
  const totalCents = cartTotalCents(lines, items);
  return { visible: count > 0, count, totalCents, meta: `${itemsLabel(count)} · ${money(totalCents)}` };
}

/**
 * BR1.2: which category pill is filled. `headingTops` are the category headings' tops on screen, in order;
 * the filled one is the last heading that has reached the bottom of the pill bar, the first when none has,
 * and the last category once the list is scrolled to its end.
 */
export function activeCategoryIndex(headingTops: number[], barBottom: number, atEnd: boolean): number {
  if (headingTops.length === 0) return -1;
  if (atEnd) return headingTops.length - 1;
  let active = 0;
  headingTops.forEach((top, index) => {
    if (top <= barBottom + 1) active = index;
  });
  return active;
}
