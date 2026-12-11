// U9 test fixtures: orders placed through Ordering's service (as U5 and U8 do), and visits on known days seeded
// straight into each test's own database: the order is placed for real, then its times, its status and its visit's
// opened and closed times are set to the day under test (unit-test-instructions: Mocking and stubbing).
import type { CreatedApp } from '../../server/app.ts';
import type { Order, OrderStatus, ServerContext } from '../../server/context.ts';
import type { ClosedVisit } from '../../server/components/tables/closedVisits.ts';
import type { VisitBill } from '../../server/components/billing/visitBill.ts';
import { placeV2, type V2Line } from '../u5-foundation/fixtures.ts';

export { appErrorOf, eventTypes, placeV2, storedEvents, useFreshApp } from '../u5-foundation/fixtures.ts';
export type { V2Line };

export const BURGER: V2Line = { itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:mild'] };
export const PIZZA: V2Line = { itemId: 'margherita-pizza', quantity: 1, choiceIds: ['spice:mild'] };
export const LEMONADE: V2Line = { itemId: 'fresh-lemonade', quantity: 1, choiceIds: ['size:regular'] };
export const COFFEE: V2Line = { itemId: 'iced-coffee', quantity: 1, choiceIds: ['size:regular'] };

export const ctxOf = (created: CreatedApp | ServerContext): ServerContext => ('ctx' in created ? created.ctx : created);

/** The Tables and Billing read answers U9 adds (C14), typed. */
export function tablesReads(ctx: ServerContext) {
  return ctx.services.tables as unknown as ServerContext['services']['tables'] & {
    listClosedVisits(tx: unknown, fromIso: string, toIso: string): ClosedVisit[];
    isLatestVisit(tx: unknown, tableId: number, visitId: string): boolean;
  };
}

export function billingReads(ctx: ServerContext) {
  return ctx.services.billing as unknown as { getVisitBill(tx: unknown, visitId: string): VisitBill; getBill(tx: unknown, tableId: number): { totalCents: number; visitId: string | null } };
}

/** A diner order on a table, joining its open visit when it has one. */
export function placeOn(ctx: ServerContext, tableId: number, lines: V2Line[]): Order {
  const visitId = ctx.withReadTransaction((tx) => ctx.services.tables.getCurrentVisitId(tx, tableId));
  return placeV2(ctx, tableId, lines, visitId);
}

/** Sets an order's status and times straight in the test database (seeding only). */
export function setOrder(ctx: ServerContext, number: number, status: OrderStatus, placedAt: string, statusChangedAt: string): void {
  ctx.withWriteTransaction((tx) =>
    tx.run('UPDATE orders SET status = ?, placed_at = ?, status_changed_at = ? WHERE number = ?', status, placedAt, statusChangedAt, number),
  );
}

/** Closes the table's open visit at `closedAt` (and sets its openedAt), straight in the test database. */
export function closeVisitAt(ctx: ServerContext, visitId: string, openedAt: string, closedAt: string): void {
  ctx.withWriteTransaction((tx) => {
    tx.run('UPDATE visits SET opened_at = ? WHERE id = ?', openedAt, visitId);
    tx.run('UPDATE visits SET closed_at = ? WHERE id = ? AND closed_at IS NULL', closedAt, visitId);
  });
}

export interface SeedOrder {
  lines: V2Line[];
  status?: OrderStatus;
  /** Minutes from placing to the status change (negative for a clock change). */
  minutes?: number;
}

/**
 * A visit on a known day: each order placed for real on the table, then given its status and times; the visit
 * opened at `openedAt` and closed at `closedAt`. Answers the visit id and its orders as placed.
 */
export function seedVisit(
  ctx: ServerContext,
  tableId: number,
  orders: SeedOrder[],
  times: { openedAt: Date; closedAt: Date },
): { visitId: string; orders: Order[] } {
  const placed: Order[] = [];
  for (const [index, seed] of orders.entries()) {
    const order = placeOn(ctx, tableId, seed.lines);
    placed.push(order);
    const placedAt = new Date(times.openedAt.getTime() + index * 60_000);
    const changedAt = new Date(placedAt.getTime() + (seed.minutes ?? 15) * 60_000);
    setOrder(ctx, order.number, seed.status ?? 'COMPLETED', placedAt.toISOString(), changedAt.toISOString());
  }
  const visitId = placed[0].visitId;
  closeVisitAt(ctx, visitId, times.openedAt.toISOString(), times.closedAt.toISOString());
  return { visitId, orders: placed };
}

/** A local time on a calendar day (YYYY-MM-DD) in this process's time zone. */
export function at(date: string, hours: number, minutes = 0): Date {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d, hours, minutes);
}

/** The local YYYY-MM-DD of `days` days before `date`. */
export function daysBefore(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const day = new Date(y, m - 1, d - days);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}
