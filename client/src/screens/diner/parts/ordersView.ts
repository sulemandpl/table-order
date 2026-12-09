// The My orders screen's rules as plain functions (BR3.1 to BR3.5), so they are tested without a browser.
// v2 (U5; C10, C13): lines carry options and a state; a swapped or removed line makes the list load again.
import type { LiveMessage } from '../../../live/liveClient.ts';
import type { LineLike } from '../../../orders/lineView.ts';

export type OrderStatus = 'PENDING' | 'PREPARING' | 'COMPLETED' | 'CANCELLED';

/** Contract C3: one order line, with v2's C10 fields (optional, so a v1-shaped line still reads). */
export interface OrderLine extends LineLike {
  itemId: string;
  itemName: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

/** Contract C3: one order. */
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

const STATUSES: readonly OrderStatus[] = ['PENDING', 'PREPARING', 'COMPLETED', 'CANCELLED'];

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && (STATUSES as readonly string[]).includes(value);
}

/** BR3.1: newest first (order numbers only go up). */
export function newestFirst(orders: Order[]): Order[] {
  return [...orders].sort((a, b) => b.number - a.number);
}

/** Adds the order, or replaces the one with its number, keeping newest first. */
export function upsertOrder(orders: Order[], order: Order): Order[] {
  return newestFirst([...orders.filter((o) => o.number !== order.number), order]);
}

/** Sets one order's status; an unknown number leaves the list as it is. */
export function setStatus(orders: Order[], number: number, status: OrderStatus, statusChangedAt?: string): Order[] {
  return orders.map((order) =>
    order.number === number
      ? { ...order, status, isNew: status === 'PENDING', statusChangedAt: statusChangedAt ?? order.statusChangedAt }
      : order,
  );
}

export interface OrderEventResult {
  orders: Order[];
  /** The event named an order this list does not hold, so the list must be loaded again. */
  reload: boolean;
  /** A polite announcement of the change, or null. */
  announcement: string | null;
}

/** BR3.3: applies order.placed, order.status_changed and order.cancelled of this table; other events change nothing. */
export function applyOrderEvent(orders: Order[], message: LiveMessage, tableId: number): OrderEventResult {
  const unchanged = { orders, reload: false, announcement: null };
  if (!('sequence' in message)) return unchanged;
  if (message.tableId !== tableId) return unchanged;
  const data = message.data;
  if (message.type === 'order.placed') {
    const order = data.order as Order | undefined;
    if (!order || typeof order.number !== 'number') return { ...unchanged, reload: true };
    const known = orders.some((o) => o.number === order.number);
    return { orders: upsertOrder(orders, order), reload: false, announcement: known ? null : `Order #${order.number} placed.` };
  }
  if (message.type === 'order.status_changed' || message.type === 'order.cancelled') {
    const number = data.number;
    const status = message.type === 'order.cancelled' ? 'CANCELLED' : data.to;
    if (typeof number !== 'number' || !isOrderStatus(status)) return { ...unchanged, reload: true };
    if (!orders.some((o) => o.number === number)) return { ...unchanged, reload: true };
    const at = typeof data.statusChangedAt === 'string' ? data.statusChangedAt : undefined;
    return { orders: setStatus(orders, number, status, at), reload: false, announcement: `Order #${number} is now ${statusView(status).word}.` };
  }
  // v2 (C13): a line swapped or taken off changes the order's lines and subtotal; the list is read again.
  if (message.type === 'order.line_swapped' || message.type === 'order.line_removed') return { ...unchanged, reload: true };
  return unchanged;
}

/** One change to the list: a live event or a cancel result, as a function of the list it lands on. */
export type OrdersChange = (orders: Order[]) => Order[];

/**
 * BR3.3, BR3.6 (review fix): a reload's answer is a snapshot taken when the server read it, so a live event or a
 * cancel result heard while the reload was out may be newer than it. Those changes are kept while the reload is
 * out and replayed, in the order heard, onto its answer. Every change sets or replaces whole orders, so one the
 * snapshot already holds changes nothing when replayed.
 */
export interface ReloadGuard {
  reloading: boolean;
  heard: OrdersChange[];
}

export const idleGuard = (): ReloadGuard => ({ reloading: false, heard: [] });

/** A reload starts; one started while another is out keeps what was heard since the first. */
export function beginReload(guard: ReloadGuard): ReloadGuard {
  return { reloading: true, heard: guard.reloading ? guard.heard : [] };
}

/** A change was applied to the list on screen; while a reload is out it is kept for replay. */
export function noteChange(guard: ReloadGuard, change: OrdersChange): ReloadGuard {
  return guard.reloading ? { ...guard, heard: [...guard.heard, change] } : guard;
}

/** How far along a status is: an order only moves forward (Pending, then Preparing or Cancelled, then Completed). */
const STATUS_RANK: Record<OrderStatus, number> = { PENDING: 0, PREPARING: 1, COMPLETED: 2, CANCELLED: 2 };

/**
 * The reload answered: its snapshot with every change heard meanwhile replayed onto it. The answer can also be
 * newer than a heard event (the server read it before the stream delivered the next event), so for each order the
 * status further along wins and an order never moves back.
 */
export function finishReload(guard: ReloadGuard, snapshot: Order[]): { guard: ReloadGuard; orders: Order[] } {
  const base = newestFirst(snapshot);
  const replayed = guard.heard.reduce((orders, change) => change(orders), base);
  const read = new Map(base.map((order) => [order.number, order]));
  const orders = replayed.map((order) => {
    const fromAnswer = read.get(order.number);
    return fromAnswer && STATUS_RANK[fromAnswer.status] > STATUS_RANK[order.status] ? fromAnswer : order;
  });
  return { guard: idleGuard(), orders };
}

/** A change that applies one live order event (no reload is asked for while replaying). */
export function eventChange(message: LiveMessage, tableId: number): OrdersChange {
  return (orders) => applyOrderEvent(orders, message, tableId).orders;
}

export interface StatusView {
  word: string;
  icon: string;
  chipClass: string;
  /** Steps lit on the 3-step progress bar; 0 means no bar (Cancelled). */
  progress: number;
  /** The colour of the progress bar. */
  colorVar: string;
  /** The words in the card's foot where there is no button; null for Pending (the button) and Cancelled. */
  footNote: string | null;
}

/** BR3.1, BR3.4: a status as a chip, a progress bar and the card's foot note. */
export function statusView(status: OrderStatus): StatusView {
  switch (status) {
    case 'PENDING':
      return { word: 'Pending', icon: '⏳', chipClass: 'chip-pending', progress: 1, colorVar: 'var(--pending)', footNote: null };
    case 'PREPARING':
      return { word: 'Preparing', icon: '🍳', chipClass: 'chip-preparing', progress: 2, colorVar: 'var(--preparing)', footNote: 'The kitchen has started it' };
    case 'COMPLETED':
      return { word: 'Completed', icon: '✓', chipClass: 'chip-completed', progress: 3, colorVar: 'var(--completed)', footNote: 'Served' };
    case 'CANCELLED':
      return { word: 'Cancelled', icon: '✕', chipClass: 'chip-cancelled', progress: 0, colorVar: 'var(--cancelled)', footNote: null };
  }
}

/** BR3.4: only a Pending order can be cancelled from the phone. */
export function canCancel(order: Pick<Order, 'status'>): boolean {
  return order.status === 'PENDING';
}

export interface Notice {
  kind: 'error' | 'info';
  title: string;
  text: string;
}

export type CancelOutcome =
  | { kind: 'cancelled'; order: Order; announcement: string }
  | { kind: 'conflict'; status: OrderStatus | null; notice: Notice }
  | { kind: 'error'; notice: Notice };

/** The parts of an ApiError the screens read. */
export interface ApiErrorLike {
  status: number;
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

/** BR3.4, BR3.5: the answer to "Cancel order" turned into what the screen does next. */
export function cancelOutcome(
  number: number,
  result: { ok: true; order: Order } | { ok: false; error: ApiErrorLike },
): CancelOutcome {
  if (result.ok) return { kind: 'cancelled', order: result.order, announcement: `Order #${number} cancelled.` };
  const { error } = result;
  if (error.code === 'STATUS_CONFLICT') {
    const current = error.details?.currentStatus;
    const status = isOrderStatus(current) ? current : null;
    // Another phone at the table may have cancelled it first; otherwise the kitchen has started it.
    const text = status === 'CANCELLED' ? 'It was already cancelled.' : 'The kitchen has already started preparing it.';
    return { kind: 'conflict', status, notice: { kind: 'info', title: `Order #${number} can't be cancelled`, text } };
  }
  return { kind: 'error', notice: { kind: 'error', title: `Order #${number} wasn't cancelled`, text: error.message } };
}
