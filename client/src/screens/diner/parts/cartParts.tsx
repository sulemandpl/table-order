// The Cart screen's parts (interaction-spec: CartLine, QuantityStepper, PlaceOrderBar, the Order placed panel).
// v2 (U5): test ids and focus use the cart line id (the item id for a dish added without options, so v1's ids
// still hold), and a line shows its options under the name (BR3.8).
import { forwardRef } from 'react';
import { Link } from 'react-router-dom';
import AllergyMark from '../../../slots/menu-card/10-u6-allergy-mark.tsx';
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
  const noteId = `limit-${line.cartLineId}`;
  return (
    <div className="stepper" role="group" aria-label={`Quantity of ${line.name}`} data-testid={`stepper-${line.cartLineId}`}>
      <button type="button" aria-label={`One less ${line.name}`} disabled={locked} data-testid={`minus-${line.cartLineId}`} onClick={() => onStep(-1)}>
        −
      </button>
      <output aria-live="polite" data-testid={`qty-${line.cartLineId}`}>
        {line.quantity}
      </output>
      <button
        type="button"
        aria-label={`One more ${line.name}`}
        disabled={locked || !line.canIncrease}
        aria-describedby={line.limitNote ? noteId : undefined}
        data-testid={`plus-${line.cartLineId}`}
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
    <li
      className={`line${line.soldOut ? ' soldout' : ''}${line.gone ? ' gone' : ''}`}
      data-testid={`line-${line.cartLineId}`}
      data-line={line.cartLineId}
      data-item={line.itemId}
      data-sold-out={line.soldOut ? 'true' : 'false'}
      data-gone={line.gone ? 'true' : 'false'}
    >
      <div className={`art ${line.categoryId}${line.soldOut ? ' u2-thumb-off' : ''}`} aria-hidden="true">
        {line.image}
      </div>
      <div className="info">
        <h3>{line.name}</h3>
        {line.options !== '' && (
          <div className="opts" data-testid={`line-opts-${line.cartLineId}`}>
            {line.options}
          </div>
        )}
        {line.soldOut ? (
          <>
            <span className="chip chip-soldout" data-testid={`line-state-${line.cartLineId}`}>
              <span className="ico" aria-hidden="true">
                ⊘
              </span>
              {/* U6 (BR13.9): a dish missing from the loaded menu is a special that ended. */}
              {line.gone ? 'No longer available' : 'Sold out'}
            </span>
            <div className="limit-note">Not in your total</div>
          </>
        ) : (
          <>
            {/* U6 (BR13.3): portions left of the running special, as the cart.html mockup. */}
            {line.specialLeft !== null && (
              <span className="chip chip-special u6-line-left" data-testid={`line-left-${line.cartLineId}`}>
                <span aria-hidden="true">★</span> {line.specialLeft} left
              </span>
            )}
            {/* U6 (BR12.1): "🛡 Contains …" on a line holding one of this phone's allergens. */}
            <AllergyMark item={{ id: line.cartLineId, allergens: line.allergens }} />
            <div className="each num">{money(line.priceCents)} each</div>
            {line.limitNote && (
              <div className="limit-note" id={`limit-${line.cartLineId}`}>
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
          data-testid={`remove-${line.cartLineId}`}
          onClick={onRemove}
        >
          Remove
        </button>
      ) : (
        <QuantityStepper line={line} locked={locked} onStep={onStep} />
      )}
      <div className="sub" data-testid={`line-total-${line.cartLineId}`}>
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
          {/* v2 mockup cart "empty": the count shows even at "0 items". */}
          <span className="num u2-count" data-testid="cart-items">
            {' '}
            · {itemsLabel(count)}
          </span>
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
