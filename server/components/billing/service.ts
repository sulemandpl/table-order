// Billing rules: the bill of a table's open visit, and Close table (BR1.1 to BR2.5; contract C7).
// Every function takes the caller's transaction and uses only U1's services (C5); none opens its own.
// v2 (U5): an order's subtotal already counts only active and changed lines (C10; BR10.1, BR3.11).
import type { Order, Services, Tx } from '../../context.ts';
import { AppError } from '../../errors.ts';

/** The bill of the table's open visit (entities: Bill). Never stored. */
export interface Bill {
  tableId: number;
  /** null when the table is free. */
  visitId: string | null;
  /** The visit's non-cancelled orders, oldest first (the Order of C3, as it is). */
  orders: Order[];
  totalCents: number;
  /** Numbers of the orders still Pending or Preparing. */
  openOrders: number[];
  /** Every order of the visit, cancelled ones included. */
  orderCount: number;
  canClose: boolean;
}

/** The answer to a successful close (entities: CloseResult). */
export interface CloseResult {
  tableId: number;
  visitId: string;
  closedAt: string;
}

export type BillingDeps = Pick<Services, 'tables' | 'ordering' | 'liveUpdates'> & {
  /** v2 (U5): Calls, read at close time (BR7.4); absent when the Calls component is not mounted. */
  calls?: Services['calls'];
};

const isOpen = (order: Order) => order.status === 'PENDING' || order.status === 'PREPARING';

/** BR1.1 to BR1.3: the bill worked out from a visit's orders (oldest first, as listVisitOrders answers them). */
export function buildBill(tableId: number, visitId: string | null, visitOrders: Order[]): Bill {
  const orders = [...visitOrders].filter((order) => order.status !== 'CANCELLED').sort((a, b) => a.number - b.number);
  const openOrders = orders.filter(isOpen).map((order) => order.number);
  return {
    tableId,
    visitId,
    orders,
    totalCents: orders.reduce((sum, order) => sum + order.subtotalCents, 0),
    openOrders,
    orderCount: visitOrders.length,
    canClose: visitOrders.length > 0 && openOrders.length === 0,
  };
}

export function ordersStillOpen(openOrders: number[]): AppError {
  const named = openOrders.map((number) => `#${number}`).join(', ');
  return new AppError(
    'ORDERS_STILL_OPEN',
    `The table can't close while an order is still open (${named}). Close it once every order is Completed or Cancelled.`,
    409,
    { openOrders },
  );
}

export function noOrders(): AppError {
  return new AppError('NO_ORDERS', 'There is nothing to close: the table has no orders.', 409);
}

export function tableAlreadyClosed(currentVisitId: string | null): AppError {
  return new AppError('TABLE_CLOSED', 'This table visit is already closed.', 409, { currentVisitId });
}

export function createBillingService(services: BillingDeps) {
  /** BR1.1 to BR1.4: the table id is already checked; a free table answers an empty bill. */
  function getBill(tx: Tx, tableId: number): Bill {
    const visitId = services.tables.getCurrentVisitId(tx, tableId);
    if (!visitId) return buildBill(tableId, null, []);
    return buildBill(tableId, visitId, services.ordering.listVisitOrders(tx, visitId));
  }

  /**
   * BR2.1, BR2.4: inside the caller's write-locked transaction, check in this order and refuse with the first
   * that applies; otherwise close the visit and publish table.closed in the same transaction.
   */
  function closeTable(tx: Tx, tableId: number, visitId: string): CloseResult {
    const currentVisitId = services.tables.getCurrentVisitId(tx, tableId);
    if (currentVisitId === null || currentVisitId !== visitId) throw tableAlreadyClosed(currentVisitId);

    const visitOrders = services.ordering.listVisitOrders(tx, visitId);
    const openOrders = visitOrders.filter(isOpen).map((order) => order.number);
    if (openOrders.length > 0) throw ordersStillOpen(openOrders);
    // Defensive: U1 opens a visit only together with its first order.
    if (visitOrders.length === 0) throw noOrders();

    // v2 (BR7.4): the visit's open calls end in the same transaction, each publishing call.done (reason closed).
    services.calls?.endForVisit(tx, visitId);
    const { closedAt } = services.tables.closeVisit(tx, visitId);
    services.liveUpdates.publish(tx, { type: 'table.closed', tableId, data: { visitId, closedAt } });
    return { tableId, visitId, closedAt };
  }

  return { getBill, closeTable };
}

export type BillingService = ReturnType<typeof createBillingService>;
