// U9 Sales view (BR29.2, BR30.3, NFR6, NFR7): money, day labels, the row words and the chart.
import { describe, expect, it } from 'vitest';
import {
  CHART,
  averageText,
  chartOf,
  dayCellText,
  dayLabel,
  money,
  rangeText,
  sellersText,
  timeText,
  todayOf,
  visitsHeading,
  type SalesDay,
} from '../../client/src/sales/salesView.ts';

const day = (date: string, takingsCents: number, overrides: Partial<SalesDay> = {}): SalesDay => ({
  date,
  visits: takingsCents > 0 ? 1 : 0,
  takingsCents,
  topDishes: [],
  avgMinutesToCompleted: null,
  allCancelled: false,
  ...overrides,
});

describe('Sales view (U9)', () => {
  it('shows whole cents as dollars with thousands separators (NFR6)', () => {
    expect([0, 5, 23150, 121300, 100000050].map(money)).toEqual(['$0.00', '$0.05', '$231.50', '$1,213.00', '$1,000,000.50']);
  });

  it('labels days like the mockup: "Tue 8 Dec", today marked, and the chart range', () => {
    expect(dayLabel('2026-12-08')).toBe('Tue 8 Dec');
    expect(dayCellText('2026-12-10', '2026-12-10')).toBe('Thu 10 Dec · today');
    expect(dayCellText('2026-12-06', '2026-12-10')).toBe('Sun 6 Dec');
    expect(rangeText(['2026-12-10', '2026-11-11'])).toBe('11 Nov to 10 Dec 2026');
    expect(visitsHeading(7, 45500)).toBe('7 visits · $455.00');
    expect(visitsHeading(1, 1200)).toBe('1 visit · $12.00');
  });

  it('writes best sellers, "—", "— (every order was cancelled)", the minutes and "n/a"', () => {
    const names = [{ itemId: 'a', name: 'Chicken Burger', quantity: 3 }, { itemId: 'b', name: 'Fresh Lemonade', quantity: 2 }];
    expect(sellersText(day('2026-12-09', 100, { topDishes: names }))).toBe('Chicken Burger, Fresh Lemonade');
    expect(sellersText(day('2026-12-06', 0))).toBe('—');
    expect(sellersText(day('2026-12-03', 0, { visits: 2, allCancelled: true }))).toBe('— (every order was cancelled)');
    expect(averageText(13)).toBe('13 min');
    expect(averageText(null)).toBe('n/a');
  });

  it('draws 30 bars oldest first, scaled to the highest day, with today marked and an empty day at 0', () => {
    const days = Array.from({ length: 30 }, (_u, i) => {
      const date = new Date(2026, 11, 10 - i);
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      return day(iso, i === 3 ? 0 : i === 5 ? 100000 : 50000);
    });
    const chart = chartOf(days, todayOf(days));
    expect(chart.bars).toHaveLength(30);
    expect(chart.bars[0].date).toBe('2026-11-11');
    expect(chart.bars[29]).toMatchObject({ date: '2026-12-10', today: true, height: 75 });
    expect(chart.bars.filter((bar) => bar.today)).toHaveLength(1);
    expect(chart.bars.find((bar) => bar.date === '2026-12-05')).toMatchObject({ height: 150, y: 20 });
    expect(chart.bars.find((bar) => bar.date === '2026-12-07')).toMatchObject({ height: 0, y: 170 });
    expect(chart.labels.map((label) => label.text)).toEqual(['11 Nov', '18 Nov', '25 Nov', '2 Dec', '10 Dec']);
  });

  it("regression: the chart's last weekly label never sits on top of today's label", () => {
    const days = Array.from({ length: 30 }, (_u, i) => {
      const date = new Date(2026, 11, 10 - i);
      const iso = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      return day(iso, 1000);
    });
    const xs = chartOf(days, todayOf(days)).labels.map((label) => label.x);
    for (let i = 1; i < xs.length; i += 1) expect(xs[i] - xs[i - 1], `labels ${i - 1} and ${i}`).toBeGreaterThanOrEqual(4 * CHART.step);
  });

  it('draws no bar heights when every day is empty, and shows times as local HH:MM', () => {
    const chart = chartOf([day('2026-12-10', 0), day('2026-12-09', 0)], '2026-12-10');
    expect(chart.bars.every((bar) => bar.height === 0)).toBe(true);
    const local = new Date(2026, 11, 8, 21, 2);
    expect(timeText(local.toISOString())).toBe('21:02');
    expect(todayOf([])).toBe('');
  });
});
