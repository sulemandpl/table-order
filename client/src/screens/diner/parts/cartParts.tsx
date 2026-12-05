// The Cart screen's parts (interaction-spec: CartLine, QuantityStepper, PlaceOrderBar, the Order placed panel).
import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import type { CartLineView } from './cartView.ts';
import { itemsLabel, money } from './format.ts';

/** BR2.1: − and + around the quantity; + is disabled at 20 with the reason. */
export function QuantityStepper({
  line,
  locked = false,
  onStep,
}: {
  line: CartLineView;
  /** BR2.8: an order being sent can't change. */
  locked?: boolean;
  onStep: (delta: 1 | -1) => void;
}) {
  const noteId = `limit-${line.itemId}`;
  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${line.name}`} data-testid={`stepper-${line.itemId}`}>
      <button type="button" aria-label={`One less ${line.name}`} disabled={locked} data-testid={`minus-${line.itemId}`} onClick={() => onStep(-1)}>
        −
      </button>
      <output aria-live="polite" data-testid={`qty-${line.itemId}`}>
        {line.quantity}
      </output>
      <button
        type="button"
        aria-label={`One more ${line.name}`}
        disabled={locked || !line.canIncrease}
        aria-describedby={line.limitNote ? noteId : undefined}
        data-testid={`plus-${line.itemId}`}
        onClick={() => onStep(1)}
      >
        +
      </button>
    </div>
  );
}

/** BR2.1, BR2.5: one cart line; a sold-out line shows "Sold out", "Not in your total" and only "Remove". */
export function CartLine({
  line,
  locked = false,
  onStep,
  onRemove,
}: {
  line: CartLineView;
  /** BR2.8: an order being sent can't change. */
  locked?: boolean;
  onStep: (delta: 1 | -1) => void;
  onRemove: () => void;
}) {
  return (
    <li className={`line${line.soldOut ? ' soldout' : ''}`} data-testid={`line-${line.itemId}`} data-line={line.itemId} data-sold-out={line.soldOut ? 'true' : 'false'}>
      <div className={`thumb${line.soldOut ? ' u2-thumb-off' : ''}`} aria-hidden="true">
        {line.image}
      </div>
      <div className="info">
        <h3>{line.name}</h3>
        {line.soldOut ? (
          <>
            <span className="chip chip-soldout">
              <span className="ico" aria-hidden="true">
                ⊘
              </span>
              Sold out
            </span>
            <div className="limit-note">Not in your total</div>
          </>
        ) : (
          <>
            <div className="each num">{money(line.priceCents)} each</div>
            {line.limitNote && (
              <div className="limit-note" id={`limit-${line.itemId}`}>
                {line.limitNote}
              </div>
            )}
          </>
        )}
      </div>
      {line.soldOut ? (
        <button
          className="remove"
          type="button"
          aria-label={`Remove ${line.name}`}
          disabled={locked}
          data-testid={`remove-${line.itemId}`}
          onClick={onRemove}
        >
          Remove
        </button>
      ) : (
        <QuantityStepper line={line} locked={locked} onStep={onStep} />
      )}
      <div className="sub" data-testid={`line-total-${line.itemId}`}>
        {line.soldOut && <span className="sr-only">was </span>}
        {money(line.lineTotalCents)}
      </div>
    </li>
  );
}

export function SkeletonLines({ count = 3 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="line" aria-hidden="true">
          <div className="thumb skel" />
          <div className="info">
            <div className="skel" style={{ height: 15, width: '70%' }} />
            <div className="skel" style={{ height: 12, width: '40%', marginTop: 6 }} />
          </div>
          <div className="skel u2-skel-stepper" />
          <div className="sub">
            <div className="skel" style={{ height: 16, width: 52, marginLeft: 'auto' }} />
          </div>
        </div>
      ))}
    </>
  );
}

/** BR2.2, BR2.3, BR2.6, BR2.8: "Total · N items", the total, and "Place order" / "Placing…" / "Try again". */
export function PlaceOrderBar({
  count,
  totalCents,
  label,
  busy,
  disabled,
  hint,
  onPlace,
}: {
  count: number;
  /** null while the menu (and so the prices) is not loaded. */
  totalCents: number | null;
  label: string;
  busy: boolean;
  disabled: boolean;
  hint: string | null;
  onPlace: () => void;
}) {
  return (
    <div className="place-bar" data-testid="place-bar">
      <div className="total-row">
        <span>
          Total
          {count > 0 && (
            <span className="num u2-count" data-testid="cart-items">
              {' '}
              · {itemsLabel(count)}
            </span>
          )}
        </span>
        {totalCents === null ? (
          <span className="skel u2-skel-total" aria-hidden="true" />
        ) : (
          <strong aria-live="polite" data-testid="cart-total">
            {money(totalCents)}
          </strong>
        )}
      </div>
      <button
        className="btn btn-primary btn-block"
        type="button"
        disabled={disabled || busy}
        aria-busy={busy ? 'true' : undefined}
        aria-describedby={hint ? 'place-hint' : undefined}
        data-testid="place-order"
        onClick={onPlace}
      >
        {busy && <span aria-hidden="true">⏳</span>}
        {label}
      </button>
      {hint && (
        <p className="hint" id="place-hint" data-testid="place-hint">
          {hint}
        </p>
      )}
    </div>
  );
}

/** BR2.7: "Order placed", "Order #<n>", "See My orders" and "Back to the menu". */
export const PlacedPanel = forwardRef<HTMLHeadingElement, { tableId: number; number: number }>(function PlacedPanel({ tableId, number }, ref) {
  return (
    <div className="empty u2-placed" role="status" data-testid="order-placed">
      <div className="art u2-placed-art" aria-hidden="true">
        ✅
      </div>
      <p className="u2-placed-kicker">Order placed</p>
      <h2 className="num u2-placed-number" tabIndex={-1} ref={ref} data-testid="placed-number">
        Order #{number}
      </h2>
      <p>The kitchen has your order. Follow its status under My orders.</p>
      <div className="u2-placed-actions">
        <Link className="btn btn-primary" to={`/table/${tableId}/orders`} data-testid="see-my-orders">
          See My orders
        </Link>
        <Link className="btn btn-secondary" to={`/table/${tableId}`} data-testid="back-to-menu">
          Back to the menu
        </Link>
      </div>
    </div>
  );
});
