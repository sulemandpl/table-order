// The My orders screen (U2; US2.1, US2.2; BR3.1 to BR3.6, BR4.x; contract C6): the visit's orders, newest first,
// kept live through the shell's stream, and "Cancel order" while an order is Pending.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError, apiGet, apiSend } from '../../api/client.ts';
import type { ScreenProps } from '../../shell/DinerShell.tsx';
import { useShellEvents, useShellLive } from '../../shell/ShellContext.tsx';
import { Announcer, EmptyState, Notice } from './parts/common.tsx';
import { OrderCard, SkeletonOrders } from './parts/orderParts.tsx';
import {
  applyOrderEvent,
  beginReload,
  cancelOutcome,
  eventChange,
  finishReload,
  idleGuard,
  noteChange,
  setStatus,
  upsertOrder,
  type CancelOutcome,
  type Notice as NoticeData,
  type Order,
  type OrdersChange,
  type ReloadGuard,
} from './parts/ordersView.ts';
import './MyOrdersScreen.css';

type OrdersLoad = { state: 'loading' } | { state: 'ok'; orders: Order[] } | { state: 'failed'; message: string };

/** "How long ago" refreshes this often while the screen is open. */
const CLOCK_MS = 30_000;

export default function MyOrdersScreen({ tableId = 0 }: ScreenProps) {
  const live = useShellLive();
  const [load, setLoad] = useState<OrdersLoad>({ state: 'loading' });
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const [cancelling, setCancelling] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [focusOrder, setFocusOrder] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const request = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  const cancelBusy = useRef(false);
  /** Live changes and cancel results heard while a reload is out, replayed onto its answer. */
  const guard = useRef<ReloadGuard>(idleGuard());

  const fetchOrders = useCallback(() => {
    const id = ++request.current;
    guard.current = beginReload(guard.current);
    if (loadRef.current.state !== 'ok') setLoad({ state: 'loading' });
    apiGet<{ visitId: string | null; orders: Order[] }>(`/api/tables/${tableId}/orders`)
      .then((answer) => {
        if (id !== request.current) return;
        const finished = finishReload(guard.current, answer.orders);
        guard.current = finished.guard;
        const next: OrdersLoad = { state: 'ok', orders: finished.orders };
        loadRef.current = next;
        setLoad(next);
        setNow(Date.now());
      })
      .catch((error: unknown) => {
        if (id !== request.current) return;
        guard.current = idleGuard();
        console.error('The orders could not be loaded:', error);
        if (loadRef.current.state === 'ok') return; // keep the last statuses shown; the next reload tries again
        setLoad({ state: 'failed', message: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.' });
      });
  }, [tableId]);

  useEffect(() => {
    fetchOrders();
    return () => {
      request.current += 1;
    };
  }, [fetchOrders]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), CLOCK_MS);
    return () => clearInterval(timer);
  }, []);

  // BR3.3: live orders from the shell's stream; a reload, or an order this list does not know, loads it again.
  useShellEvents((message) => {
    if (message.type === 'stream.reload') {
      fetchOrders();
      return;
    }
    if (!message.type.startsWith('order.')) return;
    const current = loadRef.current;
    if (current.state !== 'ok') {
      fetchOrders(); // the answer on its way may predate this event
      return;
    }
    const result = applyOrderEvent(current.orders, message, tableId);
    if (result.reload) {
      fetchOrders();
      return;
    }
    if (result.orders !== current.orders) {
      guard.current = noteChange(guard.current, eventChange(message, tableId));
      const next: OrdersLoad = { state: 'ok', orders: result.orders };
      loadRef.current = next;
      setLoad(next);
      setNow(Date.now());
    }
    if (result.announcement) setAnnouncement(result.announcement);
  });

  // BR3.4: after a cancel, focus moves to the order's heading.
  useEffect(() => {
    if (focusOrder === null) return;
    document.getElementById(`order-h-${focusOrder}`)?.focus();
    setFocusOrder(null);
  }, [focusOrder]);

  const updateOrders = (change: OrdersChange) => {
    guard.current = noteChange(guard.current, change);
    const current = loadRef.current;
    if (current.state !== 'ok') return;
    const next: OrdersLoad = { state: 'ok', orders: change(current.orders) };
    loadRef.current = next;
    setLoad(next);
  };

  const cancel = async (number: number) => {
    if (cancelBusy.current) return;
    cancelBusy.current = true;
    setCancelling(number);
    setNotice(null);
    let outcome: CancelOutcome;
    try {
      const order = await apiSend<Order>('POST', `/api/tables/${tableId}/orders/${number}/cancel`);
      outcome = cancelOutcome(number, { ok: true, order });
    } catch (error) {
      if (!(error instanceof ApiError)) console.error('Cancelling the order failed:', error);
      outcome = cancelOutcome(number, {
        ok: false,
        error: error instanceof ApiError ? error : { status: 0, code: 'UNKNOWN', message: 'Something went wrong. Please try again.' },
      });
    } finally {
      cancelBusy.current = false;
      setCancelling(null);
    }
    if (outcome.kind === 'cancelled') {
      const { order } = outcome;
      updateOrders((orders) => upsertOrder(orders, order));
      setAnnouncement(outcome.announcement);
      setFocusOrder(number);
    } else if (outcome.kind === 'conflict') {
      const { status } = outcome;
      if (status) updateOrders((orders) => setStatus(orders, number, status));
      else fetchOrders();
      setNotice(outcome.notice);
    } else {
      setNotice(outcome.notice);
      fetchOrders(); // the card then shows the real state (a cancel that went through shows Cancelled)
    }
  };

  const reconnecting = Boolean(live?.reconnecting);
  const orders = load.state === 'ok' ? load.orders : [];
  const tableLabel = `Table ${tableId}`;

  return (
    <section className="u2-orders" data-testid="screen-orders" aria-label="My orders" aria-busy={load.state === 'loading' ? 'true' : undefined}>
      {notice && (
        <Notice
          kind={notice.kind}
          icon={notice.kind === 'info' ? '🍳' : '⚠️'}
          title={notice.title}
          text={notice.text}
          testId="orders-notice"
        />
      )}

      {reconnecting ? (
        <p className="u2-intro" data-testid="orders-intro">
          Showing the last status we received. It updates as soon as you're back online.
        </p>
      ) : (
        // as my-orders.html draws it: a notice takes the intro's place
        orders.length > 0 &&
        !notice && (
          <p className="u2-intro" data-testid="orders-intro">
            Everything ordered at {tableLabel} this visit, newest first.
          </p>
        )
      )}

      {load.state === 'loading' && (
        <div data-testid="orders-loading">
          <p className="sr-only" role="status">
            Loading your orders…
          </p>
          <SkeletonOrders />
        </div>
      )}

      {load.state === 'failed' && (
        <Notice kind="error" icon="⚠️" title="We couldn't load your orders" text={load.message} testId="orders-load-failed">
          <button type="button" className="btn btn-secondary u2-retry" data-testid="retry-orders" onClick={fetchOrders}>
            Try again
          </button>
        </Notice>
      )}

      {load.state === 'ok' && orders.length === 0 && (
        <EmptyState
          icon="🧾"
          title="No orders yet"
          text={`Orders placed at ${tableLabel} show up here, with their status.`}
          testId="orders-empty"
          action={
            <Link className="btn btn-secondary" to={`/table/${tableId}`} data-testid="browse-menu">
              Browse the menu
            </Link>
          }
        />
      )}

      <div aria-live="polite" data-testid="order-list">
        {orders.map((order) => (
          <OrderCard
            key={order.number}
            order={order}
            now={now}
            cancelling={cancelling === order.number}
            cancelDisabled={cancelling !== null}
            onCancel={(number) => void cancel(number)}
          />
        ))}
      </div>

      <Announcer text={announcement} testId="orders-announcer" />
    </section>
  );
}
