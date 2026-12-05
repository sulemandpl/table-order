// The total card (BR3.2 to BR3.5): each order's number and subtotal, the "Table total", the "Still open" box
// or "Every order is finished.", and "Close table" with the sentence that explains it.
import { forwardRef } from 'react';
import type { BillView } from './billView.ts';
import { StillOpenBox } from './StillOpenBox.tsx';

interface TotalCardProps {
  view: BillView;
  closing: boolean;
  onClose: () => void;
}

export const TotalCard = forwardRef<HTMLButtonElement, TotalCardProps>(function TotalCard({ view, closing, onClose }, buttonRef) {
  const disabled = !view.canClose || closing;
  return (
    <aside className="summary-card bill-total" aria-labelledby="bill-total-heading" data-testid="bill-total-card">
      <h2 id="bill-total-heading">Table total</h2>
      <div className="big" data-testid="bill-total">
        {view.total}
      </div>
      {view.summaryRows.length > 0 && (
        <div className="rows" data-testid="bill-summary-rows">
          {view.summaryRows.map((row) => (
            <div key={row.number}>
              <span>{row.label}</span>
              <span>{row.amount}</span>
            </div>
          ))}
        </div>
      )}
      <StillOpenBox lines={view.stillOpen} />
      {view.finished && (
        <div className="notice notice-success bill-finished" data-testid="bill-finished">
          <span className="ico" aria-hidden="true">
            ✓
          </span>
          <div>
            <p>{view.finished}</p>
          </div>
        </div>
      )}
      <button
        ref={buttonRef}
        className="btn btn-primary btn-block"
        type="button"
        disabled={disabled}
        aria-haspopup={view.canClose ? 'dialog' : undefined}
        aria-describedby="bill-close-reason"
        data-testid="close-table"
        onClick={onClose}
      >
        {closing ? 'Closing…' : 'Close table'}
      </button>
      <p className="reason" id="bill-close-reason" data-testid="close-reason">
        {view.reason}
      </p>
    </aside>
  );
});
