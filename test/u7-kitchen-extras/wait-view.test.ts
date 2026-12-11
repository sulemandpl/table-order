// U7 ticket timers (US9.1; BR17.1 to BR17.3): whole minutes on the board's clock, amber "Waiting long" from 10,
// red "Late" from 20, nothing for Completed or Cancelled tickets.
import { describe, expect, it } from 'vitest';
import { waitLevel, waitMinutes, waitText, waitView } from '../../client/src/kitchen/waitView.ts';

const PLACED = '2026-12-10T12:00:00.000Z';
const at = (minutes: number, seconds = 0) => Date.parse(PLACED) + minutes * 60_000 + seconds * 1000;

describe('U7 wait view (BR17)', () => {
  it('0 minutes: no timer colour and v1\'s "just now" (AC9.1.4)', () => {
    expect(waitMinutes(PLACED, at(0, 59))).toBe(0);
    expect(waitView({ placedAt: PLACED, status: 'PENDING' }, at(0, 59))).toEqual({ minutes: 0, level: 'none', text: 'just now' });
  });

  it('9 minutes: still v1\'s look, "9 min ago" (AC9.1.4)', () => {
    expect(waitView({ placedAt: PLACED, status: 'PREPARING' }, at(9, 59))).toEqual({ minutes: 9, level: 'none', text: '9 min ago' });
  });

  it('10 minutes: amber "⏳ Waiting long · 10 min" (BR17.2)', () => {
    expect(waitLevel(10, 'PENDING')).toBe('long');
    expect(waitView({ placedAt: PLACED, status: 'PENDING' }, at(10))).toEqual({ minutes: 10, level: 'long', text: '⏳ Waiting long · 10 min' });
  });

  it('19 minutes: still amber, whole minutes rounded down (BR17.1)', () => {
    expect(waitView({ placedAt: PLACED, status: 'PREPARING' }, at(19, 59))).toEqual({ minutes: 19, level: 'long', text: '⏳ Waiting long · 19 min' });
  });

  it('20 minutes: red "⏰ Late · 20 min" (BR17.2)', () => {
    expect(waitLevel(20, 'PREPARING')).toBe('late');
    expect(waitView({ placedAt: PLACED, status: 'PREPARING' }, at(20))).toEqual({ minutes: 20, level: 'late', text: '⏰ Late · 20 min' });
  });

  it('25 minutes: red, and the words carry the meaning without colour (AC9.1.3)', () => {
    const view = waitView({ placedAt: PLACED, status: 'PENDING' }, at(25));
    expect(view.level).toBe('late');
    expect(view.text).toBe('⏰ Late · 25 min');
    expect(waitText('long', 11)).toBe('⏳ Waiting long · 11 min');
  });

  it('a board clock behind placedAt, or an unreadable placedAt, counts as 0 (NFR7)', () => {
    expect(waitMinutes(PLACED, at(-3))).toBe(0);
    expect(waitView({ placedAt: PLACED, status: 'PENDING' }, at(-3))).toEqual({ minutes: 0, level: 'none', text: 'just now' });
    expect(waitMinutes('not a time', at(30))).toBe(0);
    expect(waitMinutes(PLACED, Number.NaN)).toBe(0);
  });

  it('Completed and Cancelled tickets show no timer, even at 25 minutes (AC9.1.4)', () => {
    expect(waitLevel(25, 'COMPLETED')).toBe('none');
    expect(waitLevel(25, 'CANCELLED')).toBe('none');
    expect(waitView({ placedAt: PLACED, status: 'COMPLETED' }, at(25)).level).toBe('none');
    expect(waitView({ placedAt: PLACED, status: 'CANCELLED' }, at(25)).level).toBe('none');
  });
});
