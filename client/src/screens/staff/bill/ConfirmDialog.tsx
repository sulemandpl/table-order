// ConfirmDialog (interaction-spec; BR3.5, BR4.2): "Close Table <n>?" with its consequence, "Cancel" and
// "Close table". Focus starts on "Cancel", is trapped inside, and Escape cancels; the caller returns focus.
import { useEffect, useRef, type KeyboardEvent } from 'react';
import { confirmText } from './billView.ts';

interface ConfirmDialogProps {
  tableId: number;
  totalCents: number;
  closing: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ tableId, totalCents, closing, onConfirm, onCancel }: ConfirmDialogProps) {
  const text = confirmText(tableId, totalCents);
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      if (!closing) onCancel();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? []);
    if (focusable.length === 0) {
      event.preventDefault();
      return;
    }
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="scrim bill-scrim" data-testid="confirm-scrim">
      <div
        ref={dialogRef}
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-close-title"
        aria-describedby="confirm-close-text"
        data-testid="confirm-dialog"
        onKeyDown={onKeyDown}
      >
        <h2 id="confirm-close-title">{text.title}</h2>
        <p id="confirm-close-text">{text.body}</p>
        <div className="actions">
          <button ref={cancelRef} className="btn btn-secondary" type="button" disabled={closing} data-testid="confirm-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn-primary" type="button" disabled={closing} data-testid="confirm-close" onClick={onConfirm}>
            {closing ? 'Closing…' : 'Close table'}
          </button>
        </div>
      </div>
    </div>
  );
}
