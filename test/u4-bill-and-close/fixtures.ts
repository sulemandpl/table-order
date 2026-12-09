// U4 test fixtures: orders placed, moved and cancelled through U1's services (never written to the database
// directly), and the Bill and Order shapes for the screen-logic tests.
import type { Order, OrderStatus, ServerContext } from '../../server/context.ts';
import { cancelOrder, moveOrder, placeOrder } from '../../server/components/ordering/service.ts';
import { createBillingService } from '../../server/components/billing/service.ts';
import { placement } from '../u1-walking-skeleton/fixtures.ts';

export { appErrorOf, newKey, parseSse, placement, useFreshApp } from '../u1-walking-skeleton/fixtures.ts';

export function place(ctx: ServerContext, tableId: number, lines: Array<[string, number]>, visitId: string | null = null): Order {
  return ctx.withWriteTransaction((tx) => placeOrder(ctx, tx, tableId, placement(lines, { visitId })).order);
}

export function move(ctx: ServerContext, number: number, from: OrderStatus, to: OrderStatus): Order {
  return ctx.withWriteTransaction((tx) => moveOrder(ctx, tx, String(number), { from, to }));
}

export function complete(ctx: ServerContext, number: number): Order {
  move(ctx, number, 'PENDING', 'PREPARING');
  return move(ctx, number, 'PREPARING', 'COMPLETED');
}

export function cancel(ctx: ServerContext, tableId: number, number: number): Order {
  return ctx.withWriteTransaction((tx) => cancelOrder(ctx, tx, tableId, String(number)));
}

export function billing(ctx: ServerContext) {
  return createBillingService(ctx.services);
}

/** The live events stored so far, oldest first. */
export function storedEvents(ctx: ServerContext): Array<{ type: string; tableId: number | null; data: Record<string, unknown> }> {
  return ctx.withReadTransaction((tx) =>
    tx
      .all<{ type: string; table_id: number | null; payload: string }>('SELECT type, table_id, payload FROM events ORDER BY sequence')
      .map((row) => ({ type: row.type, tableId: row.table_id, data: JSON.parse(row.payload) as Record<string, unknown> })),
  );
}

/** One order as the bill screen receives it (contract C3). */
export function billOrder(number: number, status: OrderStatus, lines: Array<[string, number, number]>): Order {
  // v2 (U5): lines carry C10's fields beside v1's (BR3.10); a line without options looks as in v1.
  const views = lines.map(([itemName, unitPriceCents, quantity], index) => ({
    lineId: `line-${number}-${index + 1}`,
    itemId: itemName.toLowerCase().replace(/[^a-z]+/g, '-'),
    itemName,
    name: itemName,
    unitPriceCents,
    priceCents: unitPriceCents,
    quantity,
    lineTotalCents: unitPriceCents * quantity,
    options: [],
    state: 'active' as const,
    removedReason: null,
    replacedBy: null,
  }));
  return {
    number,
    tableId: 2,
    visitId: 'v-2',
    status,
    isNew: status === 'PENDING',
    placedAt: '2026-12-05T12:00:00.000Z',
    statusChangedAt: '2026-12-05T12:00:00.000Z',
    lines: views,
    subtotalCents: views.reduce((sum, line) => sum + line.lineTotalCents, 0),
  };
}
