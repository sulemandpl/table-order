// One table on the Kitchen board (U3; BR1.1, BR1.2): "Table <n>", its total or "○ Free", its tickets newest
// first, and "Open bill" to the Table bill (U4 builds that screen).
// v2 (U5, C15): the board-table slot under the card's head (U7's waiting calls).
// v2 (U7; BR19.2, BR19.4, BR20.1 [Q1]): the calling ring while the table has an open call.
import { Link } from 'react-router-dom';
import { useBoardExtras } from '../../../kitchen/boardExtras.ts';
import { Slot } from '../../../slots/Slot.tsx';
import { cardView, type BoardCard, type Order } from './boardState.ts';
import { formatMoney } from './format.ts';
import { OrderTicket } from './OrderTicket.tsx';

export interface TableCardProps {
  card: BoardCard;
  moving: ReadonlySet<number>;
  now: number;
  onMove: (order: Order) => void;
}

export function TableCard({ card, moving, now, onMove }: TableCardProps) {
  const view = cardView(card);
  const headingId = `table-card-heading-${card.tableId}`;
  const classes = ['tcard'];
  if (view.free) classes.push('free');
  if (view.hasNew) classes.push('has-new');
  const calling = useBoardExtras().isCalling(card.tableId);
  if (calling) classes.push('calling');

  return (
    <article
      className={classes.join(' ')}
      aria-labelledby={headingId}
      data-testid={`table-card-${card.tableId}`}
      data-free={view.free ? 'true' : 'false'}
      data-has-new={view.hasNew ? 'true' : 'false'}
      data-calling={calling ? 'true' : 'false'}
    >
      <div className="head">
        <h2 id={headingId}>{card.label}</h2>
        {view.free ? (
          <span className="chip chip-free" data-testid={`table-free-${card.tableId}`}>
            <span className="ico" aria-hidden="true">○</span>Free
          </span>
        ) : (
          <span className="num total" data-testid={`table-total-${card.tableId}`}>
            {formatMoney(view.totalCents)}
          </span>
        )}
      </div>
      <Slot name="board-table" tableId={card.tableId} />
      {view.free ? (
        <p className="freetext">No orders this visit.</p>
      ) : (
        <>
          {card.orders.map((order) => (
            <OrderTicket key={order.number} order={order} compact={view.hasOpen} moving={moving.has(order.number)} now={now} onMove={onMove} />
          ))}
          <Link className="bill-link" to={`/staff/tables/${card.tableId}`} data-testid={`open-bill-${card.tableId}`}>
            <span aria-hidden="true">🧾</span>Open bill
          </Link>
        </>
      )}
    </article>
  );
}

/** Ten placeholder cards while the board loads (BR1.1). */
export function SkeletonCards() {
  return (
    <>
      {Array.from({ length: 10 }, (_, index) => (
        <div className="tcard skel-card" key={index} aria-hidden="true">
          <div className="skel skel-title" />
          <div className="skel skel-line" />
          <div className="skel skel-line short" />
        </div>
      ))}
    </>
  );
}
