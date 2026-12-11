// U9's local-day helper (BR31.3, NFR7; BR29.1, BR29.3, BR29.4). This file alone runs in a time zone with
// daylight saving (Europe/London: 23-hour day on 29 Mar 2026, 25-hour day on 25 Oct 2026), set through
// process.env.TZ and put back when it ends.
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { addDays, dayRange, isRealDate, lastDays, localDate, now, setClockForTests, today } from '../../server/components/sales-report/localDay.ts';

const HOUR = 3_600_000;
const originalTz = process.env.TZ;

beforeAll(() => {
  process.env.TZ = 'Europe/London';
});
afterAll(() => {
  if (originalTz === undefined) delete process.env.TZ;
  else process.env.TZ = originalTz;
});
afterEach(() => setClockForTests(0));

const hoursIn = (date: string) => {
  const { fromIso, toIso } = dayRange(date);
  return (Date.parse(toIso) - Date.parse(fromIso)) / HOUR;
};

describe('Local days (U9, BR31.3)', () => {
  it('gives the local date of a time: 23:59 local is still that day, 00:00 local is the next (summer time, UTC+1)', () => {
    expect(localDate('2026-07-08T22:59:00.000Z')).toBe('2026-07-08'); // 23:59 in London
    expect(localDate('2026-07-08T23:00:00.000Z')).toBe('2026-07-09'); // 00:00 in London
    expect(localDate(new Date('2026-12-08T23:59:59.999Z'))).toBe('2026-12-08'); // winter, UTC+0
  });

  it('makes a day run from local midnight to the next: 23 hours when the clocks go forward, 25 when they go back', () => {
    expect(hoursIn('2026-03-29')).toBe(23);
    expect(hoursIn('2026-10-25')).toBe(25);
    expect(hoursIn('2026-12-08')).toBe(24);
    expect(dayRange('2026-07-09')).toEqual({ fromIso: '2026-07-08T23:00:00.000Z', toIso: '2026-07-09T23:00:00.000Z' });
  });

  it('lists 30 days newest first, today included, across a clock change and a month end', () => {
    const days = lastDays(30, '2026-04-10');
    expect(days).toHaveLength(30);
    expect(days[0]).toBe('2026-04-10');
    expect(days[29]).toBe('2026-03-12');
    expect(days).toContain('2026-03-29');
    expect(new Set(days).size).toBe(30);
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('accepts only real dates written YYYY-MM-DD', () => {
    expect(['2026-12-08', '2028-02-29', '2026-01-31'].every(isRealDate)).toBe(true);
    for (const text of ['2026-02-30', '2026-13-01', '2026-00-10', '2026-1-5', 'nonsense', '2026-12-08T00:00', '', 20261208, null]) {
      expect(isRealDate(text), String(text)).toBe(false);
    }
  });

  it("works out today from the moved clock: setClockForTests moves now() and today()", () => {
    const real = Date.now();
    setClockForTests(-2 * 24 * HOUR);
    expect(Math.abs(now().getTime() - (real - 2 * 24 * HOUR))).toBeLessThan(5_000);
    expect(today()).toBe(localDate(new Date(now().getTime())));
    expect(today()).toBe(addDays(localDate(new Date()), -2));
  });

  it('refuses to move the clock outside NODE_ENV=test, and keeps real time', () => {
    const env = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      expect(() => setClockForTests(HOUR)).toThrow(/NODE_ENV is test/);
    } finally {
      process.env.NODE_ENV = env;
    }
    expect(Math.abs(now().getTime() - Date.now())).toBeLessThan(5_000);
    expect(() => setClockForTests(Number.NaN)).toThrow(/finite/);
  });
});
