// U8 board recovery (US6.1; BR24.2, BR24.3) in U5's board-top mount point (C15). It starts the board's offer store
// when the kitchen board opens (reading GET /api/recovery/marks, then following recovery.* through the shell's live
// stream, and again on every stream.reload) and shows the mark toast: "<dish> marked unavailable" and the tables
// asked ("Tables 3 and 9 are choosing what to do."), or that no open order holds the dish. The toast is a polite
// status, gone after 6 seconds. It is placed in the staff shell itself, outside the header: the header's frosted
// bar (backdrop-filter) would otherwise become the box a fixed toast is placed in.
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { boardOffers, useBoardOffers } from '../../recovery/boardOffers.ts';
import { useShellEvents } from '../../shell/ShellContext.tsx';
import '../../recovery/recovery.css';

export const RECOVERY_TOAST_MS = 6000;

export default function RecoveryToasts() {
  const { toast } = useBoardOffers();

  useEffect(() => boardOffers.start(), []);
  useShellEvents((message) => boardOffers.handle(message));

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => boardOffers.clearToast(toast.id), RECOVERY_TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!toast || typeof document === 'undefined') return null;
  return createPortal(
    <div
      key={toast.id}
      className={`toast u8-toast notice ${toast.tone === 'error' ? 'notice-error' : 'notice-info'}`}
      role={toast.tone === 'error' ? 'alert' : 'status'}
      data-testid="recovery-toast"
    >
      <span className="ico" aria-hidden="true">
        {toast.tone === 'error' ? '⚠️' : toast.kind === 'unavailable' ? '⊘' : '⏳'}
      </span>
      <div>
        <strong data-testid="recovery-toast-title">{toast.title}</strong>
        <p data-testid="recovery-toast-body">{toast.body}</p>
      </div>
    </div>,
    document.querySelector('[data-testid="staff-shell"]') ?? document.body,
  );
}
