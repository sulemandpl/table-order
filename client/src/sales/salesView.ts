// The Sales screens' words and chart (U9; BR29.2, BR30.3, NFR6, NFR7): money in whole cents as "$1,213.00", day
// labels such as "Tue 8 Dec", "n/a", "—", "— (every order was cancelled)", and the bars of "Takings by day".
// Pure functions, so they are tested without a browser.

export interface TopDish {
  itemId: string;
  name: string;
  quantity: number;
}

export interface SalesDay {
  date: string;
  visits: number;
  takingsCents: number;
  topDishes: TopDish[];
  avgMinutesToCompleted: number | null;
  allCancelled?: boolean;
}

export interface SalesVisit {
  visitId: string;
  tableId: number;
  openedAt: string;
  closedAt: string;
  totalCents: number;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** NFR6: whole cents as US dollars with thousands separators, for example 121300 -> "$1,213.00". */
export function money(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  const whole = Math.abs(Math.round(cents));
  const dollars = String(Math.floor(whole / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}$${dollars}.${String(whole % 100).padStart(2, '0')}`;
}

function partsOf(date: string): [number, number, number] {
  const [year, month, day] = date.split('-').map(Number);
  return [year, month, day];
}

/** "2026-12-08" -> "Tue 8 Dec" (the calendar date's own weekday, in any time zone). */
export function dayLabel(date: string): string {
  const [year, month, day] = partsOf(date);
  const weekday = new Date(year, month - 1, day).getDay();
  return `${WEEKDAYS[weekday]} ${day} ${MONTHS[month - 1]}`;
}

/** The Day cell: "Thu 10 Dec · today" for today, else the day label. */
export function dayCellText(date: string, today: string): string {
  return date === today ? `${dayLabel(date)} · today` : dayLabel(date);
}

/** "2026-11-10" -> "10 Nov". */
export function shortDate(date: string): string {
  const [, month, day] = partsOf(date);
  return `${day} ${MONTHS[month - 1]}`;
}

/** The chart's sub-heading range, oldest to newest: "11 Nov to 10 Dec 2026". */
export function rangeText(dates: string[]): string {
  if (dates.length === 0) return '';
  const sorted = [...dates].sort();
  const last = sorted[sorted.length - 1];
  return `${shortDate(sorted[0])} to ${shortDate(last)} ${partsOf(last)[0]}`;
}

/** Best sellers: the names, "—" for a day without visits, "— (every order was cancelled)" when all were. */
export function sellersText(day: SalesDay): string {
  if (day.allCancelled) return '— (every order was cancelled)';
  if (day.topDishes.length === 0) return '—';
  return day.topDishes.map((dish) => dish.name).join(', ');
}

/** "13 min", or "n/a" when no order was Completed. */
export function averageText(minutes: number | null): string {
  return minutes === null ? 'n/a' : `${minutes} min`;
}

/** NFR7: a time as the restaurant's local "21:02". */
export function timeText(iso: string): string {
  const time = new Date(iso);
  return `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`;
}

/** The day page heading: "7 visits · $455.00", "1 visit · $12.00". */
export function visitsHeading(count: number, takingsCents: number): string {
  return `${count} ${count === 1 ? 'visit' : 'visits'} · ${money(takingsCents)}`;
}

export interface ChartBar {
  date: string;
  x: number;
  y: number;
  width: number;
  height: number;
  today: boolean;
}

export interface Chart {
  width: number;
  height: number;
  baseline: number;
  bars: ChartBar[];
  labels: Array<{ x: number; text: string }>;
}

export const CHART = { width: 900, height: 200, baseline: 170, top: 20, step: 30, barWidth: 18 } as const;

/**
 * BR30.3: the 30 bars, oldest on the left, scaled to the highest takings; today's bar is marked. A label every 7
 * days from the oldest, and one under today; a weekly label closer than LABEL_GAP bars to today's is dropped, so
 * the two never overlap (each label is about 4 bars wide at 11 px).
 */
const LABEL_GAP = 4;

export function chartOf(days: SalesDay[], today: string): Chart {
  const oldestFirst = [...days].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const max = Math.max(0, ...oldestFirst.map((day) => day.takingsCents));
  const room = CHART.baseline - CHART.top;
  const bars = oldestFirst.map((day, index) => {
    const height = max === 0 ? 0 : Math.round((day.takingsCents / max) * room);
    return {
      date: day.date,
      x: 6 + index * CHART.step,
      y: CHART.baseline - height,
      width: CHART.barWidth,
      height,
      today: day.date === today,
    };
  });
  const labels = bars
    .filter((_bar, index) => index === bars.length - 1 || (index % 7 === 0 && bars.length - 1 - index >= LABEL_GAP))
    .map((bar) => ({ x: bar.x, text: shortDate(bar.date) }));
  return { width: CHART.width, height: CHART.height, baseline: CHART.baseline, bars, labels };
}

/** Today, as the server counts it: the newest of the 30 days it answered (NFR7: the restaurant's local day). */
export function todayOf(days: SalesDay[]): string {
  return days.reduce((newest, day) => (day.date > newest ? day.date : newest), '');
}
