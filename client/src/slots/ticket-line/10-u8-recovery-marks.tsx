// U8 ticket marks (US6.1; BR24.1, BR24.3, BR25.5) in U5's ticket-line mount point (C15), on each line of the
// kitchen board's tickets. A line of a Pending or Preparing order gets "Unavailable" and "Delayed": pressing one
// marks the dish (POST /api/recovery/marks, once); while the line's table is being asked the pressed kind stays lit
// ("⊘ Unavailable" or "⏳ Delayed", aria-pressed) and sends nothing, a lit Delayed still offers Unavailable, and the
// line shows "⏳ Asked table · m:ss". A line a swap added shows "⇄ Changed" and "was <dish>".
import { boardOffers, offerForLine, useBoardOffers } from '../../recovery/boardOffers.ts';
import { askedText, clockSpoken, lineLabel, wasText } from '../../recovery/lineWords.ts';
import type { LineLike } from '../../orders/lineView.ts';
import '../../recovery/recovery.css';

interface TicketOrder {
  number: number;
  status: string;
  lines: LineLike[];
}

const OPEN = new Set(['PENDING', 'PREPARING']);

export default function RecoveryMarks({ order, line }: { order?: TicketOrder; line?: LineLike }) {
  const board = useBoardOffers();
  if (!order || !line) return null;
  const offer = offerForLine(board.offers, line.lineId);
  const label = line.state === 'changed' ? lineLabel(line, 'ticket') : null;
  const was = wasText(order.lines, line);
  const markable = OPEN.has(order.status) && line.state !== 'removed';
  const sending = board.sending.some((key) => key.startsWith(`${line.itemId}:`));
  const msLeft = offer ? Date.parse(offer.expiresAt) - board.now : 0;
  const key = line.lineId ?? `${order.number}-${line.itemId}`;

  const press = (kind: 'unavailable' | 'delayed') => {
    void boardOffers.mark(line.itemId, line.itemName, kind);
  };

  const unavailableLit = offer?.kind === 'unavailable';
  const delayedLit = offer?.kind === 'delayed';

  return (
    <>
      {(offer || label) && (
        <span className="u8-line-chips">
          {label && (
            <span className="chip chip-changed" data-testid={`line-changed-${key}`}>
              {label.text}
            </span>
          )}
          {offer && (
            <span className="chip chip-waiting" role="timer" aria-label={`Asked table, ${clockSpoken(msLeft)} left`} data-testid={`asked-${key}`}>
              {askedText(msLeft)}
            </span>
          )}
        </span>
      )}
      {markable && (
        <span className="marks u8-marks" data-testid={`marks-${key}`}>
          {unavailableLit ? (
            <button type="button" className="mark-btn on" aria-pressed="true" aria-label={`${line.itemName} marked unavailable`} data-testid={`mark-unavailable-${key}`}>
              ⊘ Unavailable
            </button>
          ) : (
            <button
              type="button"
              className="mark-btn"
              aria-pressed="false"
              aria-label={`Mark ${line.itemName} unavailable`}
              aria-busy={sending ? 'true' : undefined}
              disabled={sending}
              onClick={() => press('unavailable')}
              data-testid={`mark-unavailable-${key}`}
            >
              Unavailable
            </button>
          )}
          {delayedLit ? (
            <button type="button" className="mark-btn on-delay" aria-pressed="true" aria-label={`${line.itemName} marked delayed`} data-testid={`mark-delayed-${key}`}>
              ⏳ Delayed
            </button>
          ) : (
            !unavailableLit && (
              <button
                type="button"
                className="mark-btn"
                aria-pressed="false"
                aria-label={`Mark ${line.itemName} delayed`}
                aria-busy={sending ? 'true' : undefined}
                disabled={sending}
                onClick={() => press('delayed')}
                data-testid={`mark-delayed-${key}`}
              >
                Delayed
              </button>
            )
          )}
        </span>
      )}
      {was && (
        <span className="u8-was" data-testid={`line-was-${key}`}>
          {was}
        </span>
      )}
    </>
  );
}
