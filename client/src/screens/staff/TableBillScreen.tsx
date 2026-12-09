// The staff Table bill screen (U4; US4.1, US4.2; BR3.1 to BR4.2), inside U1's staff shell (contract C6), which
// draws the "Table <n> bill" header and "← Kitchen board". Loads GET /api/tables/:id/bill at once and again on
// every stream.reload and every order or table.closed event for this table; closes the table after a confirmation.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError, apiGet, apiSend } from '../../api/client.ts';
import type { LiveMessage } from '../../live/liveClient.ts';
import type { ScreenProps } from '../../shell/DinerShell.tsx';
import { useShellEvents } from '../../shell/ShellContext.tsx';
import { CANCELLED_NOTE, buildBillView, tableName, type Bill } from './bill/billView.ts';
import { createCloseAction, refusalNotice, type CloseResult, type RefusalNotice } from './bill/closeTable.ts';
import { ConfirmDialog } from './bill/ConfirmDialog.tsx';
import { Notice } from './bill/Notice.tsx';
import { OrderCard } from './bill/OrderCard.tsx';
import { TotalCard } from './bill/TotalCard.tsx';
import './TableBillScreen.css';

type Load = { status: 'loading' } | { status: 'loaded'; bill: Bill } | { status: 'failed'; message: string };

// v2 (U5, C13): a swapped or removed line changes the bill too.
const BILL_EVENTS = new Set(['order.placed', 'order.status_changed', 'order.cancelled', 'table.closed', 'order.line_swapped', 'order.line_removed']);

function SkeletonBill() {
  return (
    <div className="bill-wrap" aria-busy="true" data-testid="bill-loading">
      <p className="sr-only" role="status">
        Loading the bill…
      </p>
      <div aria-hidden="true">
        {[0, 1].map((index) => (
          <div className="bill-order bill-skeleton" key={index}>
            <div className="skel skel-title" />
            <div className="skel skel-line" />
            <div className="skel skel-line short" />
          </div>
        ))}
      </div>
      <div className="summary-card bill-skeleton" aria-hidden="true">
        <div className="skel skel-title" />
        <div className="skel skel-big" />
        <div className="skel skel-line" />
      </div>
    </div>
  );
}

export default function TableBillScreen({ tableId: rawTableId }: ScreenProps) {
  const tableId = rawTableId ?? 0;
  const navigate = useNavigate();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  /** The visit and total the dialog was opened for, kept while live reloads change the bill underneath. */
  const [confirming, setConfirming] = useState<{ visitId: string; totalCents: number } | null>(null);
  const [closing, setClosing] = useState(false);
  const [notice, setNotice] = useState<RefusalNotice | null>(null);

  const loadRef = useRef(load);
  loadRef.current = load;
  const loadSeq = useRef(0);
  const mounted = useRef(true);
  const closeButton = useRef<HTMLButtonElement>(null);
  const focusCloseButton = useRef(false);
  useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  const closeAction = useMemo(
    () => createCloseAction((visitId) => apiSend<CloseResult>('POST', `/api/tables/${tableId}/close`, { visitId })),
    [tableId],
  );

  /** BR3.1: loads the bill; answers it, or null when it failed or a newer load replaced it. */
  const loadBill = useCallback(async (): Promise<Bill | null> => {
    const seq = ++loadSeq.current;
    if (loadRef.current.status !== 'loaded') setLoad({ status: 'loading' });
    try {
      const bill = await apiGet<Bill>(`/api/tables/${tableId}/bill`);
      if (!mounted.current || seq !== loadSeq.current) return null;
      setLoad({ status: 'loaded', bill });
      return bill;
    } catch (error) {
      if (!mounted.current || seq !== loadSeq.current) return null;
      console.error('The bill could not be loaded:', error);
      // A reload keeps the bill already shown; the next event or reload tries again.
      if (loadRef.current.status !== 'loaded') {
        setLoad({ status: 'failed', message: error instanceof ApiError ? error.message : 'Something went wrong. Please try again.' });
      }
      return null;
    }
  }, [tableId]);

  useEffect(() => {
    void loadBill();
  }, [loadBill]);

  useShellEvents((message: LiveMessage) => {
    if (message.type === 'stream.reload') {
      void loadBill();
      return;
    }
    if ('tableId' in message && message.tableId === tableId && BILL_EVENTS.has(message.type)) void loadBill();
  });

  // Focus returns to "Close table" once the dialog is gone (Cancel or Escape).
  useEffect(() => {
    if (!confirming && focusCloseButton.current) {
      focusCloseButton.current = false;
      closeButton.current?.focus();
    }
  }, [confirming]);

  const openDialog = () => {
    if (load.status !== 'loaded' || !load.bill.visitId || !load.bill.canClose) return;
    setNotice(null);
    setConfirming({ visitId: load.bill.visitId, totalCents: load.bill.totalCents });
  };

  const cancelDialog = () => {
    focusCloseButton.current = true;
    setConfirming(null);
  };

  const confirmClose = async () => {
    if (!confirming || closeAction.busy) return;
    setClosing(true);
    const outcome = await closeAction.close(confirming.visitId);
    if (!mounted.current) return;
    if (outcome === null) {
      // No answer to act on (a close already in flight): give the button back rather than leave it "Closing…".
      setClosing(false);
      return;
    }
    if (outcome.kind === 'closed') {
      navigate(outcome.navigateTo);
      return;
    }
    // BR3.6: the dialog closes, the bill loads again, and the alert names each order with its reloaded status.
    setClosing(false);
    focusCloseButton.current = true;
    setConfirming(null);
    const reloaded = await loadBill();
    if (!mounted.current) return;
    setNotice(refusalNotice(tableId, outcome, reloaded));
  };

  if (load.status === 'loading') {
    return (
      <section className="bill-screen" data-testid="screen-bill" data-state="loading" aria-label={`${tableName(tableId)} bill`}>
        <SkeletonBill />
      </section>
    );
  }

  if (load.status === 'failed') {
    return (
      <section className="bill-screen" data-testid="screen-bill" data-state="failed" aria-label={`${tableName(tableId)} bill`}>
        <div className="bill-order bill-card">
          <div className="empty" role="alert" data-testid="bill-load-failed">
            <div className="art" aria-hidden="true">
              ⚠️
            </div>
            <h2>We couldn't load the bill</h2>
            <p>{load.message}</p>
            <button type="button" className="btn btn-secondary" data-testid="bill-retry" onClick={() => void loadBill()}>
              Try again
            </button>
          </div>
        </div>
      </section>
    );
  }

  const { bill } = load;
  const view = buildBillView(bill);

  return (
    <section className="bill-screen" data-testid="screen-bill" data-state={view.state} aria-label={`${tableName(tableId)} bill`}>
      {notice && <Notice tone="error" title={notice.title} body={notice.body} testId="close-refused" />}
      <div className="bill-wrap">
        <div className="bill-orders">
          {view.showEmpty ? (
            <div className="bill-order bill-card">
              <div className="empty" data-testid="bill-empty">
                <div className="art" aria-hidden="true">
                  🧾
                </div>
                <h2>No orders this visit</h2>
                {bill.visitId === null && <p>{`${tableName(tableId)} is free. Its bill fills in as soon as a diner orders.`}</p>}
                <Link className="btn btn-secondary" to="/staff" data-testid="bill-back-to-board">
                  Back to the kitchen board
                </Link>
              </div>
            </div>
          ) : (
            <>
              {view.orders.map((order) => (
                <OrderCard key={order.number} order={order} />
              ))}
              <p className="bill-note" data-testid="bill-cancelled-note">
                {CANCELLED_NOTE}
              </p>
            </>
          )}
        </div>
        <TotalCard ref={closeButton} view={view} closing={closing} onClose={openDialog} />
      </div>
      {confirming && (
        <ConfirmDialog
          tableId={tableId}
          totalCents={confirming.totalCents}
          closing={closing}
          onConfirm={() => void confirmClose()}
          onCancel={cancelDialog}
        />
      )}
    </section>
  );
}
