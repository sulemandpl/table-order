// The Kitchen board's state (U3; BR1.1 to BR1.6): the 10 table cards built from GET /api/board (C3),
// and the live events (C4) applied to exactly one ticket or card. Pure functions, no React, so Vitest
// covers every rule in the Node environment. v2 (U5): C10 lines; line swaps and removals reload the board.
import type { LiveEnvelope } from '../../../live/liveClient.ts';
import type { LineLike } from '../../../orders/lineView.ts';

export type OrderStatus = 'PENDING' | 'PREPARING' | 'COMPLETED' | 'CANCELLED';

export interface OrderLine extends LineLike {
  itemId: string;
  itemName: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

/** The Order of contract C3. */
export interface Order {
  number: number;
  tableId: number;
  visitId: string;
  status: OrderStatus;
  isNew: boolean;
  placedAt: string;
  statusChangedAt: string;
  subtotalCents: number;
  lines: OrderLine[];
}

/** One table of GET /api/board (C3): orders oldest first, cancelled ones included. */
export interface BoardTableDto {
  tableId: number;
  label: string;
  visitId: string | null;
  orders: Order[];
}

export interface BoardDto {
  tables: BoardTableDto[];
}

/** One card on the board: its orders newest first by number. */
export interface BoardCard {
  tableId: number;
  label: string;
  visitId: string | null;
  orders: Order[];
}

export interface BoardState {
  cards: BoardCard[];
}

/** What a card shows, worked out from its orders on each render. */
export interface CardView {
  free: boolean;
  totalCents: number;
  hasNew: boolean;
  /** True while any order is Pending or Preparing: Completed and Cancelled tickets are then shown compact. */
  hasOpen: boolean;
}

export interface ApplyResult {
  state: BoardState;
  /** The event named an order or table the board does not know: load the board again (BR1.3). */
  reload: boolean;
  /** A polite announcement for a new arrival (BR1.2). */
  announce?: string;
}

export const STATUS_WORDS: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  PREPARING: 'Preparing',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export const STATUS_ICONS: Record<OrderStatus, string> = {
  PENDING: '⏳',
  PREPARING: '🍳',
  COMPLETED: '✓',
  CANCELLED: '✕',
};

const STATUSES = new Set<string>(Object.keys(STATUS_WORDS));

export function isStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && STATUSES.has(value);
}

/** Every Pending order is New until it leaves Pending (BR1.2), whatever the payload says. */
function normalise(order: Order): Order {
  return { ...order, isNew: order.status === 'PENDING' };
}

function newestFirst(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => b.number - a.number);
}

/** BR1.1: one card per table in table order, tickets newest first. */
export function buildBoard(dto: BoardDto): BoardState {
  if (!dto || !Array.isArray(dto.tables)) throw new Error('The board answer has no tables.');
  const cards = [...dto.tables]
    .sort((a, b) => a.tableId - b.tableId)
    .map((table) => ({
      tableId: table.tableId,
      label: table.label,
      visitId: table.visitId,
      orders: newestFirst((table.orders ?? []).map(normalise)),
    }));
  return { cards };
}

/** BR1.1, BR1.2: Free, the running total of non-cancelled orders, and the New ring. */
export function cardView(card: BoardCard): CardView {
  const free = card.orders.length === 0;
  let totalCents = 0;
  let hasNew = false;
  let hasOpen = false;
  for (const order of card.orders) {
    if (order.status !== 'CANCELLED') totalCents += order.subtotalCents;
    if (order.status === 'PENDING') hasNew = true;
    if (order.status === 'PENDING' || order.status === 'PREPARING') hasOpen = true;
  }
  return { free, totalCents, hasNew, hasOpen };
}

/** BR1.4: how many orders are Pending and how many Preparing. */
export function countOpen(state: BoardState): { pending: number; preparing: number } {
  let pending = 0;
  let preparing = 0;
  for (const card of state.cards) {
    for (const order of card.orders) {
      if (order.status === 'PENDING') pending += 1;
      else if (order.status === 'PREPARING') preparing += 1;
    }
  }
  return { pending, preparing };
}

export function findOrder(state: BoardState, number: number): Order | null {
  for (const card of state.cards) {
    const order = card.orders.find((o) => o.number === number);
    if (order) return order;
  }
  return null;
}

/**
 * Sets one order's status, wherever it is on the board. Answers null when the order is not on the board.
 * A status the order already has changes nothing, so the event that follows a move is harmless (BR2.2).
 */
export function setOrderStatus(state: BoardState, number: number, status: OrderStatus, statusChangedAt?: string): BoardState | null {
  let found = false;
  const cards = state.cards.map((card) => {
    const index = card.orders.findIndex((o) => o.number === number);
    if (index === -1) return card;
    found = true;
    const current = card.orders[index];
    const orders = [...card.orders];
    orders[index] = normalise({ ...current, status, statusChangedAt: statusChangedAt ?? current.statusChangedAt });
    return { ...card, orders };
  });
  return found ? { cards } : null;
}

/** How far an order has gone: Completed and Cancelled are both final. */
const STATUS_RANK: Record<OrderStatus, number> = { PENDING: 0, PREPARING: 1, COMPLETED: 2, CANCELLED: 2 };

/**
 * BR2.2, BR2.3: applies a move's own answer, but never moves an order backwards. When a later change (another
 * screen's move, or the diner's cancel) reached the board before the answer, the board keeps it. Answers the
 * state unchanged when the order is not on the board or already as far or further.
 */
export function advanceOrderStatus(state: BoardState, number: number, status: OrderStatus, statusChangedAt?: string): BoardState {
  const current = findOrder(state, number);
  if (!current || current.status === status) return state;
  if (STATUS_RANK[status] <= STATUS_RANK[current.status]) return state;
  return setOrderStatus(state, number, status, statusChangedAt) ?? state;
}

/** Puts a whole order on its table's card, replacing the one with the same number (BR1.3). */
export function upsertOrder(state: BoardState, order: Order, tableId: number = order.tableId): BoardState | null {
  const cardIndex = state.cards.findIndex((card) => card.tableId === tableId);
  if (cardIndex === -1) return null;
  const cards = state.cards.map((card, index) => {
    const others = card.orders.filter((o) => o.number !== order.number);
    if (index !== cardIndex) return others.length === card.orders.length ? card : { ...card, orders: others };
    return { ...card, visitId: order.visitId ?? card.visitId, orders: newestFirst([...others, normalise(order)]) };
  });
  return { cards };
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) ? value : null;
}

/** BR1.3: applies one live event (C4) to the board. The live client already drops repeats (BR6.7). */
export function applyEvent(state: BoardState, event: LiveEnvelope): ApplyResult {
  const data = event.data ?? {};
  switch (event.type) {
    case 'order.placed': {
      const order = data.order as Order | undefined;
      if (!order || asNumber(order.number) === null) return { state, reload: true };
      const tableId = event.tableId ?? order.tableId;
      const next = upsertOrder(state, order, tableId);
      if (!next) return { state, reload: true };
      return { state: next, reload: false, announce: `New order #${order.number} at Table ${tableId}` };
    }
    case 'order.status_changed':
    case 'order.cancelled': {
      const number = asNumber(data.number);
      const status: unknown = event.type === 'order.cancelled' ? 'CANCELLED' : data.to;
      if (number === null || !isStatus(status)) return { state, reload: true };
      const changedAt = typeof data.statusChangedAt === 'string' ? data.statusChangedAt : undefined;
      const next = setOrderStatus(state, number, status, changedAt);
      return next ? { state: next, reload: false } : { state, reload: true };
    }
    // v2 (U5, C13): a swapped or removed line changes an order's lines; the board is read again.
    case 'order.line_swapped':
    case 'order.line_removed':
      return { state, reload: true };
    case 'table.closed': {
      const tableId = event.tableId;
      if (tableId === null || !state.cards.some((card) => card.tableId === tableId)) return { state, reload: true };
      return {
        state: { cards: state.cards.map((card) => (card.tableId === tableId ? { ...card, visitId: null, orders: [] } : card)) },
        reload: false,
      };
    }
    default:
      return { state, reload: false };
  }
}
