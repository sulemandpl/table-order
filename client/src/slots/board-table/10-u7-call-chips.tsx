// U7 call chips (US8.1 board side, US8.2; BR19.2, BR19.3, BR20.3) in U5's board-table mount point (C15), under each
// table card's heading: one chip per open call, "🛎 Waiter" then "🧾 Bill", each with its own Done. Done is disabled
// while it is sent and sends one request however often it is pressed; a failed Done keeps the chip and shows
// "Couldn't mark the call done. Try again." in the board's toast (U3's Toast). The calls come from the board store
// the board-top filler starts; the polite announcement of a new call is that filler's (BR18.6).
import { useCallback } from 'react';
import { Toast } from '../../screens/staff/board/Toast.tsx';
import { useBoardExtras } from '../../kitchen/boardExtras.ts';
import '../../kitchen/kitchen-extras.css';

export default function CallChips({ tableId }: { tableId?: number }) {
  const store = useBoardExtras();
  const toast = typeof tableId === 'number' && store.toast?.tableId === tableId ? store.toast : null;
  const toastId = toast?.id ?? null;
  const clearToast = useCallback(() => {
    if (toastId !== null) store.clearToast(toastId);
  }, [store, toastId]);

  const onDone = useCallback(
    async (callId: string, button: HTMLButtonElement) => {
      if (typeof tableId !== 'number') return;
      const hadFocus = document.activeElement === button;
      const card = button.closest('article') ?? document.querySelector(`[data-testid="table-card-${tableId}"]`);
      const result = await store.markDone(callId, tableId);
      if (!result || !hadFocus) return;
      // a disabled button drops keyboard focus while Done is sent; once React has drawn the answer, focus goes back
      // to the same Done (it failed and is enabled again) or, the chip gone, to the table's other Done or "Open bill"
      setTimeout(() => {
        const lost = document.activeElement === null || document.activeElement === document.body;
        if (!lost) return;
        if (!result.ok && button.isConnected) {
          button.focus();
          return;
        }
        const next = card?.querySelector<HTMLElement>('.call .done:not([disabled])') ?? card?.querySelector<HTMLElement>('.bill-link');
        next?.focus();
      }, 0);
    },
    [store, tableId],
  );

  if (typeof tableId !== 'number') return null;
  const chips = store.callsFor(tableId);
  return (
    <>
      {chips.length > 0 && (
        <div className="calls" data-testid={`calls-${tableId}`}>
          {chips.map((chip) => (
            <div className="call" key={chip.callId} data-testid={`call-${tableId}-${chip.type}`}>
              <span data-testid={`call-label-${tableId}-${chip.type}`}>{chip.label}</span>
              <button
                className="done"
                type="button"
                aria-label={chip.doneLabel}
                disabled={chip.sending}
                onClick={(event) => void onDone(chip.callId, event.currentTarget)}
                data-testid={`call-done-${tableId}-${chip.type}`}
              >
                Done
              </button>
            </div>
          ))}
        </div>
      )}
      {toast && <Toast key={toast.id} message={{ title: toast.title, tone: 'error' }} onDone={clearToast} />}
    </>
  );
}
