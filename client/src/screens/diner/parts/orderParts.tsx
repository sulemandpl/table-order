// The My orders screen's parts (interaction-spec: StatusChip, OrderCard).
// v2 (U5; BR3.8, BR3.11): each line's options, removed lines struck through at $0.00, swapped-away lines hidden,
// and the my-orders-line slot.
import { LineOptions, RemovedNote } from '../../../orders/LineDetails.tsx';
import { isStruck, lineKey, shownTotalCents, visibleLines } from '../../../orders/lineView.ts';
import { Slot } from '../../../slots/Slot.tsx';
import { money, timeAgo } from './format.ts';
import { canCancel, statusView, type Order, type OrderStatus } from './ordersView.ts';

/** A status as an icon plus a word, never colour alone. */
export function StatusChip({ status, testId }: { status: OrderStatus; testId?: string }) {
  const view = statusView(status);
  return (
    <span className={`chip ${view.chipClass}`} data-testid={testId}>
      <span className="ico" aria-hidden="true">
        {view.icon}
      </span>
      {view.word}
    </span>
  );
}

/** BR3.1, BR3.4: one order: number, time ago, chip, progress, lines, subtotal and "Cancel order" while Pending. */
export function OrderCard({
  order,
  now,
  cancelling,
  cancelDisabled,
  onCancel,
}: {
  order: Order;
  now: number;
  cancelling: boolean;
  cancelDisabled: boolean;
  onCancel: (number: number) => void;
}) {
  const view = statusView(order.status);
  const headingId = `order-h-${order.number}`;
  const cancelled = order.status === 'CANCELLED';
  const ago = timeAgo(order.placedAt, now);
  return (
    <article
      className={`order u2-order${cancelled ? ' cancelled' : ''}`}
      aria-labelledby={headingId}
      data-testid={`order-${order.number}`}
      data-status={order.status}
    >
      <div className="top">
        <div>
          <h3 id={headingId} className="num" tabIndex={-1}>
            Order #{order.number}
          </h3>
          {ago && <div className="when">Placed {ago}</div>}
        </div>
        <StatusChip status={order.status} testId={`status-${order.number}`} />
      </div>
      {view.progress > 0 && (
        <div className="progress" style={{ color: view.colorVar }} aria-hidden="true" data-testid={`progress-${order.number}`}>
          {[1, 2, 3].map((step) => (
            <span key={step} className={step <= view.progress ? 'on' : undefined} />
          ))}
        </div>
      )}
      <ul>
        {visibleLines(order.lines).map((line, index) => (
          <li
            key={lineKey(line, index)}
            className={isStruck(line) ? 'removed' : undefined}
            data-testid={`order-line-${order.number}-${lineKey(line, index)}`}
            data-state={line.state ?? 'active'}
          >
            <div className="l">
              <span>
                <span className="q">{line.quantity} ×</span>
                {line.itemName}
                <RemovedNote line={line} />
              </span>
              <span className="num">{money(shownTotalCents(line))}</span>
            </div>
            <LineOptions line={line} />
            <Slot name="my-orders-line" tableId={order.tableId} order={order} line={line} />
          </li>
        ))}
      </ul>
      {!cancelled && (
        <div className="foot">
          <span className="num u2-subtotal">{money(order.subtotalCents)}</span>
          {canCancel(order) ? (
            <button
              className="cancel-btn"
              type="button"
              aria-label={`Cancel order #${order.number}`}
              aria-busy={cancelling ? 'true' : undefined}
              disabled={cancelling || cancelDisabled}
              data-testid={`cancel-${order.number}`}
              onClick={() => onCancel(order.number)}
            >
              {cancelling ? 'Cancelling…' : 'Cancel order'}
            </button>
          ) : (
            <span className="u2-foot-note">{view.footNote}</span>
          )}
        </div>
      )}
    </article>
  );
}

export function SkeletonOrders({ count = 2 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="order" aria-hidden="true">
          <div className="top">
            <div style={{ flex: 1 }}>
              <div className="skel" style={{ height: 16, width: '40%' }} />
              <div className="skel" style={{ height: 12, width: '30%', marginTop: 6 }} />
            </div>
            <div className="skel" style={{ height: 24, width: 84, borderRadius: 999 }} />
          </div>
          <div className="skel" style={{ height: 12, width: '80%', marginTop: 10 }} />
          <div className="skel" style={{ height: 12, width: '60%', marginTop: 8 }} />
        </div>
      ))}
    </>
  );
}
