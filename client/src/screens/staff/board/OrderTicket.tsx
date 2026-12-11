// One order on a table card (U3; BR1.2, BR2.1, BR2.2, BR4.1): number, time ago, "★ New", its status chip,
// its lines, and the one forward move. Every text from the server is rendered as text, never as markup.
// v2 (U5; BR3.8, BR3.11; C15): each line's options, removed lines struck, swapped-away lines hidden, and the
// ticket-header and ticket-line slots.
// v2 (U7; BR17.2, BR18.2, BR20.1 [Q1]): from 10 minutes the wait chip takes the time's place in the top row, with
// the amber or red ticket style; a ticket that arrived while the board was open is outlined for 10 seconds.
import { useBoardExtras } from '../../../kitchen/boardExtras.ts';
import { waitParts, waitView } from '../../../kitchen/waitView.ts';
import { RemovedNote } from '../../../orders/LineDetails.tsx';
import { isStruck, lineKey, optionsText, visibleLines } from '../../../orders/lineView.ts';
import { Slot } from '../../../slots/Slot.tsx';
import { STATUS_ICONS, STATUS_WORDS, type Order } from './boardState.ts';
import { timeAgo } from './format.ts';
import { MOVING_LABEL, nextMove } from './moves.ts';

export interface OrderTicketProps {
  order: Order;
  /** Completed and Cancelled tickets are compact (no lines) while the card has open orders. */
  compact: boolean;
  moving: boolean;
  now: number;
  onMove: (order: Order) => void;
}

const STATUS_CLASS: Record<Order['status'], string> = {
  PENDING: 'chip-pending',
  PREPARING: 'chip-preparing',
  COMPLETED: 'chip-completed',
  CANCELLED: 'chip-cancelled',
};

export function OrderTicket({ order, compact, moving, now, onMove }: OrderTicketProps) {
  const move = nextMove(order);
  const open = order.status === 'PENDING' || order.status === 'PREPARING';
  const classes = ['tick'];
  if (order.isNew) classes.push('new');
  if (order.status === 'COMPLETED') classes.push('done');
  if (order.status === 'CANCELLED') classes.push('cxl');
  if (moving) classes.push('moving');
  const extras = useBoardExtras();
  const wait = waitView(order, now);
  const waitChip = wait.level === 'none' ? null : waitParts(wait.level, wait.minutes);
  if (wait.level !== 'none') classes.push(wait.level);
  const arrived = extras.isArrived(order.number);
  if (arrived) classes.push('arrived');

  return (
    <div
      className={classes.join(' ')}
      data-testid={`ticket-${order.number}`}
      data-status={order.status}
      data-new={order.isNew ? 'true' : 'false'}
      data-wait={wait.level}
      data-arrived={arrived ? 'true' : 'false'}
    >
      <div className="top">
        <h3 className="no num" tabIndex={-1} data-testid={`ticket-heading-${order.number}`}>
          #{order.number}
        </h3>
        {open && !waitChip && <span className="ago">{timeAgo(order.placedAt, now)}</span>}
        {open && waitChip && (
          <span className={`chip chip-${wait.level} wait-chip`} data-testid={`ticket-wait-${order.number}`}>
            <span aria-hidden="true">{waitChip.icon}</span>
            {waitChip.words}
          </span>
        )}
        {order.isNew && (
          <span className="chip chip-new" data-testid={`ticket-new-${order.number}`}>
            <span className="ico" aria-hidden="true">★</span>New
          </span>
        )}
        <span className={`chip ${STATUS_CLASS[order.status]}`} data-testid={`ticket-status-${order.number}`}>
          <span className="ico" aria-hidden="true">{STATUS_ICONS[order.status]}</span>
          {STATUS_WORDS[order.status]}
        </span>
      </div>
      <Slot name="ticket-header" order={order} />
      {!(compact && !open) && (
        <ul>
          {visibleLines(order.lines).map((line, index) => {
            const options = optionsText(line);
            return (
              <li
                key={lineKey(line, index)}
                className={`${options !== '' ? 'l2' : ''}${isStruck(line) ? ' removed' : ''}`.trim() || undefined}
                data-testid={`ticket-line-${order.number}-${lineKey(line, index)}`}
              >
                <span>
                  <span className="q">{line.quantity}×</span>
                  {line.itemName}
                  <RemovedNote line={line} />
                </span>
                <Slot name="ticket-line" order={order} line={line} />
                {options !== '' && <span className="opts">{options}</span>}
              </li>
            );
          })}
        </ul>
      )}
      {move && (
        <div className="act">
          <button
            type="button"
            className={`move ${move.kind}`}
            aria-label={moving ? `${MOVING_LABEL} order #${order.number}` : move.ariaLabel}
            disabled={moving}
            aria-disabled={moving}
            onClick={() => onMove(order)}
            data-testid={`move-${order.number}`}
          >
            {moving ? MOVING_LABEL : move.label}
          </button>
        </div>
      )}
    </div>
  );
}
