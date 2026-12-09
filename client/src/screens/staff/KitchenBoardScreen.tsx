// The staff Kitchen board (U3; US3.1 to US3.3; BR1.1 to BR4.3), inside U1's staff shell (contract C6).
// Loads GET /api/board at once and on every stream.reload, applies live events to one ticket at a time,
// moves orders one step forward, and opens the Menu availability panel beside the board.
// v2 (U5, C15): the board-top slot in the board header (U7's chime toggle).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ApiError, apiGet, apiSend } from '../../api/client.ts';
import type { LiveMessage } from '../../live/liveClient.ts';
import type { ScreenProps } from '../../shell/DinerShell.tsx';
import { HeaderSlot, useShellEvents } from '../../shell/ShellContext.tsx';
import { Slot } from '../../slots/Slot.tsx';
import { AvailabilityPanel } from './board/AvailabilityPanel.tsx';
import { advanceOrderStatus, applyEvent, buildBoard, countOpen, findOrder, type BoardDto, type BoardState, type Order } from './board/boardState.ts';
import { CountChips } from './board/CountChips.tsx';
import { moveOutcome, type ToastMessage } from './board/moves.ts';
import { SkeletonCards, TableCard } from './board/TableCard.tsx';
import { Toast } from './board/Toast.tsx';
import './KitchenBoardScreen.css';

type Load = { status: 'loading' } | { status: 'loaded' } | { status: 'failed' };

const TICK_MS = 30_000;

export default function KitchenBoardScreen(_props: ScreenProps) {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [board, setBoard] = useState<BoardState | null>(null);
  const [reloadFailed, setReloadFailed] = useState(false);
  const [moving, setMoving] = useState<ReadonlySet<number>>(new Set());
  const [toast, setToast] = useState<{ id: number; message: ToastMessage } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [panelOpen, setPanelOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const boardRef = useRef<BoardState | null>(null);
  const loadSeq = useRef(0);
  const loading = useRef(false);
  const queued = useRef<LiveMessage[]>([]);
  const movingRef = useRef(new Set<number>());
  const mounted = useRef(true);
  const focusAfterMove = useRef<number | null>(null);
  const panelButton = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const toastSeq = useRef(0);

  const commit = useCallback((next: BoardState) => {
    boardRef.current = next;
    setBoard(next);
  }, []);

  const showToast = useCallback((message: ToastMessage) => {
    toastSeq.current += 1;
    setToast({ id: toastSeq.current, message });
  }, []);

  const applyLive = useCallback(
    (message: LiveMessage): boolean => {
      if (message.type === 'stream.reload' || !('data' in message) || !boardRef.current) return false;
      const result = applyEvent(boardRef.current, message);
      if (result.state !== boardRef.current) commit(result.state);
      if (result.announce) setAnnouncement(result.announce);
      return result.reload;
    },
    [commit],
  );

  // BR1.1: the board loads at once, and on every stream.reload. Events heard while it loads are kept and applied
  // to the fresh board, so nothing published during the load is lost.
  const loadBoard = useCallback(async () => {
    const seq = ++loadSeq.current;
    loading.current = true;
    if (!boardRef.current) setLoad({ status: 'loading' });
    try {
      const dto = await apiGet<BoardDto>('/api/board');
      if (!mounted.current || seq !== loadSeq.current) return;
      loading.current = false;
      commit(buildBoard(dto));
      const pending = queued.current;
      queued.current = [];
      let reload = false;
      for (const message of pending) reload = applyLive(message) || reload;
      setLoad({ status: 'loaded' });
      setReloadFailed(false);
      if (reload) void loadBoard();
    } catch (error) {
      if (!mounted.current || seq !== loadSeq.current) return;
      loading.current = false;
      queued.current = [];
      console.error('The board could not be loaded:', error);
      if (boardRef.current) setReloadFailed(true);
      else setLoad({ status: 'failed' });
    }
  }, [applyLive, commit]);

  useEffect(() => {
    mounted.current = true;
    void loadBoard();
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => {
      mounted.current = false;
      clearInterval(timer);
    };
  }, [loadBoard]);

  useShellEvents((message) => {
    if (message.type === 'stream.reload') {
      void loadBoard();
      return;
    }
    if (loading.current) {
      queued.current.push(message);
      return;
    }
    if (applyLive(message)) void loadBoard();
  });

  // BR2.2 to BR2.4: one request per press; "Moving…" while it is out.
  const onMove = useCallback(
    async (order: Order) => {
      if (movingRef.current.has(order.number)) return;
      const action = order.status === 'PENDING' ? { from: 'PENDING', to: 'PREPARING' } : order.status === 'PREPARING' ? { from: 'PREPARING', to: 'COMPLETED' } : null;
      if (!action) return;
      movingRef.current.add(order.number);
      setMoving(new Set(movingRef.current));

      let answer: { ok: true; order: Order } | { ok: false; error: unknown };
      try {
        answer = { ok: true, order: await apiSend<Order>('POST', `/api/orders/${order.number}/status`, action) };
      } catch (error) {
        if (!(error instanceof ApiError) || error.code !== 'STATUS_CONFLICT') console.error('Moving the order failed:', error);
        answer = { ok: false, error };
      }
      if (!mounted.current) return;
      movingRef.current.delete(order.number);
      setMoving(new Set(movingRef.current));

      // BR2.2: focus goes back to the ticket whatever the answer, never to the page body.
      focusAfterMove.current = order.number;
      const outcome = moveOutcome(order.number, answer);
      if (outcome.kind === 'failed') {
        showToast(outcome.toast);
        void loadBoard();
        return;
      }
      if (outcome.kind === 'conflict') showToast(outcome.toast);
      const current = boardRef.current;
      if (!current || !findOrder(current, order.number)) {
        void loadBoard();
        return;
      }
      // The answer never moves the order backwards: a later change heard live before it stays.
      const next = advanceOrderStatus(current, order.number, outcome.status, outcome.kind === 'moved' ? outcome.statusChangedAt : undefined);
      if (next !== current) commit(next);
    },
    [commit, loadBoard, showToast],
  );

  // BR2.2: after a move, focus stays on the ticket's next control, or its heading.
  useLayoutEffect(() => {
    const number = focusAfterMove.current;
    if (number === null) return;
    focusAfterMove.current = null;
    const ticket = document.querySelector<HTMLElement>(`[data-testid="ticket-${number}"]`);
    const target = ticket?.querySelector<HTMLElement>('button.move:not([disabled])') ?? ticket?.querySelector<HTMLElement>('h3');
    target?.focus();
    // runs after the board changes and after "Moving…" ends, so focus returns even when the board is unchanged
  }, [board, moving]);

  // BR3.1: closing the panel returns focus to "Menu availability".
  useEffect(() => {
    if (!panelOpen && restoreFocus.current) {
      restoreFocus.current = false;
      panelButton.current?.focus();
    }
  }, [panelOpen]);

  const closePanel = useCallback(() => {
    restoreFocus.current = true;
    setPanelOpen(false);
  }, []);
  const clearToast = useCallback(() => setToast(null), []);

  const counts = board ? countOpen(board) : { pending: 0, preparing: 0 };

  return (
    <section className={`kb-screen${panelOpen ? ' with-panel' : ''}`} data-testid="screen-board" aria-labelledby="board-screen-heading">
      <h2 id="board-screen-heading" className="sr-only">
        Tables
      </h2>
      <HeaderSlot name="below">{board && <CountChips pending={counts.pending} preparing={counts.preparing} />}</HeaderSlot>
      <HeaderSlot name="actions">
        <Slot name="board-top" />
        <button
          ref={panelButton}
          className="btn btn-secondary"
          type="button"
          aria-haspopup="dialog"
          aria-expanded={panelOpen}
          aria-controls={panelOpen ? 'availability-panel' : undefined}
          onClick={() => (panelOpen ? closePanel() : setPanelOpen(true))}
          data-testid="menu-availability-button"
        >
          <span aria-hidden="true">🍽️</span>Menu availability
        </button>
      </HeaderSlot>

      <p className="sr-only" role="status" aria-live="polite" data-testid="board-announcer">
        {announcement}
      </p>

      {reloadFailed && board && (
        <div className="notice notice-error kb-notice" role="alert" data-testid="board-error">
          <span className="ico" aria-hidden="true">⚠️</span>
          <div>
            <strong>We couldn't load the board</strong>
            <p>The board shows what it last knew.</p>
          </div>
          <button className="btn btn-secondary" type="button" onClick={() => void loadBoard()} data-testid="board-retry">
            Try again
          </button>
        </div>
      )}

      {load.status === 'failed' && !board ? (
        <div className="empty" role="alert" data-testid="board-error">
          <div className="art" aria-hidden="true">⚠️</div>
          <h2>We couldn't load the board</h2>
          <p>Check the connection, then try again.</p>
          <button className="btn btn-primary" type="button" onClick={() => void loadBoard()} data-testid="board-retry">
            Try again
          </button>
        </div>
      ) : (
        <div className="board" aria-busy={!board} data-testid="board-grid">
          {board ? board.cards.map((card) => <TableCard key={card.tableId} card={card} moving={moving} now={now} onMove={onMove} />) : <SkeletonCards />}
        </div>
      )}

      {panelOpen && (
        <div id="availability-panel">
          <AvailabilityPanel onClose={closePanel} />
        </div>
      )}
      {toast && <Toast key={toast.id} message={toast.message} onDone={clearToast} />}
    </section>
  );
}
