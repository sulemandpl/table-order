// The cart, kept on the device per table (contract C6; BR6.2, BR6.3, BR6.5, BR6.8).
// storageKey "table-order:cart:<tableId>"; state { tableId, visitId, lines, submissionKey, closedNotice }.
import { useCallback, useMemo, useSyncExternalStore } from 'react';

export const MAX_QUANTITY = 20;

export interface CartLine {
  itemId: string;
  quantity: number;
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

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const storageKey = (tableId: number) => `table-order:cart:${tableId}`;

export const emptyCart = (tableId: number): CartState => ({
  tableId,
  visitId: null,
  lines: [],
  submissionKey: null,
  closedNotice: false,
});

/** The item count shown on the Cart tab: the sum of quantities. */
export function cartCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.quantity, 0);
}

/** BR6.8: the total leaves out lines whose item is sold out (or no longer on the menu). */
export function cartTotalCents(
  lines: CartLine[],
  items: ReadonlyMap<string, { priceCents: number; soldOut: boolean }>,
): number {
  return lines.reduce((sum, line) => {
    const item = items.get(line.itemId);
    return item && !item.soldOut ? sum + item.priceCents * line.quantity : sum;
  }, 0);
}

/** A random key of 32 hex characters; works outside secure contexts (a phone on the local network). */
export function newSubmissionKey(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function isValidState(value: unknown, tableId: number): value is CartState {
  if (!value || typeof value !== 'object') return false;
  const state = value as Partial<CartState>;
  return (
    state.tableId === tableId &&
    (state.visitId === null || typeof state.visitId === 'string') &&
    Array.isArray(state.lines) &&
    state.lines.every(
      (line) =>
        line && typeof line.itemId === 'string' && Number.isInteger(line.quantity) && line.quantity >= 1 && line.quantity <= MAX_QUANTITY,
    ) &&
    (state.submissionKey === null || typeof state.submissionKey === 'string')
  );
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
        const parsed: unknown = JSON.parse(raw);
        if (isValidState(parsed, tableId)) state = { ...parsed, closedNotice: Boolean(parsed.closedNotice) };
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

  /** Adds one, or raises the line by one; ignored at 20. */
  add(tableId: number, itemId: string): CartState {
    return this.update(tableId, (state) => {
      const line = state.lines.find((l) => l.itemId === itemId);
      if (!line) return { ...state, lines: [...state.lines, { itemId, quantity: 1 }] };
      if (line.quantity >= MAX_QUANTITY) return state;
      return { ...state, lines: state.lines.map((l) => (l.itemId === itemId ? { ...l, quantity: l.quantity + 1 } : l)) };
    });
  }

  /** Below 1 removes the line; above 20 is not allowed (kept at 20). */
  setQuantity(tableId: number, itemId: string, quantity: number): CartState {
    if (!Number.isFinite(quantity)) return this.get(tableId);
    const wanted = Math.floor(quantity);
    if (wanted < 1) return this.remove(tableId, itemId);
    return this.update(tableId, (state) => ({
      ...state,
      lines: state.lines.map((l) => (l.itemId === itemId ? { ...l, quantity: Math.min(wanted, MAX_QUANTITY) } : l)),
    }));
  }

  remove(tableId: number, itemId: string): CartState {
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

  /** BR6.5 / W8: the table was closed — empty everything and show the notice. */
  resetForClosedTable(tableId: number): CartState {
    return this.set(tableId, { ...emptyCart(tableId), closedNotice: true });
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

/** useCart(tableId) -> { lines, count, visitId, submissionKey, closedNotice, add, setQuantity, remove, ... } */
export function useCart(tableId: number) {
  const store = getCartStore();
  const subscribe = useCallback((listener: () => void) => store.subscribe(tableId, listener), [store, tableId]);
  const state = useSyncExternalStore(subscribe, () => store.get(tableId));
  return useMemo(
    () => ({
      ...state,
      count: cartCount(state.lines),
      add: (itemId: string) => store.add(tableId, itemId),
      setQuantity: (itemId: string, quantity: number) => store.setQuantity(tableId, itemId, quantity),
      remove: (itemId: string) => store.remove(tableId, itemId),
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
