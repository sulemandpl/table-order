// "⏳ N Pending" and "🍳 N Preparing" in the staff header (U3; BR1.4).
export function CountChips({ pending, preparing }: { pending: number; preparing: number }) {
  return (
    <div className="counts" aria-label="Open orders" data-testid="board-counts">
      <span className="chip chip-pending" data-testid="count-pending">
        <span className="ico" aria-hidden="true">⏳</span>
        <span className="num">{pending}</span> Pending
      </span>
      <span className="chip chip-preparing" data-testid="count-preparing">
        <span className="ico" aria-hidden="true">🍳</span>
        <span className="num">{preparing}</span> Preparing
      </span>
    </div>
  );
}
