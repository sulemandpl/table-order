// The cart, kept on the device per table (contract C6, v2 C2; BR6.2, BR6.3, BR6.5, BR6.8; v2 BR3.4, BR3.5, BR3.9).
// storageKey "table-order:cart:<tableId>"; state { tableId, visitId, lines, submissionKey, closedNotice }.
// v2 (U5): each line has its own cartLineId and the choices it was added with. A dish without options keeps one
// line whose id is the item id, so "+ Add" raises that line; each "Add to cart" from the options sheet is a new
// line. A cart holds at most 12 lines (an order's limit) and a line at most 20. v1 carts (lines without ids) are
// read and given ids.
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { unitPriceCents, type OptionGroup } from '../menu/optionsView.ts';

export const MAX_QUANTITY = 20;
export const MAX_LINES = 12;
export const LINE_LIMIT_TITLE = 'An order holds at most 12 lines';
export const LINE_LIMIT_TEXT = 'Place this order first, then start another one for the rest.';

export interface CartLine {
  /** The item id for a dish added without options; a generated id for a line from the options sheet. */
  cartLineId: string;
  itemId: string;
  quantity: number;
  /** The choices picked in the options sheet; undefined for a dish added without options (BR3.1 defaults). */
  choiceIds?: string[];
}

export interface CartState {
  tableId: number;
  /** The visit the cart was built in; null when the table was free. */
  visitId: string | null;
  lines: CartLine[];
  /** Set while a placement is in progress; reused on retry (FR3.4). */
  submissionKey: string | null;
  /** "This table was closed" shows until the diner starts a new order (BR6.5). */
  closedNotice: boolean;
}

export type AddResult = { added: true; state: CartState } | { added: false; state: CartState; reason: 'line-limit' | 'quantity-limit' };

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const storageKey = (tableId: number) => `table-order:cart:${tableId}`;
export const closedVisitKey = (tableId: number) => `table-order:closed-visit:${tableId}`;

export const emptyCart = (tableId: number): CartState => ({
  tableId,
  visitId: null,
  lines: [],
  submissionKey: null,
  closedNotice: false,
});

/** The item count shown on the Cart tab: the sum of quantities. */
export function cartCount(lines: Array<Pick<CartLine, 'quantity'>>): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

/** A menu item as the total needs it; optionGroups is absent on v1-shaped data. */
export interface PricedItem {
  priceCents: number;
  soldOut: boolean;
  optionGroups?: OptionGroup[];
}

/** BR6.8, BR3.2: each line at (dish + its options) x quantity; lines whose item is sold out (or gone) are left out. */
export function cartTotalCents(lines: Array<Pick<CartLine, 'itemId' | 'quantity' | 'choiceIds'>>, items: ReadonlyMap<string, PricedItem>): number {
  return lines.reduce((sum, line) => {
    const item = items.get(line.itemId);
    return item && !item.soldOut ? sum + unitPriceCents(item, line.choiceIds) * line.quantity : sum;
  }, 0);
}

/** A random key of 32 hex characters; works outside secure contexts (a phone on the local network). */
export function newSubmissionKey(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** A new id for a line from the options sheet; never equal to an item id. */
export function newCartLineId(itemId: string): string {
  return `${itemId}~${newSubmissionKey().slice(0, 12)}`;
}

function isQuantity(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 1 && (value as number) <= MAX_QUANTITY;
}

/**
 * BR3.9: reads a stored cart, v1's or v2's. Lines without an id get one (the item id, as a dish without options);
 * a line that cannot be read makes the whole cart unreadable, as in v1. Answers null when it cannot be read.
 */
export function readStoredCart(value: unknown, tableId: number): CartState | null {
  if (!value || typeof value !== 'object') return null;
  const state = value as Partial<CartState> & { lines?: unknown };
  if (state.tableId !== tableId) return null;
  if (!(state.visitId === null || typeof state.visitId === 'string')) return null;
  if (!(state.submissionKey === null || typeof state.submissionKey === 'string')) return null;
  if (!Array.isArray(state.lines)) return null;
  const lines: CartLine[] = [];
  const ids = new Set<string>();
  for (const raw of state.lines as unknown[]) {
    if (!raw || typeof raw !== 'object') return null;
    const line = raw as Partial<CartLine>;
    if (typeof line.itemId !== 'string' || !isQuantity(line.quantity)) return null;
    if (line.choiceIds !== undefined && !(Array.isArray(line.choiceIds) && line.choiceIds.every((id) => typeof id === 'string'))) return null;
    let cartLineId = typeof line.cartLineId === 'string' && line.cartLineId !== '' ? line.cartLineId : line.itemId;
    if (ids.has(cartLineId)) cartLineId = newCartLineId(line.itemId);
    ids.add(cartLineId);
    lines.push(line.choiceIds === undefined ? { cartLineId, itemId: line.itemId, quantity: line.quantity } : { cartLineId, itemId: line.itemId, quantity: line.quantity, choiceIds: [...line.choiceIds] });
  }
  return {
    tableId,
    visitId: state.visitId,
    lines,
    submissionKey: state.submissionKey,
    closedNotice: Boolean(state.closedNotice),
  };
}

export class CartStore {
  private readonly cache = new Map<number, CartState>();
  private readonly listeners = new Map<number, Set<() => void>>();

  constructor(private readonly storage: StorageLike) {}

  get(tableId: number): CartState {
    const cached = this.cache.get(tableId);
    if (cached) return cached;
    let state = emptyCart(tableId);
    try {
      const raw = this.storage.getItem(storageKey(tableId));
      if (raw) {
        const parsed = readStoredCart(JSON.parse(raw) as unknown, tableId);
        if (parsed) state = parsed;
        else console.warn(`Ignoring an unreadable cart for table ${tableId}.`);
      }
    } catch (error) {
      console.warn(`Could not read the cart for table ${tableId}:`, error);
    }
    this.cache.set(tableId, state);
    return state;
  }

  subscribe(tableId: number, listener: () => void): () => void {
    let set = this.listeners.get(tableId);
    if (!set) {
      set = new Set();
      this.listeners.set(tableId, set);
    }
    set.add(listener);
    return () => set!.delete(listener);
  }

  private set(tableId: number, next: CartState): CartState {
    this.cache.set(tableId, next);
    try {
      this.storage.setItem(storageKey(tableId), JSON.stringify(next));
    } catch (error) {
      // The cart still works for this page; it just will not survive a refresh.
      console.warn(`Could not save the cart for table ${tableId}:`, error);
    }
    this.listeners.get(tableId)?.forEach((listener) => listener());
    return next;
  }

  private update(tableId: number, change: (state: CartState) => CartState): CartState {
    return this.set(tableId, change(this.get(tableId)));
  }

  /**
   * BR3.4, BR3.5: without choiceIds, adds one of a dish to its own line (raised by one, up to 20); with choiceIds
   * (the options sheet), adds a new line of `quantity`. A new line is refused once the cart holds 12 lines.
   */
  addLine(tableId: number, itemId: string, choiceIds?: string[], quantity = 1): AddResult {
    const state = this.get(tableId);
    const wanted = Math.min(Math.max(1, Math.floor(quantity)), MAX_QUANTITY);
    if (choiceIds === undefined) {
      const line = state.lines.find((l) => l.cartLineId === itemId);
      if (line) {
        if (line.quantity >= MAX_QUANTITY) return { added: false, state, reason: 'quantity-limit' };
        const next = this.set(tableId, {
          ...state,
          lines: state.lines.map((l) => (l === line ? { ...l, quantity: Math.min(MAX_QUANTITY, l.quantity + wanted) } : l)),
        });
        return { added: true, state: next };
      }
    }
    if (state.lines.length >= MAX_LINES) return { added: false, state, reason: 'line-limit' };
    const line: CartLine =
      choiceIds === undefined
        ? { cartLineId: itemId, itemId, quantity: wanted }
        : { cartLineId: newCartLineId(itemId), itemId, quantity: wanted, choiceIds: [...choiceIds] };
    return { added: true, state: this.set(tableId, { ...state, lines: [...state.lines, line] }) };
  }

  /** v1's "+ Add": one more of a dish without options; ignored at 20 or at 12 lines. */
  add(tableId: number, itemId: string): CartState {
    return this.addLine(tableId, itemId).state;
  }

  /** Below 1 removes the line; above 20 is not allowed (kept at 20). `cartLineId` is the item id for a plain line. */
  setQuantity(tableId: number, cartLineId: string, quantity: number): CartState {
    if (!Number.isFinite(quantity)) return this.get(tableId);
    const wanted = Math.floor(quantity);
    if (wanted < 1) return this.remove(tableId, cartLineId);
    return this.update(tableId, (state) => ({
      ...state,
      lines: state.lines.map((l) => (l.cartLineId === cartLineId ? { ...l, quantity: Math.min(wanted, MAX_QUANTITY) } : l)),
    }));
  }

  remove(tableId: number, cartLineId: string): CartState {
    return this.update(tableId, (state) => ({ ...state, lines: state.lines.filter((l) => l.cartLineId !== cartLineId) }));
  }

  /** Every line of a dish (BR2.9: the dish just sold out). */
  removeItem(tableId: number, itemId: string): CartState {
    return this.update(tableId, (state) => ({ ...state, lines: state.lines.filter((l) => l.itemId !== itemId) }));
  }

  /** BR6.3: one key per submission, reused until finishSubmission or clear. */
  beginSubmission(tableId: number): string {
    const state = this.get(tableId);
    if (state.submissionKey) return state.submissionKey;
    const key = newSubmissionKey();
    this.set(tableId, { ...state, submissionKey: key });
    return key;
  }

  /**
   * With the placed order: empties the cart, clears the key and keeps the order's visit.
   * Without one (a refusal such as ITEM_SOLD_OUT): clears only the key, so the next attempt is new.
   * An unreachable server calls neither, so the cart and the key are kept for the retry.
   */
  finishSubmission(tableId: number, order?: { visitId: string }): CartState {
    return this.update(tableId, (state) =>
      order ? { ...state, lines: [], submissionKey: null, visitId: order.visitId } : { ...state, submissionKey: null },
    );
  }

  /** Remembers the visit the cart is being built in (the table's open visit), only when it has none. */
  adoptVisit(tableId: number, visitId: string | null): CartState {
    const state = this.get(tableId);
    if (state.visitId !== null || visitId === null) return state;
    return this.set(tableId, { ...state, visitId });
  }

  clear(tableId: number): CartState {
    return this.set(tableId, { ...emptyCart(tableId), closedNotice: this.get(tableId).closedNotice });
  }

  /**
   * BR6.5 / W8: the table was closed — empty everything and show the notice. v2 (C15): the closed visit is kept
   * under its own key, so the after-close slot (U9's ratings) knows which visit ended, across a reload too.
   */
  resetForClosedTable(tableId: number): CartState {
    const closed = this.get(tableId).visitId;
    if (closed !== null) {
      try {
        this.storage.setItem(closedVisitKey(tableId), closed);
      } catch (error) {
        console.warn(`Could not keep the closed visit for table ${tableId}:`, error);
      }
    }
    return this.set(tableId, { ...emptyCart(tableId), closedNotice: true });
  }

  /** The visit the latest "This table was closed" ended, or null when none is known. */
  closedVisitId(tableId: number): string | null {
    try {
      return this.storage.getItem(closedVisitKey(tableId));
    } catch {
      return null;
    }
  }

  dismissClosedNotice(tableId: number): CartState {
    return this.update(tableId, (state) => ({ ...state, closedNotice: false }));
  }
}

function memoryStorage(): StorageLike {
  const data = new Map<string, string>();
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

function browserStorage(): StorageLike {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // storage blocked (private mode): fall back to memory below
  }
  return memoryStorage();
}

let defaultStore: CartStore | null = null;

export function getCartStore(): CartStore {
  defaultStore ??= new CartStore(browserStorage());
  return defaultStore;
}

export function createMemoryStorage(): StorageLike {
  return memoryStorage();
}

/** useCart(tableId) -> { lines, count, visitId, submissionKey, closedNotice, add, addLine, setQuantity, remove, ... } */
export function useCart(tableId: number) {
  const store = getCartStore();
  const subscribe = useCallback((listener: () => void) => store.subscribe(tableId, listener), [store, tableId]);
  const state = useSyncExternalStore(subscribe, () => store.get(tableId));
  return useMemo(
    () => ({
      ...state,
      count: cartCount(state.lines),
      add: (itemId: string) => store.add(tableId, itemId),
      addLine: (itemId: string, choiceIds?: string[], quantity?: number) => store.addLine(tableId, itemId, choiceIds, quantity),
      setQuantity: (cartLineId: string, quantity: number) => store.setQuantity(tableId, cartLineId, quantity),
      remove: (cartLineId: string) => store.remove(tableId, cartLineId),
      removeItem: (itemId: string) => store.removeItem(tableId, itemId),
      beginSubmission: () => store.beginSubmission(tableId),
      finishSubmission: (order?: { visitId: string }) => store.finishSubmission(tableId, order),
      adoptVisit: (visitId: string | null) => store.adoptVisit(tableId, visitId),
      clear: () => store.clear(tableId),
      resetForClosedTable: () => store.resetForClosedTable(tableId),
      dismissClosedNotice: () => store.dismissClosedNotice(tableId),
    }),
    [state, store, tableId],
  );
}
