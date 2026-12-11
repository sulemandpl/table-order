// The Table bill screen's rules as plain functions (BR3.1 to BR3.5), so they are tested without a browser.
// Text is returned as plain strings and rendered as text, never as markup (BR4.2).
import { formatUsd } from '../../../api/client.ts';
import { isStruck, optionsText, shownTotalCents, visibleLines, type LineLike } from '../../../orders/lineView.ts';
import { billWasText, lineLabel } from '../../../recovery/lineWords.ts';

export type OrderStatus = 'PENDING' | 'PREPARING' | 'COMPLETED' | 'CANCELLED';

/** The Order of contract C3, as the bill lists it. */
export interface BillOrder {
  number: number;
  status: OrderStatus;
  lines: Array<LineLike & { itemId: string; itemName: string; unitPriceCents: number; quantity: number; lineTotalCents: number }>;
  subtotalCents: number;
}

/** The bill of contract C7. */
export interface Bill {
  tableId: number;
  visitId: string | null;
  orders: BillOrder[];
  totalCents: number;
  openOrders: number[];
  orderCount: number;
  canClose: boolean;
}

/** The four states of a loaded bill (functional-spec, Table bill screen). */
export type BillState = 'open-orders' | 'nothing-to-close' | 'ready-to-close' | 'all-cancelled';

export const OPEN_REASON = 'You can close the table once every order is Completed or Cancelled.';
export const NOTHING_REASON = 'There is nothing to close: the table has no orders.';
export const READY_REASON = 'Archives this visit and frees the table for the next diner.';
export const ALL_FINISHED = 'Every order is finished.';
export const CANCELLED_NOTE = 'Cancelled orders are left off the bill.';

export const money = formatUsd;
export const tableName = (tableId: number) => `Table ${tableId}`;

const STATUS_NAME: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  PREPARING: 'Preparing',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
};

export function statusName(status: OrderStatus): string {
  return STATUS_NAME[status] ?? String(status);
}

export interface StatusChip {
  text: string;
  icon: string;
  tone: 'pending' | 'preparing' | 'completed' | 'cancelled';
  open: boolean;
}

/** BR3.2: an open order reads "Pending · still open" or "Preparing · still open". */
export function statusChip(status: OrderStatus): StatusChip {
  switch (status) {
    case 'PENDING':
      return { text: 'Pending · still open', icon: '⏳', tone: 'pending', open: true };
    case 'PREPARING':
      return { text: 'Preparing · still open', icon: '🍳', tone: 'preparing', open: true };
    case 'COMPLETED':
      return { text: 'Completed', icon: '✓', tone: 'completed', open: false };
    default:
      return { text: statusName(status), icon: '⊘', tone: 'cancelled', open: false };
  }
}

export function billState(bill: Bill): BillState {
  if (bill.openOrders.length > 0) return 'open-orders';
  if (bill.orderCount === 0) return 'nothing-to-close';
  if (bill.orders.length === 0) return 'all-cancelled';
  return 'ready-to-close';
}

/** BR3.3: "Order #17 is Pending", one per open order, in the bill's order. */
export function stillOpenLines(bill: Bill): string[] {
  const byNumber = new Map(bill.orders.map((order) => [order.number, order]));
  return bill.openOrders.map((number) => {
    const order = byNumber.get(number);
    return order ? `Order #${number} is ${statusName(order.status)}` : `Order #${number} is still open`;
  });
}

export interface ConfirmText {
  title: string;
  body: string;
}

/** BR3.5: the dialog's title and text. */
export function confirmText(tableId: number, totalCents: number): ConfirmText {
  const table = tableName(tableId);
  return {
    title: `Close ${table}?`,
    body: `The bill of ${money(totalCents)} is archived and ${table} is reset for the next diner. Phones open at the table are cleared.`,
  };
}

export interface BillView {
  state: BillState;
  orders: Array<
    BillOrder & {
      chip: StatusChip;
      subtotal: string;
      rows: Array<{ name: string; quantity: number | string; price: string; amount: string; options?: string; removed?: boolean; label?: string; note?: string }>;
    }
  >;
  /** The total card's rows: "Order #11" and "$16.50". */
  summaryRows: Array<{ number: number; label: string; amount: string }>;
  total: string;
  stillOpen: string[];
  canClose: boolean;
  /** The sentence under "Close table". */
  reason: string;
  /** "Every order is finished." when the table can close, otherwise null. */
  finished: string | null;
  showEmpty: boolean;
}

/** BR3.2 to BR3.5: everything the screen draws for a loaded bill. */
export function buildBillView(bill: Bill): BillView {
  const state = billState(bill);
  const canClose = state === 'ready-to-close' || state === 'all-cancelled';
  return {
    state,
    orders: bill.orders.map((order) => ({
      ...order,
      chip: statusChip(order.status),
      subtotal: money(order.subtotalCents),
      // v2 (BR3.8, BR3.11): a swapped-away line is not shown; a removed line is struck through at $0.00; options
      // show under the name. The extra fields appear only when they apply, so a v1 line's row is as before.
      rows: visibleLines(order.lines).map((line) => {
        const options = optionsText(line);
        // v2 (U8; BR25.5): "⇄ Changed" with "was <dish> ($14.00)", or "✕ Removed: unavailable · not charged".
        const label = lineLabel(line, 'bill')?.text;
        const note = billWasText(order.lines, line);
        const recovery = { ...(label ? { label } : {}), ...(note ? { note } : {}) };
        // A removed row is not charged: "—" for its quantity and price, $0.00 for its amount (mockup table-bill).
        if (isStruck(line)) {
          return { name: line.itemName, quantity: '—', price: '—', amount: money(shownTotalCents(line)), ...(options !== '' ? { options } : {}), removed: true, ...recovery };
        }
        return {
          name: line.itemName,
          quantity: line.quantity,
          price: money(line.unitPriceCents),
          amount: money(shownTotalCents(line)),
          ...(options !== '' ? { options } : {}),
          ...recovery,
        };
      }),
    })),
    summaryRows: bill.orders.map((order) => ({ number: order.number, label: `Order #${order.number}`, amount: money(order.subtotalCents) })),
    total: money(bill.totalCents),
    stillOpen: stillOpenLines(bill),
    canClose,
    reason: state === 'open-orders' ? OPEN_REASON : state === 'nothing-to-close' ? NOTHING_REASON : READY_REASON,
    finished: canClose ? ALL_FINISHED : null,
    showEmpty: state === 'nothing-to-close',
  };
}
