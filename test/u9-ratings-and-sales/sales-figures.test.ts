// U9 one day's Sales figures (BR29.2, NFR6): takings, best sellers, the average time and the all-cancelled day.
import { describe, expect, it } from 'vitest';
import type { Order, OrderStatus } from '../../server/context.ts';
import type { VisitBillLine } from '../../server/components/billing/visitBill.ts';
import { averageMinutesToCompleted, dayFigures, topDishes, type VisitFacts } from '../../server/components/sales-report/figures.ts';

const NAMES: Record<string, string> = {
  'chicken-burger': 'Chicken Burger',
  'margherita-pizza': 'Margherita Pizza',
  'fresh-lemonade': 'Fresh Lemonade',
  'iced-coffee': 'Iced Coffee',
};
const nameOf = (itemId: string, lineName: string) => NAMES[itemId] ?? lineName;

let n = 0;
function order(status: OrderStatus, placedAt: string, statusChangedAt: string): Order {
  n += 1;
  return { number: n, tableId: 4, visitId: 'v', status, isNew: false, placedAt, statusChangedAt, lines: [], subtotalCents: 0 };
}

const line = (itemId: string, quantity: number, lineTotalCents: number): VisitBillLine => ({
  orderNumber: 1,
  lineId: `${itemId}-${quantity}-${lineTotalCents}`,
  itemId,
  itemName: NAMES[itemId] ?? itemId,
  quantity,
  lineTotalCents,
  state: 'active',
});

function visit(lines: VisitBillLine[], orders: Order[], totalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0)): VisitFacts {
  return {
    visit: { visitId: `visit-${n}`, tableId: 4, openedAt: '2026-12-08T12:00:00.000Z', closedAt: '2026-12-08T13:00:00.000Z' },
    bill: { lines, totalCents },
    orders,
  };
}

const completed = (minutes: number, seconds = 0) =>
  order('COMPLETED', '2026-12-08T12:00:00.000Z', new Date(Date.parse('2026-12-08T12:00:00.000Z') + minutes * 60_000 + seconds * 1000).toISOString());

describe('Sales figures (U9, BR29.2)', () => {
  it('adds the bill totals in whole cents (NFR6)', () => {
    const day = dayFigures('2026-12-08', [visit([line('chicken-burger', 1, 1350)], [completed(10)], 1350), visit([line('iced-coffee', 3, 1365)], [completed(5)], 1365)], nameOf);
    expect(day.takingsCents).toBe(2715);
    expect(Number.isInteger(day.takingsCents)).toBe(true);
    expect(day.visits).toBe(2);
  });

  it('ranks best sellers by quantity, then takings, then name; 3 at most, across visits', () => {
    const dishes = topDishes(
      [
        visit([line('chicken-burger', 2, 2700), line('iced-coffee', 2, 900)], []),
        visit([line('fresh-lemonade', 2, 900), line('margherita-pizza', 1, 1200), line('margherita-pizza', 1, 1200)], []),
        visit([line('iced-coffee', 1, 450), line('chicken-burger', 1, 1350)], []),
      ],
      nameOf,
    );
    // quantity first (burger and coffee 3), then takings (burger before coffee; pizza before lemonade at 2)
    expect(dishes).toEqual([
      { itemId: 'chicken-burger', name: 'Chicken Burger', quantity: 3 },
      { itemId: 'iced-coffee', name: 'Iced Coffee', quantity: 3 },
      { itemId: 'margherita-pizza', name: 'Margherita Pizza', quantity: 2 },
    ]);
    // equal quantity and takings: by name
    const tied = topDishes([visit([line('iced-coffee', 2, 900), line('fresh-lemonade', 2, 900)], [])], nameOf);
    expect(tied.map((d) => d.name)).toEqual(['Fresh Lemonade', 'Iced Coffee']);
  });

  it('rounds the average order-to-Completed time to the nearest whole minute', () => {
    expect(averageMinutesToCompleted([completed(12), completed(13)])).toBe(13); // 12.5 -> 13
    expect(averageMinutesToCompleted([completed(12, 29)])).toBe(12);
    expect(averageMinutesToCompleted([completed(12, 30)])).toBe(13);
  });

  it('answers null ("n/a") when no order was Completed; Pending, Preparing and Cancelled orders do not count', () => {
    expect(averageMinutesToCompleted([order('CANCELLED', '2026-12-08T12:00:00.000Z', '2026-12-08T12:30:00.000Z'), order('PREPARING', '2026-12-08T12:00:00.000Z', '2026-12-08T12:05:00.000Z')])).toBeNull();
    expect(averageMinutesToCompleted([completed(10), order('CANCELLED', '2026-12-08T12:00:00.000Z', '2026-12-08T14:00:00.000Z')])).toBe(10);
  });

  it('a day with no visits is 0, $0.00, no best sellers and n/a, and not "all cancelled"', () => {
    expect(dayFigures('2026-12-06', [], nameOf)).toEqual({
      date: '2026-12-06',
      visits: 0,
      takingsCents: 0,
      topDishes: [],
      avgMinutesToCompleted: null,
      allCancelled: false,
    });
  });

  it('a day whose visits had only cancelled orders: $0.00, no best sellers, n/a and allCancelled', () => {
    const cancelled = order('CANCELLED', '2026-12-03T12:00:00.000Z', '2026-12-03T12:02:00.000Z');
    const day = dayFigures('2026-12-03', [visit([], [cancelled], 0), visit([], [order('CANCELLED', '2026-12-03T13:00:00.000Z', '2026-12-03T13:01:00.000Z')], 0)], nameOf);
    expect(day).toMatchObject({ visits: 2, takingsCents: 0, topDishes: [], avgMinutesToCompleted: null, allCancelled: true });
    const mixed = dayFigures('2026-12-03', [visit([], [cancelled], 0), visit([line('iced-coffee', 1, 450)], [completed(4)])], nameOf);
    expect(mixed.allCancelled).toBe(false);
  });

  it('counts a negative gap (a clock change) as 0 minutes (NFR7)', () => {
    const backwards = order('COMPLETED', '2026-10-25T01:30:00.000Z', '2026-10-25T01:10:00.000Z');
    expect(averageMinutesToCompleted([backwards])).toBe(0);
    expect(averageMinutesToCompleted([backwards, completed(20)])).toBe(10);
  });

  it('leaves removed lines out of best sellers: only the bill lines count, and a dish off the menu keeps its line name', () => {
    // A removed line is never on a visit's bill (getVisitBill), so a dish that only had removed lines is absent.
    const dishes = topDishes([visit([line('iced-coffee', 1, 450), { ...line('old-special', 5, 0), itemName: 'Old Special' }], [])], nameOf);
    expect(dishes.map((d) => [d.name, d.quantity])).toEqual([
      ['Old Special', 5],
      ['Iced Coffee', 1],
    ]);
    expect(topDishes([visit([], [])], nameOf)).toEqual([]);
  });
});
