// v2 (U5, C2): every line now carries its cartLineId (the item id for a dish without options); the expected lines
// include it. Nothing else in these checks changed.
// The cart store (BR6.2, BR6.3, BR6.5, BR6.8; US1.3, US1.4, US4.3), with in-memory storage.
import { describe, expect, it, vi } from 'vitest';
import {
  CartStore,
  cartCount,
  cartTotalCents,
  createMemoryStorage,
  newSubmissionKey,
  storageKey,
  type StorageLike,
} from '../../client/src/cart/cartStore.ts';

const fresh = () => {
  const storage = createMemoryStorage();
  return { storage, store: new CartStore(storage) };
};

describe('Cart store', () => {
  it('adds, raises, lowers and removes lines, counting the sum of quantities', () => {
    const { store } = fresh();
    store.add(5, 'garden-soup');
    store.add(5, 'garden-soup');
    store.add(5, 'iced-coffee');
    expect(store.get(5).lines).toEqual([{ cartLineId: 'garden-soup', itemId: 'garden-soup', quantity: 2 }, { cartLineId: 'iced-coffee', itemId: 'iced-coffee', quantity: 1 }]);
    expect(cartCount(store.get(5).lines)).toBe(3);
    store.setQuantity(5, 'garden-soup', 1);
    store.setQuantity(5, 'iced-coffee', 0);
    expect(store.get(5).lines).toEqual([{ cartLineId: 'garden-soup', itemId: 'garden-soup', quantity: 1 }]);
    store.remove(5, 'garden-soup');
    expect(store.get(5).lines).toEqual([]);
    expect(store.setQuantity(5, 'x', Number.NaN).lines).toEqual([]);
  });

  it('holds 1 to 20 per line: an increase at 20 is ignored and a larger quantity is kept at 20', () => {
    const { store } = fresh();
    store.setQuantity(2, 'fresh-lemonade', 5);
    store.add(2, 'fresh-lemonade');
    store.setQuantity(2, 'fresh-lemonade', 25);
    expect(store.get(2).lines).toEqual([{ cartLineId: 'fresh-lemonade', itemId: 'fresh-lemonade', quantity: 20 }]);
    store.add(2, 'fresh-lemonade');
    expect(store.get(2).lines[0].quantity).toBe(20);
  });

  it('keeps a separate cart per table', () => {
    const { store } = fresh();
    store.add(1, 'garden-soup');
    store.add(2, 'iced-coffee');
    expect(store.get(1).lines.map((l) => l.itemId)).toEqual(['garden-soup']);
    expect(store.get(2).lines.map((l) => l.itemId)).toEqual(['iced-coffee']);
    expect(store.get(3).lines).toEqual([]);
  });

  it('is kept across a reload, and ignores an unreadable stored cart', () => {
    const { storage, store } = fresh();
    store.add(4, 'chicken-burger');
    store.adoptVisit(4, 'visit-1');
    const reloaded = new CartStore(storage);
    expect(reloaded.get(4)).toMatchObject({ tableId: 4, visitId: 'visit-1', lines: [{ itemId: 'chicken-burger', quantity: 1 }] });
    storage.setItem(storageKey(6), '{"tableId":6,"lines":[{"itemId":"x","quantity":99}]}');
    storage.setItem(storageKey(7), 'not json');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(new CartStore(storage).get(6).lines).toEqual([]);
    expect(new CartStore(storage).get(7).lines).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('reuses the submission key until the submission finishes, keeping cart and key when unreachable', () => {
    const { store } = fresh();
    store.add(3, 'garden-soup');
    const key = store.beginSubmission(3);
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(store.beginSubmission(3)).toBe(key); // a retry after the server was unreachable
    expect(store.get(3).lines).toHaveLength(1);
    store.finishSubmission(3); // refused (for example ITEM_SOLD_OUT): only the key goes
    expect(store.get(3)).toMatchObject({ submissionKey: null, lines: [{ itemId: 'garden-soup', quantity: 1 }] });
    const second = store.beginSubmission(3);
    expect(second).not.toBe(key);
    store.finishSubmission(3, { visitId: 'v-9' }); // placed
    expect(store.get(3)).toMatchObject({ submissionKey: null, lines: [], visitId: 'v-9' });
    expect(newSubmissionKey()).not.toBe(newSubmissionKey());
  });

  it('leaves sold-out lines out of the total', () => {
    const items = new Map([
      ['garden-soup', { priceCents: 550, soldOut: false }],
      ['mushroom-risotto', { priceCents: 1400, soldOut: true }],
    ]);
    const lines = [{ itemId: 'garden-soup', quantity: 2 }, { itemId: 'mushroom-risotto', quantity: 1 }, { itemId: 'gone', quantity: 1 }];
    expect(cartTotalCents(lines, items)).toBe(1100);
  });

  it('resets for a closed table, shows the notice until it is dismissed, and notifies listeners', () => {
    const { store } = fresh();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(8, listener);
    store.add(8, 'garden-soup');
    store.adoptVisit(8, 'v-1');
    store.adoptVisit(8, 'v-2'); // keeps the visit it was built in
    expect(store.get(8).visitId).toBe('v-1');
    store.beginSubmission(8);
    store.resetForClosedTable(8);
    expect(store.get(8)).toEqual({ tableId: 8, visitId: null, lines: [], submissionKey: null, closedNotice: true });
    store.clear(8);
    expect(store.get(8).closedNotice).toBe(true);
    store.dismissClosedNotice(8);
    expect(store.get(8).closedNotice).toBe(false);
    expect(listener).toHaveBeenCalled();
    unsubscribe();
    const calls = listener.mock.calls.length;
    store.add(8, 'garden-soup');
    expect(listener.mock.calls.length).toBe(calls);
  });

  it('still works when the storage refuses to save', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => {},
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const store = new CartStore(broken);
    store.add(1, 'garden-soup');
    expect(store.get(1).lines).toEqual([{ cartLineId: 'garden-soup', itemId: 'garden-soup', quantity: 1 }]);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
