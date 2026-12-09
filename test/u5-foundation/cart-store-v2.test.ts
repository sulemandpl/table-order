// U5 cart store v2 (C2; BR3.4, BR3.5, BR3.9, BR3.2; US3.1, US3.2): lines keyed by cartLineId with choiceIds,
// the 12-line and 20-per-line limits, v1 carts read and given ids, and totals with options.
import { describe, expect, it } from 'vitest';
import {
  CartStore,
  MAX_LINES,
  cartTotalCents,
  closedVisitKey,
  createMemoryStorage,
  readStoredCart,
  storageKey,
} from '../../client/src/cart/cartStore.ts';
import { placeOrderBody } from '../../client/src/screens/diner/parts/placeOrder.ts';
import { buildCartView } from '../../client/src/screens/diner/parts/cartView.ts';
import { quantities } from '../../client/src/screens/diner/parts/menuView.ts';
import { burger, lemonade, soup } from './client-fixtures.ts';

const fresh = () => {
  const storage = createMemoryStorage();
  return { storage, store: new CartStore(storage) };
};

describe('Cart store v2', () => {
  it('BR3.4: a dish without options adds to its own line (id = item id); each options sheet adds a new line', () => {
    const { store } = fresh();
    store.addLine(5, 'garden-soup');
    store.addLine(5, 'garden-soup');
    const a = store.addLine(5, 'chicken-burger', ['spice-mild'], 1);
    const b = store.addLine(5, 'chicken-burger', ['spice-hot', 'no-onions'], 1);
    expect(a.added && b.added).toBe(true);
    const lines = store.get(5).lines;
    expect(lines).toHaveLength(3);
    expect(lines[0]).toEqual({ cartLineId: 'garden-soup', itemId: 'garden-soup', quantity: 2 });
    expect(lines[1].cartLineId).not.toBe(lines[2].cartLineId);
    expect(lines[1].cartLineId).not.toBe('chicken-burger');
    expect(lines[2].choiceIds).toEqual(['spice-hot', 'no-onions']);
    expect(quantities(lines).get('chicken-burger')).toBe(2);
  });

  it('BR3.5: a 13th line is refused with the reason; a dish already in the cart can still be raised', () => {
    const { store } = fresh();
    store.addLine(5, 'garden-soup');
    for (let i = 1; i < MAX_LINES; i += 1) expect(store.addLine(5, 'chicken-burger', ['spice-mild']).added).toBe(true);
    expect(store.get(5).lines).toHaveLength(12);
    const refused = store.addLine(5, 'chicken-burger', ['spice-hot']);
    expect(refused).toMatchObject({ added: false, reason: 'line-limit' });
    expect(store.addLine(5, 'fresh-lemonade')).toMatchObject({ added: false, reason: 'line-limit' });
    expect(store.addLine(5, 'garden-soup')).toMatchObject({ added: true });
    expect(store.get(5).lines[0].quantity).toBe(2);
    expect(buildCartView(store.get(5).lines, new Map()).atLineLimit).toBe(true);
  });

  it('holds 1 to 20 per line: the sheet quantity is kept within range and a full line refuses one more', () => {
    const { store } = fresh();
    const big = store.addLine(5, 'chicken-burger', ['spice-mild'], 50);
    expect(big.state.lines[0].quantity).toBe(20);
    store.addLine(5, 'garden-soup', undefined, 20);
    expect(store.addLine(5, 'garden-soup')).toMatchObject({ added: false, reason: 'quantity-limit' });
    const id = store.get(5).lines[0].cartLineId;
    store.setQuantity(5, id, 3);
    expect(store.get(5).lines[0].quantity).toBe(3);
    store.setQuantity(5, id, 0);
    expect(store.get(5).lines.map((l) => l.itemId)).toEqual(['garden-soup']);
  });

  it('BR3.9: a v1 cart is read and given ids; a duplicate id gets a new one; a broken line makes it unreadable', () => {
    const v1 = { tableId: 5, visitId: 'v-1', lines: [{ itemId: 'garden-soup', quantity: 2 }, { itemId: 'garden-soup', quantity: 1 }], submissionKey: null, closedNotice: false };
    const read = readStoredCart(v1, 5)!;
    expect(read.lines[0]).toEqual({ cartLineId: 'garden-soup', itemId: 'garden-soup', quantity: 2 });
    expect(read.lines[1].cartLineId).not.toBe('garden-soup');
    expect(readStoredCart(v1, 6)).toBeNull();
    expect(readStoredCart({ ...v1, lines: [{ itemId: 'x', quantity: 0 }] }, 5)).toBeNull();
    expect(readStoredCart({ ...v1, lines: [{ itemId: 'x', quantity: 1, choiceIds: [3] }] }, 5)).toBeNull();
    expect(readStoredCart('nope', 5)).toBeNull();

    const storage = createMemoryStorage();
    storage.setItem(storageKey(5), JSON.stringify(v1));
    const store = new CartStore(storage);
    expect(store.get(5).lines).toHaveLength(2);
    store.setQuantity(5, 'garden-soup', 4); // v1 callers pass the item id
    expect(store.get(5).lines[0].quantity).toBe(4);
  });

  it('BR3.2: the total prices each line with its options; a line without choices uses the defaults; sold out is left out', () => {
    const items = new Map([
      [burger.id, burger],
      [lemonade.id, lemonade],
      [soup.id, { ...soup, soldOut: true }],
    ]);
    const lines = [
      { itemId: 'chicken-burger', quantity: 2, choiceIds: ['spice-hot', 'extra-cheese', 'add-bacon'] },
      { itemId: 'fresh-lemonade', quantity: 1, choiceIds: ['size-large'] },
      { itemId: 'fresh-lemonade', quantity: 1 },
      { itemId: 'garden-soup', quantity: 3 },
      { itemId: 'gone', quantity: 1 },
    ];
    expect(cartTotalCents(lines, items)).toBe(2 * 1700 + 500 + 400);
    const view = buildCartView(lines, items);
    expect(view.lines[0]).toMatchObject({ options: 'Hot · Extra cheese · Add bacon', priceCents: 1700, lineTotalCents: 3400 });
    expect(view.lines[2].options).toBe('Regular');
    expect(view.lines[3].soldOut).toBe(true);
    expect(view.count).toBe(4);
  });

  it('removeItem takes every line of a dish out (BR2.9); remove takes one line', () => {
    const { store } = fresh();
    store.addLine(5, 'chicken-burger', ['spice-mild']);
    store.addLine(5, 'chicken-burger', ['spice-hot']);
    store.addLine(5, 'garden-soup');
    const second = store.get(5).lines[1].cartLineId;
    store.remove(5, second);
    expect(store.get(5).lines).toHaveLength(2);
    store.removeItem(5, 'chicken-burger');
    expect(store.get(5).lines.map((l) => l.cartLineId)).toEqual(['garden-soup']);
  });

  it('Place order sends choiceIds only for lines that have them; a closed table keeps the closed visit for after-close', () => {
    const { store, storage } = fresh();
    store.adoptVisit(5, 'v-9');
    store.addLine(5, 'garden-soup');
    store.addLine(5, 'chicken-burger', ['spice-hot']);
    const body = placeOrderBody(store.get(5), 'k');
    expect(body.lines).toEqual([
      { itemId: 'garden-soup', quantity: 1 },
      { itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice-hot'] },
    ]);
    expect(store.closedVisitId(5)).toBeNull();
    store.resetForClosedTable(5);
    expect(store.closedVisitId(5)).toBe('v-9');
    expect(storage.getItem(closedVisitKey(5))).toBe('v-9');
    expect(store.get(5).lines).toEqual([]);
  });
});
