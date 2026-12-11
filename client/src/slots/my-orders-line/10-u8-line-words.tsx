// U8 line words on My orders (US6.3 to US6.5; BR25.4, BR25.5) in U5's my-orders-line mount point (C15). A line whose
// table is being asked shows "Choose by m:ss", which opens the recovery sheet on that offer; a line a swap added
// shows "⇄ Changed" and "in place of <dish>, which ran out"; a removed line shows "✕ Removed: unavailable" or
// "✕ Removed by you". The words are LineWords', the same as the kitchen board and the table bill.
import { useEffect, useState, useSyncExternalStore } from 'react';
import type { LineLike } from '../../orders/lineView.ts';
import { chooseByText, clockSpoken, inPlaceText, lineLabel, replacedLine } from '../../recovery/lineWords.ts';
import { tableOffersStore } from '../../recovery/tableOffers.ts';
import '../../recovery/recovery.css';

interface OrdersOrder {
  number: number;
  lines: LineLike[];
}

export default function LineWords({ tableId = 0, order, line }: { tableId?: number; order?: OrdersOrder; line?: LineLike }) {
  const store = tableOffersStore(tableId);
  const state = useSyncExternalStore(
    (listener) => store.subscribe(listener),
    () => store.get(),
  );
  const offer = line?.lineId ? state.offers.find((known) => known.lineId === line.lineId && known.status === 'open') ?? null : null;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!offer) return undefined;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [offer]);

  if (!order || !line) return null;
  const label = lineLabel(line, 'orders');
  const before = replacedLine(order.lines, line);
  const beforeOffer = before?.lineId ? state.offers.find((known) => known.lineId === before.lineId) ?? null : null;
  const inPlace = inPlaceText(order.lines, line, beforeOffer?.kind ?? null);
  const key = line.lineId ?? `${order.number}-${line.itemId}`;
  if (!label && !inPlace && !offer) return null;
  const msLeft = offer ? Date.parse(offer.expiresAt) - now : 0;

  return (
    <>
      {(label || inPlace) && (
        <div className="opts u8-orders-row">
          {label && (
            <span className={`chip ${label.tone === 'changed' ? 'chip-changed' : 'chip-removed'} u8-orders-label`} data-testid={`orders-label-${key}`}>
              {label.text}
            </span>
          )}
          {inPlace && <span data-testid={`orders-inplace-${key}`}>{inPlace}</span>}
        </div>
      )}
      {offer && (
        <button
          type="button"
          className="u8-choose"
          aria-haspopup="dialog"
          aria-label={`Choose what to do with ${line.itemName}, ${clockSpoken(msLeft)} left`}
          onClick={() => store.open(offer.offerId)}
          data-testid={`orders-choose-${key}`}
        >
          {chooseByText(msLeft)}
        </button>
      )}
    </>
  );
}
