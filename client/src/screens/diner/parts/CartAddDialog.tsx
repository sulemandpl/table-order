// The cart-add-notice gate's dialog (C15; BR11.1): shows the first notice a filler answers before adding or placing.
// U5 has no fillers, so it never shows in U5; U6 fills it with the allergy warning. Focus stays inside; Escape is
// "Go back".
import { useEffect, useRef } from 'react';
import type { CartAddNotice } from '../../../slots/slotRegistry.ts';

export function CartAddDialog({ notice, onConfirm, onCancel }: { notice: CartAddNotice; onConfirm: () => void; onCancel: () => void }) {
  const back = useRef<HTMLButtonElement>(null);
  const cancel = useRef(onCancel);
  cancel.current = onCancel;
  useEffect(() => {
    back.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        cancel.current();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div className="scrim" data-testid="cart-add-notice">
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="cart-add-title" aria-describedby="cart-add-text">
        <h2 id="cart-add-title">{notice.title}</h2>
        {notice.text && <p id="cart-add-text">{notice.text}</p>}
        {notice.items && notice.items.length > 0 && (
          <ul>
            {notice.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        )}
        <div className="actions">
          <button className="btn btn-primary btn-block" type="button" ref={back} data-testid="cart-add-cancel" onClick={onCancel}>
            {notice.cancelLabel ?? 'Go back'}
          </button>
          <button className="btn btn-secondary btn-block" type="button" data-testid="cart-add-confirm" onClick={onConfirm}>
            {notice.confirmLabel ?? 'Continue'}
          </button>
        </div>
      </div>
    </div>
  );
}
