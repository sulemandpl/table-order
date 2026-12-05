// Formatting for the Kitchen board (U3): money as "$x.xx" and how long ago an order was placed.
import { formatUsd } from '../../../api/client.ts';

/** Whole cents as USD, for example 1650 -> "$16.50". */
export function formatMoney(cents: number): string {
  return formatUsd(cents);
}

/**
 * How long ago a time was, in the board's words: "just now", "3 min ago", "2 h ago".
 * A time that cannot be read, or lies in the future, reads "just now".
 */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return 'just now';
  const minutes = Math.floor((now - at) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.floor(minutes / 60)} h ago`;
}
