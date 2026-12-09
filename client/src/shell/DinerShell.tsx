// The diner shell (contract C6; W2, W8; BR6.1, BR6.4 to BR6.7): the table check, the header, the bottom
// tab bar with the cart count, the reconnecting banner and the "This table was closed" reset.
// v2 (U5; BR5.x, BR7.2, BR4.1; C15): the diner design system, the 📖 Menu tab, the 🛎 button with its sheets on
// every tab, and the after-close and app-overlay slots.
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiError, apiGet } from '../api/client.ts';
import { getCartStore, useCart } from '../cart/cartStore.ts';
import { ServiceButton } from '../screens/diner/parts/ServiceSheets.tsx';
import { Slot } from '../slots/Slot.tsx';
import '../styles/diner-tokens.css';
import { useLiveEvents } from '../live/useLiveEvents.ts';
import type { LiveMessage } from '../live/liveClient.ts';
import { ShellContext, createListeners, useSlotRefs, type ShellContextValue } from './ShellContext.tsx';
import './shell.css';

export type DinerScreenName = 'menu' | 'cart' | 'orders';
export interface ScreenProps {
  tableId?: number;
}

const TITLES: Record<DinerScreenName, string> = { menu: 'Menu', cart: 'Your cart', orders: 'My orders' };

interface TableView {
  id: number;
  label: string;
  currentVisitId: string | null;
}

type TableCheck = { state: 'loading' } | { state: 'ok'; table: TableView } | { state: 'not-found' } | { state: 'error'; message: string };

/** The menu as the badge needs it: each item's id and whether it is sold out (contract C1). */
interface MenuAvailability {
  categories: Array<{ items: Array<{ id: string; soldOut: boolean }> }>;
}

/**
 * The Cart tab badge (R-04 of U2's review, fixed in U4): the same count as the Cart's "Total · N items", so a
 * line whose item is sold out, or no longer on the menu, is left out. Until the menu has loaded (orderable is
 * null) every line counts.
 */
export function badgeCount(lines: Array<{ itemId: string; quantity: number }>, orderable: ReadonlyMap<string, boolean> | null): number {
  return lines.reduce((sum, line) => {
    if (orderable === null) return sum + line.quantity;
    return orderable.get(line.itemId) === true ? sum + line.quantity : sum;
  }, 0);
}

function Brand() {
  return <div className="brand">Table Order</div>;
}

export function TableNotFound() {
  return (
    <div className="d-app" data-testid="table-not-found">
      <header className="d-header">
        <div className="row">
          <div>
            <Brand />
          </div>
        </div>
      </header>
      <main className="d-main no-summary" id="main">
        <div className="empty">
          <div className="art" aria-hidden="true">🔎</div>
          <h1 className="not-found-title">Table not found</h1>
          <p>We couldn't find this table. Check the table number on your table card and try again.</p>
        </div>
      </main>
    </div>
  );
}

export function DinerShell({ screen, Screen }: { screen: DinerScreenName; Screen: ComponentType<ScreenProps> }) {
  const { tableId: rawTableId = '' } = useParams();
  const [check, setCheck] = useState<TableCheck>({ state: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setCheck({ state: 'loading' });
    apiGet<TableView>(`/api/tables/${encodeURIComponent(rawTableId)}`)
      .then((table) => !cancelled && setCheck({ state: 'ok', table }))
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.code === 'TABLE_NOT_FOUND') setCheck({ state: 'not-found' });
        else {
          console.error('The table check failed:', error);
          setCheck({ state: 'error', message: error instanceof ApiError ? error.message : 'Something went wrong.' });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [rawTableId, attempt]);

  if (check.state === 'not-found') return <TableNotFound />;
  if (check.state === 'error') {
    return (
      <div className="d-app" data-testid="table-check-failed">
        <main className="d-main no-summary" id="main">
          <div className="empty" role="alert">
            <div className="art" aria-hidden="true">⚠️</div>
            <h1 className="not-found-title">We couldn't load this table</h1>
            <p>{check.message}</p>
            <button type="button" className="btn btn-secondary" data-testid="retry-table-check" onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </button>
          </div>
        </main>
      </div>
    );
  }
  if (check.state === 'loading') {
    return (
      <div className="d-app" data-testid="diner-loading" aria-busy="true">
        <header className="d-header">
          <div className="row">
            <div>
              <Brand />
              <h1>{TITLES[screen]}</h1>
            </div>
          </div>
        </header>
        <p className="sr-only" role="status">Loading…</p>
      </div>
    );
  }
  return <DinerFrame key={check.table.id} table={check.table} screen={screen} Screen={Screen} />;
}

function DinerFrame({ table, screen, Screen }: { table: TableView; screen: DinerScreenName; Screen: ComponentType<ScreenProps> }) {
  const tableId = table.id;
  const cart = useCart(tableId);
  const store = getCartStore();
  const listeners = useMemo(() => createListeners(), []);
  const [lastEvent, setLastEvent] = useState<{ type: string; sequence: number | null } | null>(null);
  const { slots, refs: slotRefs } = useSlotRefs();
  const mounted = useRef(true);
  useEffect(() => () => void (mounted.current = false), []);

  // R-04: the badge's sold-out set: item id -> orderable (true) or sold out (false); null until the menu loads.
  const [orderable, setOrderable] = useState<ReadonlyMap<string, boolean> | null>(null);
  const menuRequest = useRef(0);
  const menuRetry = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Availability changes heard while a menu request is out, applied to its answer, which may predate them. */
  const pendingAvailability = useRef(new Map<string, boolean>());
  const loadAvailability = useCallback((attempt = 0) => {
    if (menuRetry.current) clearTimeout(menuRetry.current);
    menuRetry.current = null;
    const id = ++menuRequest.current;
    pendingAvailability.current = new Map();
    apiGet<MenuAvailability>('/api/menu')
      .then((menu) => {
        if (!mounted.current || id !== menuRequest.current) return;
        const next = new Map<string, boolean>();
        for (const category of menu.categories) for (const item of category.items) next.set(item.id, !item.soldOut);
        pendingAvailability.current.forEach((available, itemId) => {
          if (next.has(itemId)) next.set(itemId, available);
        });
        setOrderable(next);
      })
      .catch((error: unknown) => {
        // The badge keeps its last count meanwhile; try again a few times, and the next stream.reload tries afresh.
        console.warn('The menu for the cart badge could not be loaded:', error);
        if (!mounted.current || id !== menuRequest.current || attempt >= 2) return;
        menuRetry.current = setTimeout(() => loadAvailability(attempt + 1), 2000 * (attempt + 1));
      });
  }, []);
  useEffect(() => {
    loadAvailability();
    return () => {
      if (menuRetry.current) clearTimeout(menuRetry.current);
    };
  }, [loadAvailability]);
  const onAvailability = useCallback((itemId: string, soldOut: boolean) => {
    pendingAvailability.current.set(itemId, !soldOut);
    setOrderable((current) => {
      if (current === null || !current.has(itemId) || current.get(itemId) === !soldOut) return current;
      const next = new Map(current);
      next.set(itemId, !soldOut);
      return next;
    });
  }, []);
  const badge = badgeCount(cart.lines, orderable);

  // The cart remembers the visit it is built in (entities: Cart.visitId).
  useEffect(() => {
    store.adoptVisit(tableId, table.currentVisitId);
  }, [store, tableId, table.currentVisitId]);

  /** BR6.4: on load, reconnect and reload, a cart whose visit was closed resets the phone. */
  const checkVisit = useCallback(async () => {
    const { visitId } = store.get(tableId);
    if (visitId === null) {
      try {
        const fresh = await apiGet<TableView>(`/api/tables/${tableId}`);
        if (mounted.current) store.adoptVisit(tableId, fresh.currentVisitId);
      } catch (error) {
        console.warn('Could not refresh the table:', error);
      }
      return;
    }
    try {
      const answer = await apiGet<{ open: boolean; currentVisitId: string | null }>(
        `/api/tables/${tableId}/visits/${encodeURIComponent(visitId)}`,
      );
      if (mounted.current && !answer.open && store.get(tableId).visitId === visitId) store.resetForClosedTable(tableId);
    } catch (error) {
      // Not reachable now: the next reconnect checks again.
      console.warn('The visit check failed:', error);
    }
  }, [store, tableId]);

  const onEvent = useCallback(
    (message: LiveMessage) => {
      setLastEvent({ type: message.type, sequence: 'sequence' in message ? message.sequence : null });
      if (message.type === 'stream.reload') {
        void checkVisit();
        loadAvailability();
      } else if (message.type === 'item.availability_changed') {
        const { itemId, soldOut } = (message as { data: { itemId?: unknown; soldOut?: unknown } }).data;
        if (typeof itemId === 'string' && typeof soldOut === 'boolean') onAvailability(itemId, soldOut);
      } else if (message.type === 'table.closed') {
        const closedVisit = (message as { data: { visitId?: unknown } }).data.visitId;
        if (typeof closedVisit === 'string' && closedVisit === store.get(tableId).visitId) store.resetForClosedTable(tableId);
      } else if (message.type === 'order.placed') {
        const order = (message as { data: { order?: { visitId?: unknown } } }).data.order;
        if (typeof order?.visitId === 'string') store.adoptVisit(tableId, order.visitId);
      }
      listeners.emit(message);
    },
    [checkVisit, listeners, loadAvailability, onAvailability, store, tableId],
  );

  const live = useLiveEvents({ tableId }, onEvent);

  // A reconnect re-checks the visit (BR6.4); the first connection does it through its first-connect reload.
  useEffect(() => {
    if (live.reconnects > 0) void checkVisit();
  }, [live.reconnects, checkVisit]);

  const context: ShellContextValue = useMemo(() => ({ slots, live, subscribe: listeners.subscribe }), [slots, live, listeners]);
  const base = `/table/${tableId}`;
  const tabs: Array<{ name: DinerScreenName; to: string; icon: string; label: string }> = [
    { name: 'menu', to: base, icon: '📖', label: 'Menu' },
    { name: 'cart', to: `${base}/cart`, icon: '🛒', label: 'Cart' },
    { name: 'orders', to: `${base}/orders`, icon: '🧾', label: 'My orders' },
  ];

  return (
    <ShellContext.Provider value={context}>
      <div
        className="d-app"
        data-testid="diner-shell"
        data-live={live.connected ? 'live' : live.reconnecting ? 'reconnecting' : 'connecting'}
        data-last-event={lastEvent?.type ?? ''}
        data-last-sequence={lastEvent?.sequence ?? ''}
      >
        <a className="skip-link" href="#main">
          Skip to the content
        </a>
        <header className="d-header" data-testid="diner-header">
          <div className="row">
            <div>
              <Brand />
              <h1 data-testid="screen-title">{TITLES[screen]}</h1>
            </div>
            <div className="d-header-right">
              {screen === 'orders' ? (
                live.reconnecting ? (
                  <span className="chip chip-pending" data-testid="live-state">
                    <span className="ico" aria-hidden="true">⟳</span>Reconnecting
                  </span>
                ) : (
                  <span className="live" data-testid="live-state">
                    <span className="dot" aria-hidden="true"></span>Live
                  </span>
                )
              ) : (
                <span className="table-badge" data-testid="table-badge">
                  <span aria-hidden="true">🍽</span>
                  {table.label}
                </span>
              )}
              <div className="slot-actions" ref={slotRefs.actions} />
            </div>
          </div>
          <div className="slot-below" ref={slotRefs.below} />
          {/* v2 mockup: the reconnecting banner sits under the category pills, inside the sticky header. */}
          {live.reconnecting && (
            <div className="banner-offline" role="status" data-testid="reconnecting-banner">
              <span aria-hidden="true">⟳</span>Reconnecting… live updates will catch up.
            </div>
          )}
        </header>
        <main className="d-main" id="main">
          {cart.closedNotice ? (
            <div className="empty" role="alert" data-testid="table-closed">
              <div className="art" aria-hidden="true">👋</div>
              <h2>This table was closed</h2>
              <p>Thanks for visiting! Your cart and orders have been cleared for the next guests.</p>
              <Link className="btn btn-secondary" to={base} data-testid="start-new-order" onClick={() => cart.dismissClosedNotice()}>
                Start a new order
              </Link>
              <Slot name="after-close" tableId={tableId} closedVisitId={store.closedVisitId(tableId)} />
            </div>
          ) : (
            <Screen tableId={tableId} />
          )}
        </main>
        <div className="dock d-dock">
          <ServiceButton tableId={tableId} tableLabel={table.label} />
          <div className="slot-dock" ref={slotRefs.dock} hidden={cart.closedNotice} />
          <nav className="tabbar" aria-label="Diner" data-testid="tab-bar">
            {tabs.map((tab) => (
              <Link
                key={tab.name}
                className="tab"
                to={tab.to}
                aria-current={tab.name === screen ? 'page' : undefined}
                data-testid={`tab-${tab.name}`}
              >
                <span className="ico" aria-hidden="true">
                  {tab.icon}
                </span>
                {tab.label}
                {tab.name === 'cart' && badge > 0 && (
                  <span className="badge" data-testid="cart-count">
                    <span aria-hidden="true">{badge}</span>
                    <span className="sr-only">, {badge} items</span>
                  </span>
                )}
              </Link>
            ))}
          </nav>
        </div>
        <Slot name="app-overlay" tableId={tableId} visitId={cart.visitId} />
      </div>
    </ShellContext.Provider>
  );
}
