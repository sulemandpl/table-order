// U7 ticket timers (US9.1; BR17.1 to BR17.3): how long an open ticket has waited, and how it looks.
// Plain functions on the board's own clock (the `now` the board passes to each ticket every 30 seconds, as in v1),
// so no second timer runs and Vitest covers every rule without a browser.
import { timeAgo } from '../screens/staff/board/format.ts';
import type { OrderStatus } from '../screens/staff/board/boardState.ts';

export type WaitLevel = 'none' | 'long' | 'late';

/** BR17.2: amber "Waiting long" from 10 minutes, red "Late" from 20. */
export const LONG_MINUTES = 10;
export const LATE_MINUTES = 20;

/** The WaitView of entities.md: minutes waited, level and the words shown. */
export interface WaitView {
  minutes: number;
  level: WaitLevel;
  text: string;
}

/**
 * BR17.1: whole minutes from placedAt to the board's clock, rounded down, never below 0 (NFR7: a phone clock
 * behind placedAt counts as 0). An unreadable placedAt counts as 0.
 */
export function waitMinutes(placedAt: string, now: number): number {
  const at = Date.parse(placedAt);
  if (Number.isNaN(at) || !Number.isFinite(now)) return 0;
  return Math.max(0, Math.floor((now - at) / 60_000));
}

/** BR17.2: none under 10 minutes and for Completed or Cancelled tickets; long from 10; late from 20. */
export function waitLevel(minutes: number, status: OrderStatus): WaitLevel {
  if (status === 'COMPLETED' || status === 'CANCELLED') return 'none';
  if (minutes >= LATE_MINUTES) return 'late';
  if (minutes >= LONG_MINUTES) return 'long';
  return 'none';
}

/** The chip's icon (hidden from screen readers) and words, as the mockup draws them. */
export function waitParts(level: Exclude<WaitLevel, 'none'>, minutes: number): { icon: string; words: string } {
  return level === 'late' ? { icon: '⏰', words: `Late · ${minutes} min` } : { icon: '⏳', words: `Waiting long · ${minutes} min` };
}

/** BR17.2, BR17.3: the chip's words. They carry the meaning without colour. */
export function waitText(level: Exclude<WaitLevel, 'none'>, minutes: number): string {
  const { icon, words } = waitParts(level, minutes);
  return `${icon} ${words}`;
}

/** The whole view of one ticket: at level none the text is v1's own "just now" or "<n> min ago". */
export function waitView(order: { placedAt: string; status: OrderStatus }, now: number): WaitView {
  const minutes = waitMinutes(order.placedAt, now);
  const level = waitLevel(minutes, order.status);
  return { minutes, level, text: level === 'none' ? timeAgo(order.placedAt, now) : waitText(level, minutes) };
}
