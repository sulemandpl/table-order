// The staff shell (contract C6; BR7.1): the staff header with "● Live" or the reconnecting state.
// v2 (U5; C8, C15; BR1.3, BR1.8): every staff page asks GET /api/staff/session first and shows the PIN screen
// until this browser is signed in. It goes back to the PIN screen on a 401 SIGN_IN_REQUIRED from any staff call,
// on staff.signed_out from the stream, or when the stream fails and the session answers signedIn false. The header
// carries the staff tab bar (from screens/staff/tabs/) and Sign out.
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ApiError, apiGet, onSignInRequired } from '../api/client.ts';
import { useLiveEvents } from '../live/useLiveEvents.ts';
import { SIGNED_OUT_EVENT, type LiveMessage } from '../live/liveClient.ts';
import { PinScreen } from '../screens/staff/PinScreen.tsx';
import { getSession, signOut } from '../staff/staffSession.ts';
import { currentTab, staffTabs } from '../staff/staffTabs.ts';
import { ShellContext, createListeners, useSlotRefs, type ShellContextValue } from './ShellContext.tsx';
import type { ScreenProps } from './DinerShell.tsx';
import './shell.css';
import '../styles/staff-additions.css';

export type StaffScreenName = 'board' | 'bill' | 'tab';

/** checking: asking the server; in: signed in; out: the PIN screen (expired: a sign-in that ended while open). */
type Access = { state: 'checking' } | { state: 'in' } | { state: 'out'; expired: boolean } | { state: 'failed'; message: string };

export function StaffShell({ screen, Screen, title: tabTitle }: { screen: StaffScreenName; Screen: ComponentType<ScreenProps>; title?: string }) {
  const [access, setAccess] = useState<Access>({ state: 'checking' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    getSession()
      .then((session) => !cancelled && setAccess(session.signedIn ? { state: 'in' } : { state: 'out', expired: false }))
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error('The sign-in check failed:', error);
        setAccess({ state: 'failed', message: error instanceof ApiError ? error.message : "We couldn't reach the server." });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // Bug fix (caught by the sign-out regression test): this browser's own Sign out also closes its staff stream
  // with staff.signed_out, which must not read as a sign-in that ended elsewhere.
  const signingOut = useRef(false);

  // BR1.8: any staff call answered 401 SIGN_IN_REQUIRED sends this page to the PIN screen.
  useEffect(
    () =>
      onSignInRequired(() => {
        if (signingOut.current) return;
        setAccess((current) => (current.state === 'out' ? current : { state: 'out', expired: current.state === 'in' }));
      }),
    [],
  );
  // Only a page still signed in can have its sign-in end: a stream check that answers after Sign out changes nothing.
  const ended = useCallback(() => {
    if (!signingOut.current) setAccess((current) => (current.state === 'in' ? { state: 'out', expired: true } : current));
  }, []);
  const doSignOut = useCallback(() => {
    if (signingOut.current) return;
    signingOut.current = true;
    setAccess({ state: 'out', expired: false }); // the staff page (and its stream) closes at once
    void signOut().then(() => {
      signingOut.current = false;
    });
  }, []);

  if (access.state === 'checking') {
    return (
      <div className="s-app" data-testid="staff-checking" aria-busy="true">
        <p className="sr-only" role="status">
          Loading…
        </p>
      </div>
    );
  }
  if (access.state === 'failed') {
    return (
      <main className="empty" id="main" role="alert" data-testid="staff-check-failed">
        <div className="art" aria-hidden="true">⚠️</div>
        <h1 className="not-found-title">We couldn't open the staff pages</h1>
        <p>{access.message}</p>
        <button className="btn btn-secondary" type="button" data-testid="retry-staff-check" onClick={() => setAttempt((n) => n + 1)}>
          Try again
        </button>
      </main>
    );
  }
  if (access.state === 'out') return <PinScreen key={String(access.expired)} expired={access.expired} onSignedIn={() => setAccess({ state: 'in' })} />;
  return (
    <SignedInShell
      screen={screen}
      Screen={Screen}
      tabTitle={tabTitle}
      onEnded={ended}
      onSignOut={doSignOut}
    />
  );
}

function SignedInShell({
  screen,
  Screen,
  tabTitle,
  onEnded,
  onSignOut,
}: {
  screen: StaffScreenName;
  Screen: ComponentType<ScreenProps>;
  tabTitle?: string;
  onEnded: () => void;
  onSignOut: () => void;
}) {
  const { tableId: rawTableId } = useParams();
  const location = useLocation();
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
      if (message.type === SIGNED_OUT_EVENT) {
        onEnded();
        return;
      }
      setLastEvent(message.type);
      listeners.emit(message);
    },
    [listeners, onEnded],
  );
  // BR1.8: a stream cannot read a 401, so a failed stream asks whether this browser is still signed in.
  const onFailure = useCallback(() => {
    getSession()
      .then((session) => {
        if (!session.signedIn) onEnded();
      })
      .catch((error: unknown) => console.warn('The sign-in check after a stream failure failed:', error));
  }, [onEnded]);
  const live = useLiveEvents({ scope: 'staff' }, onEvent, { onFailure });
  const { slots, refs: slotRefs } = useSlotRefs();
  const context: ShellContextValue = useMemo(() => ({ slots, live, subscribe: listeners.subscribe }), [slots, live, listeners]);

  const tabs = staffTabs();
  const active = currentTab(tabs, location.pathname);
  const title =
    screen === 'board' ? 'Kitchen board' : screen === 'bill' ? (table.state === 'ok' ? `${table.label} bill` : 'Table bill') : (tabTitle ?? active?.label ?? 'Staff');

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
        <header className="s-header with-nav" data-testid="staff-header">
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
          <div className="nav-row">
            <nav className="s-nav" aria-label="Staff screens" data-testid="staff-nav">
              {tabs.map((tab) => (
                <Link
                  key={tab.path}
                  to={tab.path}
                  aria-current={active?.path === tab.path ? 'page' : undefined}
                  data-testid={`staff-tab-${tab.path.replace(/^\/staff\/?/, '') || 'kitchen'}`}
                >
                  {tab.label}
                </Link>
              ))}
            </nav>
            <button className="signout" type="button" data-testid="sign-out" onClick={onSignOut}>
              Sign out
            </button>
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
