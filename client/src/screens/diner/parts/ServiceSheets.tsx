// The floating 🛎 button with the "How can we help?" sheet (US8.1; BR7.1, BR7.2) and the My allergies sheet
// (US4.1; BR4.1, BR4.2), on every diner tab. Calls stay in step from GET /api/tables/{id}/calls (on opening, on a
// reconnect) and the call events heard through the shell; allergies stay on this phone.
import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, apiGet, apiSend } from '../../../api/client.ts';
import { ALLERGENS, allergySummary, chosenText, normaliseAllergens, useAllergies } from '../../../allergies/allergyStore.ts';
import { CALL_TEXT, ON_THE_WAY, WAITING, applyCallEvent, calledText, isWaiting, readCalls, withCall, type CallType, type TableCall } from '../../../calls/callsState.ts';
import { getCartStore } from '../../../cart/cartStore.ts';
import { useShellEvents } from '../../../shell/ShellContext.tsx';
import { Sheet } from './Sheet.tsx';

type Open = 'none' | 'service' | 'allergies';

const FREE_TABLE_TEXT = 'Place an order first, then call the staff from here.';

/** The table's open calls, kept in step with the server and the stream. */
function useTableCalls(tableId: number): [TableCall[], (update: (calls: TableCall[]) => TableCall[]) => void, () => void] {
  const [calls, setCalls] = useState<TableCall[]>([]);
  const request = useRef(0);
  const load = useCallback(() => {
    const id = ++request.current;
    apiGet<unknown>(`/api/tables/${tableId}/calls`)
      .then((body) => {
        if (id === request.current) setCalls(readCalls(body));
      })
      .catch((error: unknown) => {
        // The sheet keeps what it knew; the next reconnect reads them again.
        console.warn('The calls could not be loaded:', error);
      });
  }, [tableId]);
  useEffect(() => {
    load();
    return () => {
      request.current += 1;
    };
  }, [load]);
  useShellEvents((message) => {
    if (message.type === 'stream.reload') {
      load();
      return;
    }
    setCalls((current) => applyCallEvent(current, message, tableId));
  });
  return [calls, setCalls, load];
}

/** The visit to call in: the cart's, else the table's open visit read now. */
async function currentVisit(tableId: number): Promise<string | null> {
  const known = getCartStore().get(tableId).visitId;
  if (known) return known;
  const table = await apiGet<{ currentVisitId: string | null }>(`/api/tables/${tableId}`);
  return table.currentVisitId;
}

export function ServiceButton({ tableId, tableLabel }: { tableId: number; tableLabel: string }) {
  const [open, setOpen] = useState<Open>('none');
  const [calls, setCalls] = useTableCalls(tableId);
  const [sentNotice, setSentNotice] = useState<CallType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<CallType | null>(null);
  const { allergens: allergies } = useAllergies();
  const fab = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen('none');
    setSentNotice(null);
    setError(null);
  };

  const call = async (type: CallType) => {
    if (busy || isWaiting(calls, type)) return;
    setBusy(type);
    setError(null);
    try {
      const visitId = await currentVisit(tableId);
      if (!visitId) {
        // BR7.1: a free table has no visit to call in (the server would answer TABLE_CLOSED).
        setError(FREE_TABLE_TEXT);
        return;
      }
      const opened = await apiSend<TableCall>('POST', `/api/tables/${tableId}/calls`, { type, visitId });
      setCalls((current) => withCall(current, opened));
      setSentNotice(type);
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'CALL_ALREADY_OPEN') {
        // BR7.1: one is already open; the screen shows the same as for a new call.
        const existing = (failure.details as { call?: unknown } | undefined)?.call;
        if (existing) setCalls((current) => readCalls({ calls: [...current, existing] }));
        setSentNotice(type);
      } else if (failure instanceof ApiError && failure.code === 'TABLE_CLOSED') {
        setError(FREE_TABLE_TEXT);
      } else {
        console.error('The call could not be sent:', failure);
        setError(failure instanceof ApiError ? failure.message : "We couldn't reach the staff. Check your connection and try again.");
      }
    } finally {
      setBusy(null);
    }
  };

  const now = Date.now();
  return (
    <>
      <div className="fab-row">
        <button
          ref={fab}
          className="fab"
          type="button"
          aria-haspopup="dialog"
          aria-label="Service and allergies"
          data-testid="service-button"
          onClick={() => setOpen('service')}
        >
          🛎
        </button>
      </div>

      {open === 'service' && (
        <Sheet
          labelledBy="svc-title"
          testId="service-sheet"
          onClose={close}
          head={
            <div>
              <h2 id="svc-title">How can we help?</h2>
              <p>{tableLabel}</p>
            </div>
          }
        >
          {sentNotice && (
            <div className="notice notice-success" role="status" data-testid="call-notice">
              <span className="ico" aria-hidden="true">
                🚶
              </span>
              <div>
                <strong>{ON_THE_WAY}</strong>
                <p>{CALL_TEXT[sentNotice].notice}</p>
              </div>
            </div>
          )}
          {error && (
            <div className="notice notice-error" role="alert" data-testid="call-error">
              <span className="ico" aria-hidden="true">
                ⚠️
              </span>
              <div>
                <strong>The call wasn't sent</strong>
                <p>{error}</p>
              </div>
            </div>
          )}
          {(['waiter', 'bill'] as const).map((type) => {
            const waiting = calls.find((c) => c.type === type);
            const text = CALL_TEXT[type];
            return (
              <button
                key={type}
                className={`svc${waiting ? ' waiting' : ''}`}
                type="button"
                aria-disabled={waiting ? 'true' : undefined}
                aria-busy={busy === type ? 'true' : undefined}
                data-testid={`call-${type}`}
                onClick={() => void call(type)}
              >
                <span className="ico" aria-hidden="true">
                  {text.icon}
                </span>
                <span>
                  <strong>{text.title}</strong>
                  <span className="sub">{waiting ? calledText(waiting.openedAt, now) : text.sub}</span>
                </span>
                {waiting && (
                  <span className="state" data-testid={`call-${type}-waiting`}>
                    {WAITING}
                  </span>
                )}
              </button>
            );
          })}
          <button className="svc" type="button" data-testid="open-allergies" onClick={() => setOpen('allergies')}>
            <span className="ico" aria-hidden="true">
              🛡
            </span>
            <span>
              <strong>My allergies</strong>
              <span className="sub" data-testid="allergy-summary">
                {allergySummary(allergies)}
              </span>
            </span>
          </button>
        </Sheet>
      )}

      {open === 'allergies' && <AllergySheet onClose={() => setOpen('service')} />}
    </>
  );
}

export function AllergySheet({ onClose }: { onClose: () => void }) {
  const { allergens: saved, set: save } = useAllergies();
  const [chosen, setChosen] = useState<string[]>(saved);
  const toggle = (code: string) => setChosen((current) => (current.includes(code) ? current.filter((c) => c !== code) : normaliseAllergens([...current, code])));
  return (
    <Sheet
      labelledBy="alg-title"
      testId="allergy-sheet"
      onClose={onClose}
      footClassName="split"
      head={
        <div>
          <h2 id="alg-title">My allergies</h2>
          <p>Kept on this phone for your next visits. We mark dishes that contain them and warn you before you order one.</p>
        </div>
      }
      foot={
        <>
          <button className="btn btn-secondary" type="button" data-testid="allergies-clear" onClick={() => setChosen([])}>
            Clear all
          </button>
          <button
            className="btn btn-primary grow"
            type="button"
            data-testid="allergies-save"
            onClick={() => {
              save(chosen);
              onClose();
            }}
          >
            Save
          </button>
        </>
      }
    >
      <fieldset className="group">
        <legend>
          Choose any{' '}
          <span className="rule" aria-live="polite" data-testid="allergies-count">
            {chosenText(chosen.length)}
          </span>
        </legend>
        <div className="allergen-grid">
          {ALLERGENS.map((allergen) => {
            const on = chosen.includes(allergen.code);
            return (
              <label className={`choice${on ? ' on' : ''}`} key={allergen.code}>
                <input type="checkbox" checked={on} onChange={() => toggle(allergen.code)} data-testid={`allergen-${allergen.code}`} />
                <span className="nm">{allergen.name}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </Sheet>
  );
}
