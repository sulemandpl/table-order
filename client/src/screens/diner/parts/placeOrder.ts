// Placing the cart (BR2.6 to BR2.11): the request body, and every answer of POST /api/tables/:id/orders
// turned into what the Cart does next. Plain functions, so every answer is tested without a server.
import type { CartLine } from '../../../cart/cartStore.ts';
import { joinNames } from './format.ts';
import type { ApiErrorLike, Notice, Order } from './ordersView.ts';

export const NOT_PLACED_TITLE = "Your order wasn't placed";
export const UNREACHABLE_TEXT = "We couldn't reach the kitchen. Your cart is kept: check your connection and try again.";
export const SOLD_OUT_TEXT = 'We took it out of your cart. Nothing was placed yet: check your cart and press Place order again.';
export const SOLD_OUT_TEXT_MANY = 'We took them out of your cart. Nothing was placed yet: check your cart and press Place order again.';
export const LOCKED_HINT = 'Your order is being sent. You can change it once it goes through or is refused.';

/**
 * BR2.8 (review fix): the cart is locked while a submission is unsettled, that is while the cart store holds a
 * submission key. The key is set when "Place order" is pressed and kept after no answer or a 500, because the
 * server may already have placed the order under it and replays that order for the same key; an edit made then
 * would be silently dropped. It is cleared only when the send settles: placed, sold out, another refusal, or the
 * table closed. The key lives in U1's cart store, so the Menu's "+ Add" sees the same lock, across a reload too.
 */
export function cartLocked(cart: { submissionKey: string | null }): boolean {
  return cart.submissionKey !== null;
}

export type CartStatus = 'idle' | 'placing' | 'failed' | 'placed';

/**
 * What the Cart shows for its status and the lock. A locked cart that is not placing offers "Try again" with the
 * hint (also after a reload, when the screen's own status starts again at idle); an unlocked cart never offers
 * "Try again", since there is no unsettled send to retry.
 */
export function lockedView(status: CartStatus, locked: boolean): { status: CartStatus; hint: string | null } {
  if (status === 'placing') return { status, hint: null };
  if (!locked) return { status: status === 'failed' ? 'idle' : status, hint: null };
  return { status: 'failed', hint: LOCKED_HINT };
}

export interface PlaceOrderBody {
  visitId: string | null;
  idempotencyKey: string;
  lines: Array<{ itemId: string; quantity: number; choiceIds?: string[] }>;
}

/**
 * BR2.6: the whole cart, with the visit the phone saw and the submission's key. v2 (C11; BR3.1): a line from the
 * options sheet sends its choiceIds; a plain line sends none, so the server fills the defaults.
 */
export function placeOrderBody(cart: { visitId: string | null; lines: Array<Pick<CartLine, 'itemId' | 'quantity' | 'choiceIds'>> }, key: string): PlaceOrderBody {
  return {
    visitId: cart.visitId,
    idempotencyKey: key,
    lines: cart.lines.map(({ itemId, quantity, choiceIds }) => (choiceIds === undefined ? { itemId, quantity } : { itemId, quantity, choiceIds: [...choiceIds] })),
  };
}

export type PlaceOutcome =
  /** BR2.7: 201, or 200 for a replayed key. */
  | { kind: 'placed'; order: Order; announcement: string }
  /** BR2.9: nothing placed; these lines are taken out and the key cleared. */
  | { kind: 'sold-out'; itemIds: string[]; notice: Notice }
  /** BR2.10: the shell's closed-table reset. */
  | { kind: 'table-closed' }
  /** BR2.8: no answer or a server failure; the cart and the key are kept for "Try again". */
  | { kind: 'failed'; notice: Notice }
  /** BR2.11: any other refusal; the cart is kept and the server's sentence shown. */
  | { kind: 'refused'; notice: Notice };

export function placeOutcome(result: { ok: true; order: Order } | { ok: false; error: ApiErrorLike }): PlaceOutcome {
  if (result.ok) {
    const { order } = result;
    return { kind: 'placed', order, announcement: `Order placed. Order #${order.number}.` };
  }
  const { error } = result;
  if (error.code === 'ITEM_SOLD_OUT') {
    const raw = Array.isArray(error.details?.soldOutItems) ? (error.details.soldOutItems as unknown[]) : [];
    const items = raw.filter(
      (entry): entry is { itemId: string; name?: unknown } =>
        Boolean(entry) && typeof (entry as { itemId?: unknown }).itemId === 'string',
    );
    const names = items.map((item) => (typeof item.name === 'string' ? item.name : item.itemId));
    return {
      kind: 'sold-out',
      itemIds: items.map((item) => item.itemId),
      notice: {
        kind: 'error',
        title: names.length > 0 ? `${joinNames(names)} just sold out` : 'An item just sold out',
        text: names.length > 1 ? SOLD_OUT_TEXT_MANY : SOLD_OUT_TEXT,
      },
    };
  }
  if (error.code === 'TABLE_CLOSED') return { kind: 'table-closed' };
  if (error.status === 0 || error.status >= 500) {
    return { kind: 'failed', notice: { kind: 'error', title: NOT_PLACED_TITLE, text: UNREACHABLE_TEXT } };
  }
  return { kind: 'refused', notice: { kind: 'error', title: NOT_PLACED_TITLE, text: error.message } };
}

/** The cart store actions an outcome needs (U1's useCart / CartStore, bound to one table). */
export interface CartActions {
  finishSubmission(order?: { visitId: string }): unknown;
  /** Takes every line of the dish out (v2: the Cart binds it to removeItem, as a dish may be on several lines). */
  remove(itemId: string): unknown;
  resetForClosedTable(): unknown;
}

/**
 * Applies an outcome to the cart store:
 * placed -> empty the cart, clear the key, keep the order's visit;
 * sold out -> take out the sold-out lines and clear the key (nothing was stored under it);
 * table closed -> the closed-table reset;
 * failed -> nothing, so the cart stays locked and "Try again" resends the same lines with the same key;
 * refused -> the lines stay (BR2.11) and the key is cleared: nothing was stored under it, so the cart unlocks.
 */
export function applyPlaceOutcome(outcome: PlaceOutcome, cart: CartActions): void {
  switch (outcome.kind) {
    case 'placed':
      cart.finishSubmission({ visitId: outcome.order.visitId });
      return;
    case 'sold-out':
      for (const itemId of outcome.itemIds) cart.remove(itemId);
      cart.finishSubmission();
      return;
    case 'table-closed':
      cart.resetForClosedTable();
      return;
    case 'refused':
      cart.finishSubmission();
      return;
    case 'failed':
      return;
  }
}

/** The Place order button's words for a cart screen status. */
export function placeButtonText(status: CartStatus): string {
  if (status === 'placing') return 'Placing…';
  if (status === 'failed') return 'Try again';
  return 'Place order';
}
