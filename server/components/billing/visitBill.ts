// Billing read answer added and owned by U9 (C14; BR27.2, BR29.2): the bill of any visit, open or closed, with the
// table bill's own rules: orders not cancelled, and only their active and changed lines. Billing's service list
// exposes getVisitBill; it reads orders only through Ordering's listVisitOrders, inside the caller's transaction.
import type { LineState, Order, Services, Tx } from '../../context.ts';
import { buildBill } from './service.ts';

/** One billed line of a visit, in bill order (orders oldest first, lines in their order). */
export interface VisitBillLine {
  orderNumber: number;
  lineId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  lineTotalCents: number;
  state: Exclude<LineState, 'removed'>;
}

export interface VisitBill {
  lines: VisitBillLine[];
  totalCents: number;
}

/** The visit's bill from its orders (as listVisitOrders answers them); the total is the table bill's (buildBill). */
export function visitBillFrom(visitId: string, orders: Order[]): VisitBill {
  const bill = buildBill(orders[0]?.tableId ?? 0, visitId, orders);
  const lines: VisitBillLine[] = [];
  for (const order of bill.orders) {
    for (const line of order.lines) {
      if (line.state === 'removed') continue;
      lines.push({
        orderNumber: order.number,
        lineId: line.lineId,
        itemId: line.itemId,
        itemName: line.itemName,
        quantity: line.quantity,
        lineTotalCents: line.lineTotalCents,
        state: line.state,
      });
    }
  }
  return { lines, totalCents: bill.totalCents };
}

export function createVisitBill(services: Pick<Services, 'ordering'>) {
  return {
    /** C14: the lines and total of a visit, open or closed; an unknown visit has no orders and an empty bill. */
    getVisitBill(tx: Tx, visitId: string): VisitBill {
      return visitBillFrom(visitId, services.ordering.listVisitOrders(tx, visitId));
    },
  };
}
