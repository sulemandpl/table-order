// The board's toast (U3; BR2.3, BR2.4): bottom right, role="alert", gone after 6 seconds.
import { useEffect } from 'react';
import type { ToastMessage } from './moves.ts';

export const TOAST_MS = 6000;

export function Toast({ message, onDone }: { message: ToastMessage; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, TOAST_MS);
    return () => clearTimeout(timer);
  }, [message, onDone]);

  return (
    <div className={`toast notice ${message.tone === 'error' ? 'notice-error' : 'notice-info'}`} role="alert" data-testid="board-toast">
      <span className="ico" aria-hidden="true">
        {message.tone === 'error' ? '⚠️' : '🔄'}
      </span>
      <div>
        <strong data-testid="board-toast-title">{message.title}</strong>
        {message.body && <p>{message.body}</p>}
      </div>
    </div>
  );
}
