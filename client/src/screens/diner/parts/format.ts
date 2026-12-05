// Shared wording for the diner screens (U2): money, item counts and how long ago.
import { formatUsd } from '../../../api/client.ts';

/** Cents as USD with two decimals, for example 650 -> "$6.50". */
export function money(cents: number): string {
  return formatUsd(cents);
}

/** "1 item", "4 items". */
export function itemsLabel(count: number): string {
  return `${count} ${count === 1 ? 'item' : 'items'}`;
}

/**
 * How long ago an ISO time was, against `now`: "just now" under a minute, then "N min ago".
 * A time in the future (a clock a little ahead of the server's) also reads "just now";
 * a time that cannot be read gives an empty string, so nothing misleading is shown.
 */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const at = Date.parse(iso);
  if (Number.isNaN(at)) return '';
  const minutes = Math.floor((now - at) / 60_000);
  return minutes < 1 ? 'just now' : `${minutes} min ago`;
}

/** Joins names for a sentence: "A", "A and B", "A, B and C". */
export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
