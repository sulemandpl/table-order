// Every answer to "Place order" (BR2.6 to BR2.11; US1.5, US1.6), against U1's real cart store in memory.
import { describe, expect, it } from 'vitest';
import { CartStore, createMemoryStorage } from '../../client/src/cart/cartStore.ts';
import {
  LOCKED_HINT,
  NOT_PLACED_TITLE,
  UNREACHABLE_TEXT,
  applyPlaceOutcome,
  cartLocked,
  lockedView,
  placeButtonText,
  placeOrderBody,
  placeOutcome,
  type CartActions,
} from '../../client/src/screens/diner/parts/placeOrder.ts';
import { order } from './fixtures.ts';

const TABLE = 5;

function cartWith(lines: Array<[string, number]>) {
  const store = new CartStore(createMemoryStorage());
  for (const [itemId, quantity] of lines) {
    store.add(TABLE, itemId);
    store.setQuantity(TABLE, itemId, quantity);
  }
  const actions: CartActions = {
    finishSubmission: (placed) => store.finishSubmission(TABLE, placed),
    remove: (itemId) => store.remove(TABLE, itemId),
    resetForClosedTable: () => store.resetForClosedTable(TABLE),
  };
  return { store, actions, state: () => store.get(TABLE) };
}

const apiError = (status: number, code: string, message: string, details?: Record<string, unknown>) => ({ ok: false as const, error: { status, code, message, details } });

describe('Placing an order', () => {
  it('201: shows the order, empties the cart, clears the key and keeps the visit (BR2.7)', () => {
    const cart = cartWith([['margherita-pizza', 1], ['fresh-lemonade', 2]]);
    const key = cart.store.beginSubmission(TABLE);
    const body = placeOrderBody(cart.state(), key);
    expect(body).toEqual({
      visitId: null,
      idempotencyKey: key,
      lines: [{ itemId: 'margherita-pizza', quantity: 1 }, { itemId: 'fresh-lemonade', quantity: 2 }],
    });

    const outcome = placeOutcome({ ok: true, order: order(15, 'PENDING', { visitId: 'v-9' }) });
    expect(outcome).toMatchObject({ kind: 'placed', announcement: 'Order placed. Order #15.' });
    applyPlaceOutcome(outcome, cart.actions);
    expect(cart.state()).toMatchObject({ lines: [], submissionKey: null, visitId: 'v-9' });
  });

  it('200 for a replayed key is handled like a new order (BR2.6, BR2.7)', () => {
    const cart = cartWith([['iced-coffee', 2]]);
    cart.store.beginSubmission(TABLE);
    const outcome = placeOutcome({ ok: true, order: order(16, 'PREPARING') });
    expect(outcome.kind).toBe('placed');
    applyPlaceOutcome(outcome, cart.actions);
    expect(cart.state().lines).toEqual([]);
  });

  it('ITEM_SOLD_OUT names the item, takes out only its line and places nothing (BR2.9)', () => {
    const cart = cartWith([['tomato-bruschetta', 1], ['mushroom-risotto', 1], ['fresh-lemonade', 2]]);
    const key = cart.store.beginSubmission(TABLE);
    const outcome = placeOutcome(
      apiError(409, 'ITEM_SOLD_OUT', 'Mushroom Risotto just sold out.', { soldOutItems: [{ itemId: 'mushroom-risotto', name: 'Mushroom Risotto' }] }),
    );
    expect(outcome).toEqual({
      kind: 'sold-out',
      itemIds: ['mushroom-risotto'],
      notice: {
        kind: 'error',
        title: 'Mushroom Risotto just sold out',
        text: 'We took it out of your cart. Nothing was placed yet: check your cart and press Place order again.',
      },
    });
    applyPlaceOutcome(outcome, cart.actions);
    expect(cart.state().lines.map((l) => l.itemId)).toEqual(['tomato-bruschetta', 'fresh-lemonade']);
    expect(cart.state().submissionKey).toBeNull();
    expect(cart.store.beginSubmission(TABLE)).not.toBe(key); // the next press is a new submission

    const two = placeOutcome(
      apiError(409, 'ITEM_SOLD_OUT', 'x', { soldOutItems: [{ itemId: 'a', name: 'Garden Soup' }, { itemId: 'b', name: 'Iced Coffee' }] }),
    );
    expect(two).toMatchObject({ notice: { title: 'Garden Soup and Iced Coffee just sold out' } });
  });

  it('TABLE_CLOSED resets the phone as the shell does (BR2.10)', () => {
    const cart = cartWith([['garden-soup', 1]]);
    cart.store.beginSubmission(TABLE);
    const outcome = placeOutcome(apiError(409, 'TABLE_CLOSED', 'This table was closed.', { currentVisitId: null }));
    expect(outcome).toEqual({ kind: 'table-closed' });
    applyPlaceOutcome(outcome, cart.actions);
    expect(cart.state()).toMatchObject({ lines: [], submissionKey: null, closedNotice: true });
  });

  it('no answer keeps the cart and the key, and says "Your order wasn\'t placed" (BR2.8)', () => {
    const cart = cartWith([['garden-soup', 1]]);
    const key = cart.store.beginSubmission(TABLE);
    const outcome = placeOutcome(apiError(0, 'NETWORK_ERROR', "We couldn't reach the server."));
    expect(outcome).toEqual({ kind: 'failed', notice: { kind: 'error', title: NOT_PLACED_TITLE, text: UNREACHABLE_TEXT } });
    expect(UNREACHABLE_TEXT).toBe("We couldn't reach the kitchen. Your cart is kept: check your connection and try again.");
    applyPlaceOutcome(outcome, cart.actions);
    expect(cart.state()).toMatchObject({ lines: [{ itemId: 'garden-soup', quantity: 1 }], submissionKey: key });
    expect(placeOutcome(apiError(0, 'TIMEOUT', 'too slow')).kind).toBe('failed');
  });

  it('a 500 is handled like no answer (BR2.8)', () => {
    expect(placeOutcome(apiError(500, 'INTERNAL_ERROR', 'Something went wrong.'))).toMatchObject({
      kind: 'failed',
      notice: { title: "Your order wasn't placed", text: UNREACHABLE_TEXT },
    });
  });

  it("any other refusal keeps the cart, shows the server's sentence and unlocks the cart (BR2.11)", () => {
    const cart = cartWith([['garden-soup', 1]]);
    cart.store.beginSubmission(TABLE);
    const outcome = placeOutcome(apiError(404, 'ITEM_NOT_FOUND', 'One of the items is no longer on the menu.'));
    expect(outcome).toEqual({
      kind: 'refused',
      notice: { kind: 'error', title: "Your order wasn't placed", text: 'One of the items is no longer on the menu.' },
    });
    applyPlaceOutcome(outcome, cart.actions);
    // v2 (U5, C2): a cart line carries its cartLineId (the item id for a dish without options)
    expect(cart.state().lines).toEqual([{ cartLineId: 'garden-soup', itemId: 'garden-soup', quantity: 1 }]);
    expect(cart.state().submissionKey).toBeNull(); // a definite refusal settles the send, so the cart unlocks
  });

  it('the cart is locked from "Place order" until the send settles, and stays locked after no answer or a 500 (BR2.8)', () => {
    const cart = cartWith([['garden-soup', 1], ['iced-coffee', 2]]);
    expect(cartLocked(cart.state())).toBe(false);
    expect(lockedView('idle', false)).toEqual({ status: 'idle', hint: null });

    // pressed: locked while "Placing…" is out, with no hint (the button says why)
    const key = cart.store.beginSubmission(TABLE);
    expect(cartLocked(cart.state())).toBe(true);
    expect(lockedView('placing', true)).toEqual({ status: 'placing', hint: null });

    // no answer, then a 500: still locked, "Try again" with the hint; the lines and the key are the ones sent
    for (const failure of [apiError(0, 'NETWORK_ERROR', 'down'), apiError(503, 'UNAVAILABLE', 'busy')]) {
      applyPlaceOutcome(placeOutcome(failure), cart.actions);
      expect(cartLocked(cart.state())).toBe(true);
      expect(lockedView('failed', true)).toEqual({ status: 'failed', hint: LOCKED_HINT });
      expect(placeOrderBody(cart.state(), cart.store.beginSubmission(TABLE))).toEqual({
        visitId: null,
        idempotencyKey: key,
        lines: [{ itemId: 'garden-soup', quantity: 1 }, { itemId: 'iced-coffee', quantity: 2 }],
      });
    }
    expect(LOCKED_HINT).toBe('Your order is being sent. You can change it once it goes through or is refused.');
    // after a reload the screen starts at idle, but the kept key still locks it and offers "Try again"
    expect(lockedView('idle', true)).toEqual({ status: 'failed', hint: LOCKED_HINT });

    // the send settles: placed empties and unlocks
    applyPlaceOutcome(placeOutcome({ ok: true, order: order(31) }), cart.actions);
    expect(cartLocked(cart.state())).toBe(false);
    expect(lockedView('failed', false)).toEqual({ status: 'idle', hint: null });
  });

  it('every definite refusal unlocks the cart; no answer and a 500 do not (BR2.8 to BR2.11)', () => {
    const settles: Array<[ReturnType<typeof apiError>, boolean]> = [
      [apiError(409, 'ITEM_SOLD_OUT', 'x', { soldOutItems: [{ itemId: 'garden-soup', name: 'Garden Soup' }] }), true],
      [apiError(409, 'TABLE_CLOSED', 'closed'), true],
      [apiError(400, 'VALIDATION_ERROR', 'Each item can be ordered at most 20 times.'), true],
      [apiError(0, 'NETWORK_ERROR', 'down'), false],
      [apiError(500, 'INTERNAL_ERROR', 'oops'), false],
    ];
    for (const [answer, unlocks] of settles) {
      const cart = cartWith([['garden-soup', 1], ['iced-coffee', 1]]);
      cart.store.beginSubmission(TABLE);
      applyPlaceOutcome(placeOutcome(answer), cart.actions);
      expect(cartLocked(cart.state()), answer.error.code).toBe(!unlocks);
    }
  });

  it('"Try again" resends with the same key, which is cleared once the order is placed (BR2.6)', () => {
    const cart = cartWith([['iced-coffee', 1]]);
    const first = cart.store.beginSubmission(TABLE);
    applyPlaceOutcome(placeOutcome(apiError(0, 'NETWORK_ERROR', 'down')), cart.actions);
    expect(placeButtonText('failed')).toBe('Try again');
    const retry = cart.store.beginSubmission(TABLE);
    expect(retry).toBe(first);
    expect(placeOrderBody(cart.state(), retry).idempotencyKey).toBe(first);
    applyPlaceOutcome(placeOutcome({ ok: true, order: order(20) }), cart.actions);
    expect(cart.state().submissionKey).toBeNull();
    expect(placeButtonText('placing')).toBe('Placing…');
    expect(placeButtonText('idle')).toBe('Place order');
  });
});
