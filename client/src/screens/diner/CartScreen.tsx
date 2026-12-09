// The Cart screen (U2; US1.3 to US1.6; BR2.1 to BR2.12, BR4.x; contract C6): this phone's lines for this table,
// the stepper, sold-out lines, and Place order with every answer the server can give.
// v2 (U5; BR3.5, BR3.8, BR11.1): lines keyed by cart line, their options, the 12-line notice and the
// cart-add-notice gate before placing.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiSend } from '../../api/client.ts';
import { LINE_LIMIT_TEXT, LINE_LIMIT_TITLE, cartCount, getCartStore, useCart } from '../../cart/cartStore.ts';
import { cartAddNotice } from '../../slots/Slot.tsx';
import type { CartAddNotice } from '../../slots/slotRegistry.ts';
import { CartAddDialog } from './parts/CartAddDialog.tsx';
import type { ScreenProps } from '../../shell/DinerShell.tsx';
import { HeaderSlot } from '../../shell/ShellContext.tsx';
import { CartLine, PlaceOrderBar, PlacedPanel, SkeletonLines } from './parts/cartParts.tsx';
import { buildCartView, focusAfterRemoval, steppedQuantity } from './parts/cartView.ts';
import { Announcer, EmptyState, Notice } from './parts/common.tsx';
import type { Notice as NoticeData, Order } from './parts/ordersView.ts';
import {
  applyPlaceOutcome,
  cartLocked,
  lockedView,
  placeButtonText,
  placeOrderBody,
  placeOutcome,
  type CartStatus,
  type PlaceOutcome,
} from './parts/placeOrder.ts';
import { useMenu } from './parts/useMenu.tsx';
import './CartScreen.css';

type Status = CartStatus;

const NOTICE_ICON: Record<string, string> = { 'sold-out': '⊘', failed: '⚠️', refused: '⚠️' };

export default function CartScreen({ tableId = 0 }: ScreenProps) {
  const { load, items, retry } = useMenu();
  const cart = useCart(tableId);
  const [status, setStatus] = useState<Status>('idle');
  const [notice, setNotice] = useState<(NoticeData & { icon: string }) | null>(null);
  const [placedNumber, setPlacedNumber] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [gate, setGate] = useState<CartAddNotice | null>(null);
  /** Where focus goes after a line is removed: a cart line id, "browse", or nothing. */
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const placing = useRef(false);
  const listRef = useRef<HTMLUListElement>(null);
  const browseRef = useRef<HTMLAnchorElement>(null);
  const placedHeading = useRef<HTMLHeadingElement>(null);

  const ready = load.state === 'ok';
  const view = buildCartView(cart.lines, items);
  // BR2.8 (review fix): no edits while a send is unsettled; the lock is the cart store's submission key.
  const locked = cartLocked(cart);
  const shown = lockedView(status, locked);
  const lockedNow = () => cartLocked(getCartStore().get(tableId));
  const showPlaced = status === 'placed' && placedNumber !== null && cart.lines.length === 0;

  // BR2.7: the Order placed panel stays until the cart gains a line again.
  useEffect(() => {
    if (status === 'placed' && cart.lines.length > 0) {
      setStatus('idle');
      setPlacedNumber(null);
    }
  }, [status, cart.lines.length]);

  // BR2.7: focus goes to the "Order #<n>" heading once it shows.
  useEffect(() => {
    if (showPlaced) placedHeading.current?.focus();
  }, [showPlaced]);

  // BR2.1: after a removal, focus moves to the next line's stepper, or to "Browse the menu".
  useEffect(() => {
    if (focusTarget === null) return;
    if (focusTarget === 'browse') browseRef.current?.focus();
    else listRef.current?.querySelector<HTMLElement>(`[data-line="${CSS.escape(focusTarget)}"] button`)?.focus();
    setFocusTarget(null);
  }, [focusTarget]);

  const removeLine = (cartLineId: string) => {
    if (lockedNow()) return;
    const next = focusAfterRemoval(
      view.lines.map((line) => line.cartLineId),
      cartLineId,
    );
    cart.remove(cartLineId);
    setFocusTarget(next ?? 'browse');
  };

  const step = (cartLineId: string, quantity: number, delta: 1 | -1) => {
    if (lockedNow()) return;
    const next = steppedQuantity(quantity, delta);
    if (next === 0) removeLine(cartLineId);
    else cart.setQuantity(cartLineId, next);
  };

  // v2 (BR11.1): the cart-add-notice gate runs before placing too (empty in U5, so it never stops anything).
  const requestPlace = () => {
    if (placing.current) return;
    const notice = cartAddNotice(getCartStore().get(tableId).lines, { tableId, action: 'place' });
    if (notice) setGate(notice);
    else void place();
  };

  // BR2.6 to BR2.11: one request per press; presses while it is out do nothing. A locked cart can always be
  // resent as it is: the server either replays the order it placed under the key or refuses it.
  const place = async () => {
    if (placing.current || !ready || cart.lines.length === 0 || (!lockedNow() && !view.canPlace)) return;
    placing.current = true;
    setStatus('placing');
    setNotice(null);
    const key = cart.beginSubmission();
    const body = placeOrderBody(getCartStore().get(tableId), key);
    let outcome: PlaceOutcome;
    try {
      const order = await apiSend<Order>('POST', `/api/tables/${tableId}/orders`, body);
      outcome = placeOutcome({ ok: true, order });
    } catch (error) {
      if (!(error instanceof ApiError)) console.error('Placing the order failed:', error);
      outcome = placeOutcome({
        ok: false,
        error: error instanceof ApiError ? error : { status: 0, code: 'UNKNOWN', message: 'Something went wrong. Please try again.' },
      });
    } finally {
      placing.current = false;
    }
    applyPlaceOutcome(outcome, {
      finishSubmission: (order) => cart.finishSubmission(order),
      remove: (itemId) => cart.removeItem(itemId),
      resetForClosedTable: () => cart.resetForClosedTable(),
    });
    switch (outcome.kind) {
      case 'placed':
        setPlacedNumber(outcome.order.number);
        setStatus('placed');
        setAnnouncement(outcome.announcement);
        return;
      case 'failed':
        setNotice({ ...outcome.notice, icon: NOTICE_ICON.failed });
        setStatus('failed');
        return;
      case 'sold-out':
      case 'refused':
        setNotice({ ...outcome.notice, icon: NOTICE_ICON[outcome.kind] });
        setStatus('idle');
        return;
      case 'table-closed':
        setStatus('idle'); // the shell now shows "This table was closed"
        return;
    }
  };

  const hasLines = cart.lines.length > 0;

  return (
    <section className="u2-cart" data-testid="screen-cart" aria-label="Your cart" aria-busy={load.state === 'loading' && hasLines ? 'true' : undefined}>
      {showPlaced ? (
        <PlacedPanel ref={placedHeading} tableId={tableId} number={placedNumber ?? 0} />
      ) : (
        <>
          {notice && <Notice kind={notice.kind} icon={notice.icon} title={notice.title} text={notice.text} testId="cart-notice" />}

          {load.state === 'failed' && hasLines && (
            <Notice kind="error" icon="⚠️" title="We couldn't load the menu" text={load.message} testId="menu-load-failed">
              <button type="button" className="btn btn-secondary u2-retry" data-testid="retry-menu" onClick={retry}>
                Try again
              </button>
            </Notice>
          )}

          {!hasLines && (
            <EmptyState
              icon="🛒"
              title="Your cart is empty"
              text="Add something from the menu to get started."
              testId="cart-empty"
              action={
                <Link className="btn btn-secondary" to={`/table/${tableId}`} ref={browseRef} data-testid="browse-menu">
                  Browse the menu
                </Link>
              }
            />
          )}

          {hasLines && load.state === 'loading' && (
            <div data-testid="cart-loading">
              <p className="sr-only" role="status">
                Loading your cart…
              </p>
              <SkeletonLines count={Math.min(cart.lines.length, 4)} />
            </div>
          )}

          {hasLines && ready && (
            <>
              {view.atLineLimit && (
                <div className="notice notice-info u5-limit-notice" role="status" data-testid="line-limit-notice">
                  <span className="ico" aria-hidden="true">
                    ℹ️
                  </span>
                  <div>
                    <strong>{LINE_LIMIT_TITLE}</strong>
                    <p>{LINE_LIMIT_TEXT}</p>
                  </div>
                </div>
              )}
              {shown.hint && (
                <p className="u2-locked-hint" role="status" data-testid="cart-locked-hint">
                  <span aria-hidden="true">⏳</span> {shown.hint}
                </p>
              )}
              <ul className="u2-lines" aria-label="Cart items" ref={listRef} data-testid="cart-lines">
                {view.lines.map((line) => (
                  <CartLine
                    key={line.cartLineId}
                    line={line}
                    locked={locked}
                    onStep={(delta) => step(line.cartLineId, line.quantity, delta)}
                    onRemove={() => removeLine(line.cartLineId)}
                  />
                ))}
              </ul>
              <p className="u2-add-more">
                {locked ? (
                  <span className="u2-add-more-off" aria-disabled="true" data-testid="add-more">
                    + Add more from the menu
                  </span>
                ) : (
                  <Link to={`/table/${tableId}`} data-testid="add-more">
                    + Add more from the menu
                  </Link>
                )}
              </p>
            </>
          )}
        </>
      )}

      <Announcer text={announcement} testId="cart-announcer" />

      <HeaderSlot name="dock">
        {!showPlaced && (
          <PlaceOrderBar
            count={ready ? view.count : hasLines ? cartCount(cart.lines) : 0}
            totalCents={ready || !hasLines ? view.totalCents : null}
            label={placeButtonText(shown.status)}
            busy={shown.status === 'placing'}
            disabled={!ready || !hasLines || (!locked && !view.canPlace)}
            hint={locked ? null : ready || !hasLines ? view.hint : null}
            onPlace={requestPlace}
          />
        )}
      </HeaderSlot>

      {gate && (
        <CartAddDialog
          notice={gate}
          onConfirm={() => {
            setGate(null);
            void place();
          }}
          onCancel={() => setGate(null)}
        />
      )}
    </section>
  );
}
