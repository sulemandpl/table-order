// SalesReport rules (U9; W3, W4; BR29.1 to BR29.4): the last 30 local days and one day's visits, worked out from
// closed visits, their bills and orders every time they are asked, in the caller's read transaction, with nothing
// stored [Q6]. Tables, Billing, Ordering and Menu are read only through their services (C14).
import type { ItemFacts, Order, ServerContext, Tx } from '../../context.ts';
import { validationFailed } from '../../errors.ts';
import type { VisitBill } from '../billing/visitBill.ts';
import type { ClosedVisit } from '../tables/closedVisits.ts';
import { dayFigures, type SalesDay, type VisitFacts } from './figures.ts';
import { dayRange, isRealDate, lastDays, localDate } from './localDay.ts';

/** BR29.3: the day list covers 30 local days, today included. */
export const DAY_COUNT = 30;

/** entities: SalesVisit. */
export interface SalesVisit {
  visitId: string;
  tableId: number;
  openedAt: string;
  closedAt: string;
  totalCents: number;
}

/** C18 GET /api/sales/days/{date}, with the additive takingsCents for the page heading. */
export interface SalesDayVisits {
  date: string;
  visits: SalesVisit[];
  takingsCents: number;
}

interface Reads {
  listClosedVisits(tx: Tx, fromIso: string, toIso: string): ClosedVisit[];
  getVisitBill(tx: Tx, visitId: string): VisitBill;
  listVisitOrders(tx: Tx, visitId: string): Order[];
  getItemFacts(tx: Tx, itemIds: string[]): ItemFacts[];
}

export function createSalesReportService(ctx: ServerContext) {
  const reads = (): Reads => {
    const tables = ctx.services.tables as unknown as Pick<Reads, 'listClosedVisits'>;
    const billing = ctx.services.billing as unknown as Pick<Reads, 'getVisitBill'>;
    return {
      listClosedVisits: (tx, fromIso, toIso) => tables.listClosedVisits(tx, fromIso, toIso),
      getVisitBill: (tx, visitId) => billing.getVisitBill(tx, visitId),
      listVisitOrders: (tx, visitId) => ctx.services.ordering.listVisitOrders(tx, visitId),
      getItemFacts: (tx, itemIds) => ctx.services.menu.getItemFacts(tx, itemIds),
    };
  };

  function factsOf(tx: Tx, visits: ClosedVisit[]): VisitFacts[] {
    const r = reads();
    return visits.map((visit) => ({ visit, bill: r.getVisitBill(tx, visit.visitId), orders: r.listVisitOrders(tx, visit.visitId) }));
  }

  /** A dish's current menu name, or the line's own name when it has left the menu. */
  function namer(tx: Tx, facts: VisitFacts[]): (itemId: string, lineName: string) => string {
    const ids = [...new Set(facts.flatMap((fact) => fact.bill.lines.map((line) => line.itemId)))];
    const names = new Map(reads().getItemFacts(tx, ids).map((fact) => [fact.itemId, fact.name]));
    return (itemId, lineName) => names.get(itemId) ?? lineName;
  }

  /** BR29.3: the last 30 local days, newest first, every one listed even when empty; one read of the whole range. */
  function days(tx: Tx): { days: SalesDay[] } {
    const dates = lastDays(DAY_COUNT);
    const from = dayRange(dates[dates.length - 1]).fromIso;
    const to = dayRange(dates[0]).toIso;
    const facts = factsOf(tx, reads().listClosedVisits(tx, from, to));
    const nameOf = namer(tx, facts);
    const byDate = new Map<string, VisitFacts[]>();
    for (const fact of facts) {
      const date = localDate(fact.visit.closedAt);
      byDate.set(date, [...(byDate.get(date) ?? []), fact]);
    }
    return { days: dates.map((date) => dayFigures(date, byDate.get(date) ?? [], nameOf)) };
  }

  /** BR29.4: a real YYYY-MM-DD date within the 30 days, else VALIDATION_FAILED. */
  function readDate(raw: unknown): string {
    if (!isRealDate(raw)) {
      throw validationFailed('The day must be a real date written YYYY-MM-DD.', { field: 'date' });
    }
    const dates = lastDays(DAY_COUNT);
    if (!dates.includes(raw)) {
      throw validationFailed(`Only the last ${DAY_COUNT} days can be opened: ${dates[dates.length - 1]} to ${dates[0]}.`, {
        field: 'date',
        from: dates[dates.length - 1],
        to: dates[0],
      });
    }
    return raw;
  }

  /** BR29.4: one day's closed visits, latest closed first, each with its bill total. */
  function day(tx: Tx, rawDate: unknown): SalesDayVisits {
    const date = readDate(rawDate);
    const { fromIso, toIso } = dayRange(date);
    const r = reads();
    const visits = r
      .listClosedVisits(tx, fromIso, toIso)
      .map((visit) => ({ ...visit, totalCents: r.getVisitBill(tx, visit.visitId).totalCents }))
      .reverse();
    return { date, visits, takingsCents: visits.reduce((sum, visit) => sum + visit.totalCents, 0) };
  }

  return { days, day, readDate };
}

export type SalesReportService = ReturnType<typeof createSalesReportService>;
