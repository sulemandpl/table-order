// The staff shell (contract C6; BR7.1): the staff header with "● Live" or the reconnecting state.
import { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, apiGet } from '../api/client.ts';
import { useLiveEvents } from '../live/useLiveEvents.ts';
import type { LiveMessage } from '../live/liveClient.ts';
import { ShellContext, createListeners, useSlotRefs, type ShellContextValue } from './ShellContext.tsx';
import type { ScreenProps } from './DinerShell.tsx';
import './shell.css';

export type StaffScreenName = 'board' | 'bill';

export function StaffShell({ screen, Screen }: { screen: StaffScreenName; Screen: ComponentType<ScreenProps> }) {
  const { tableId: rawTableId } = useParams();
  const [table, setTable] = useState<{ state: 'loading' | 'ok' | 'not-found' | 'none'; id?: number; label?: string }>(
    screen === 'bill' ? { state: 'loading' } : { state: 'none' },
  );

  useEffect(() => {
    if (screen !== 'bill') return undefined;
    let cancelled = false;
    apiGet<{ id: number; label: string }>(`/api/tables/${encodeURIComponent(rawTableId ?? '')}`)
      .then((found) => !cancelled && setTable({ state: 'ok', id: found.id, label: found.label }))
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.code === 'TABLE_NOT_FOUND') setTable({ state: 'not-found' });
        else {
          console.error('The table check failed:', error);
          setTable({ state: 'not-found' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [screen, rawTableId]);

  const listeners = useMemo(() => createListeners(), []);
  const [lastEvent, setLastEvent] = useState('');
  const onEvent = useCallback(
    (message: LiveMessage) => {
      setLastEvent(message.type);
      listeners.emit(message);
    },
    [listeners],
  );
  const live = useLiveEvents({ scope: 'staff' }, onEvent);
  const { slots, refs: slotRefs } = useSlotRefs();
  const context: ShellContextValue = useMemo(() => ({ slots, live, subscribe: listeners.subscribe }), [slots, live, listeners]);

  const title = screen === 'board' ? 'Kitchen board' : table.state === 'ok' ? `${table.label} bill` : 'Table bill';

  return (
    <ShellContext.Provider value={context}>
      <div
        className="s-app"
        data-testid="staff-shell"
        data-live={live.connected ? 'live' : live.reconnecting ? 'reconnecting' : 'connecting'}
        data-last-event={lastEvent}
      >
        <a className="skip-link" href="#main">
          Skip to the content
        </a>
        {live.reconnecting && (
          <div className="banner-offline" role="status" data-testid="reconnecting-banner">
            <span aria-hidden="true">⟳</span>Reconnecting… new orders will appear as soon as the board is back online.
          </div>
        )}
        <header className="s-header" data-testid="staff-header">
          <div className="left">
            {screen === 'bill' && (
              <Link className="back" to="/staff" data-testid="back-to-board">
                <span aria-hidden="true">←</span>Kitchen board
              </Link>
            )}
            <div>
              <div className="brand">Table Order · Staff</div>
              <h1 data-testid="screen-title">{title}</h1>
            </div>
            <div className="slot-below" ref={slotRefs.below} />
          </div>
          <div className="right">
            {live.connected ? (
              <span className="live" data-testid="live-state" aria-label="Live">
                <span className="dot" aria-hidden="true"></span>Live
              </span>
            ) : live.reconnecting ? (
              <span className="chip chip-pending" data-testid="live-state">
                <span className="ico" aria-hidden="true">⟳</span>Reconnecting
              </span>
            ) : (
              <span className="chip chip-free" data-testid="live-state">
                Connecting…
              </span>
            )}
            <div className="slot-actions" ref={slotRefs.actions} />
          </div>
        </header>
        <main className="s-main" id="main">
          {table.state === 'not-found' ? (
            <div className="empty" data-testid="table-not-found">
              <div className="art" aria-hidden="true">🔎</div>
              <h2>Table not found</h2>
              <p>There is no such table. Go back to the kitchen board.</p>
            </div>
          ) : table.state === 'loading' ? (
            <p className="sr-only" role="status">Loading…</p>
          ) : (
            <Screen tableId={table.id} />
          )}
        </main>
      </div>
    </ShellContext.Provider>
  );
}
