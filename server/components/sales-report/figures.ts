// One day's Sales figures (U9; BR29.2, NFR6): from the visits closed that day, their bills and their orders. Pure
// functions over what SalesReport read, so the rules are tested without a database.
import type { Order } from '../../context.ts';
import type { VisitBill } from '../billing/visitBill.ts';
import type { ClosedVisit } from '../tables/closedVisits.ts';

/** One closed visit with its bill and every order (cancelled ones included). */
export interface VisitFacts {
  visit: ClosedVisit;
  bill: VisitBill;
  orders: Order[];
}

export interface TopDish {
  itemId: string;
  name: string;
  quantity: number;
}

/** entities: SalesDay (C18 days[], with the additive allCancelled). */
export interface SalesDay {
  date: string;
  visits: number;
  takingsCents: number;
  topDishes: TopDish[];
  avgMinutesToCompleted: number | null;
  allCancelled: boolean;
}

export const TOP_DISHES = 3;

/** Best sellers: billed quantity by dish (removed lines and cancelled orders are not on a bill), then takings, then name. */
export function topDishes(visits: VisitFacts[], nameOf: (itemId: string, lineName: string) => string): TopDish[] {
  const byDish = new Map<string, { itemId: string; name: string; quantity: number; takingsCents: number }>();
  for (const { bill } of visits) {
    for (const line of bill.lines) {
      const dish = byDish.get(line.itemId) ?? { itemId: line.itemId, name: nameOf(line.itemId, line.itemName), quantity: 0, takingsCents: 0 };
      dish.quantity += line.quantity;
      dish.takingsCents += line.lineTotalCents;
      byDish.set(line.itemId, dish);
    }
  }
  return [...byDish.values()]
    .sort((a, b) => b.quantity - a.quantity || b.takingsCents - a.takingsCents || a.name.localeCompare(b.name) || a.itemId.localeCompare(b.itemId))
    .slice(0, TOP_DISHES)
    .map(({ itemId, name, quantity }) => ({ itemId, name, quantity }));
}

/**
 * The mean of (statusChangedAt - placedAt) over Completed orders, in whole minutes (rounded to the nearest); a
 * negative gap (a clock change) counts as 0; null when no order was Completed.
 */
export function averageMinutesToCompleted(orders: Order[]): number | null {
  const gaps = orders
    .filter((order) => order.status === 'COMPLETED')
    .map((order) => Math.max(0, Date.parse(order.statusChangedAt) - Date.parse(order.placedAt)))
    .filter((gap) => Number.isFinite(gap));
  if (gaps.length === 0) return null;
  const meanMs = gaps.reduce((sum, gap) => sum + gap, 0) / gaps.length;
  return Math.round(meanMs / 60_000);
}

/** BR29.2: the day's row. A day with no visits is 0, $0.00, no best sellers and null. */
export function dayFigures(date: string, visits: VisitFacts[], nameOf: (itemId: string, lineName: string) => string): SalesDay {
  const orders = visits.flatMap((facts) => facts.orders);
  return {
    date,
    visits: visits.length,
    takingsCents: visits.reduce((sum, facts) => sum + facts.bill.totalCents, 0),
    topDishes: topDishes(visits, nameOf),
    avgMinutesToCompleted: averageMinutesToCompleted(orders),
    allCancelled: visits.length > 0 && orders.length > 0 && orders.every((order) => order.status === 'CANCELLED'),
  };
}
