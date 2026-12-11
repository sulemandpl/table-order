// U6 chef's special card (US5.2 to US5.4; BR13.1 to BR13.5, BR16.2) in U5's menu-top mount point (C15). It renders
// only from the props U5's Menu passes: { tableId, special, onAdd }, where `special` is the answer of
// useRunningSpecial (one owner, so the card and the "★ Special" pill always agree). It shows the picture, name,
// description, price, allergy mark, countdown and portions left, and "+ Add" goes through the Menu's own add path.
import AllergyMark from '../menu-card/10-u6-allergy-mark.tsx';
import { addPillState, type MenuItem } from '../../screens/diner/parts/menuView.ts';
import { money } from '../../screens/diner/parts/format.ts';
import type { RunningSpecialView } from '../../specials/specialView.ts';
import '../../specials/diner-extras.css';

export const SPECIAL_REGION_LABEL = "Chef's special";

export default function SpecialCard({
  special,
  onAdd,
  tableId = 0,
}: {
  tableId?: number;
  special?: RunningSpecialView | null;
  onAdd?: (item: MenuItem) => void;
}) {
  if (!special) return null;
  const { item } = special;
  const pill = addPillState(item, 0);
  return (
    <section className="special-card u6-special-card" aria-label={SPECIAL_REGION_LABEL} data-testid="special-card" data-run={special.runId}>
      <div className="ribbon">
        <span aria-hidden="true">★</span>Chef's special · today only
      </div>
      <div className="row">
        <div className="art special" role="img" aria-label={item.name}>
          {item.image}
        </div>
        <div className="body">
          <h3 id="u6-special-name" data-testid="special-name">
            {item.name}
          </h3>
          <p className="desc">{item.description}</p>
        </div>
      </div>
      <div className="meta">
        <span className="countdown" role="timer" aria-label={special.countdownLabel} data-testid="special-countdown">
          <span aria-hidden="true">⏱</span>
          <span aria-hidden="true">{special.countdownText} left</span>
        </span>
        <span className="left-count" data-testid="special-left">
          <span aria-hidden="true">🍽</span>
          {special.left} left
        </span>
        <AllergyMark tableId={tableId} item={item} />
      </div>
      <div className="price-row">
        <span className="price">{money(item.priceCents)}</span>
        <button className="add" type="button" aria-label={pill.ariaLabel} data-testid="special-add" onClick={() => onAdd?.(item)}>
          + Add
        </button>
      </div>
    </section>
  );
}
