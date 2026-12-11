// The one local-day helper of U9 (BR31.3, NFR7): "now", the restaurant's local date of a time, and a local day's
// start and end. Ratings and SalesReport both read it. Local means the server's own time zone. A day runs from
// local midnight to the next local midnight, worked out from the calendar date, so a daylight-saving day is 23 or
// 25 hours long. The clock can be moved only by tests (NODE_ENV=test), never in a running app.

let offsetMs = 0;

/** Now, moved by the test offset (0 outside tests). */
export function now(): Date {
  return new Date(Date.now() + offsetMs);
}

export function nowIso(): string {
  return now().toISOString();
}

/** Tests only: moves "now" `ms` milliseconds from real time (0 puts it back). Throws outside NODE_ENV=test. */
export function setClockForTests(ms: number): void {
  if (process.env.NODE_ENV !== 'test') throw new Error('The U9 clock can only be moved when NODE_ENV is test.');
  if (!Number.isFinite(ms)) throw new Error('The clock offset must be a finite number of milliseconds.');
  offsetMs = ms;
}

const pad = (value: number) => String(value).padStart(2, '0');

function dateOf(day: Date): string {
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** The local YYYY-MM-DD of a time (an ISO string or a Date). */
export function localDate(time: string | Date): string {
  const day = typeof time === 'string' ? new Date(time) : time;
  if (Number.isNaN(day.getTime())) throw new Error(`Not a time: ${String(time)}`);
  return dateOf(day);
}

/** Today's local date, from the clock above. */
export function today(): string {
  return localDate(now());
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True only for a real calendar date written YYYY-MM-DD (2026-02-30 and 2026-1-5 are not). */
export function isRealDate(text: unknown): text is string {
  if (typeof text !== 'string') return false;
  const match = DATE_PATTERN.exec(text);
  if (!match) return false;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  if (month < 1 || month > 12 || day < 1) return false;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return day <= daysInMonth;
}

function partsOf(date: string): [number, number, number] {
  if (!isRealDate(date)) throw new Error(`Not a real date: ${date}`);
  const [year, month, day] = date.split('-').map(Number);
  return [year, month, day];
}

/** The local date `days` days after `date` (negative for before). */
export function addDays(date: string, days: number): string {
  const [year, month, day] = partsOf(date);
  return dateOf(new Date(year, month - 1, day + days));
}

/** BR29.1: a local day's start (local midnight) and the next day's start, as UTC ISO strings: [fromIso, toIso). */
export function dayRange(date: string): { fromIso: string; toIso: string } {
  const [year, month, day] = partsOf(date);
  return {
    fromIso: new Date(year, month - 1, day).toISOString(),
    toIso: new Date(year, month - 1, day + 1).toISOString(),
  };
}

/** BR29.3: the last `n` local dates, today first, then each day before it. */
export function lastDays(n: number, from: string = today()): string[] {
  return Array.from({ length: n }, (_unused, index) => addDays(from, -index));
}
