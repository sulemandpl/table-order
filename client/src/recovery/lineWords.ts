// LineWords (U8; entities.md; BR24.3, BR25.4, BR25.5): the words an order line carries on the kitchen ticket, My
// orders and the table bill, and the countdown text, in one place so the three screens say the same thing.
// Plain functions, tested without a browser.
import { formatUsd } from '../api/client.ts';
import type { LineLike } from '../orders/lineView.ts';

export const CHANGED = '⇄ Changed';
export const REMOVED_UNAVAILABLE = 'Removed: unavailable';
export const REMOVED_BY_YOU = 'Removed by you';
export const NOT_CHARGED = 'not charged';

export type LinePlace = 'ticket' | 'orders' | 'bill';

/** A line's label: an icon (decorative), its words, and both together. */
export interface LineLabel {
  tone: 'changed' | 'removed';
  icon: string;
  words: string;
  text: string;
}

const label = (tone: LineLabel['tone'], icon: string, words: string): LineLabel => ({ tone, icon, words, text: `${icon} ${words}` });

/**
 * BR25.4, BR25.5: "⇄ Changed" for a line a swap added; "✕ Removed: unavailable" (on the bill "… · not charged")
 * for a line taken off because the dish ran out; "✕ Removed by you" for one the diner took off. Any other line
 * (active, or hidden because a swap replaced it) has no label.
 */
export function lineLabel(line: Pick<LineLike, 'state' | 'removedReason'>, place: LinePlace): LineLabel | null {
  if (line.state === 'changed') return label('changed', '⇄', 'Changed');
  if (line.state !== 'removed') return null;
  const suffix = place === 'bill' ? ` · ${NOT_CHARGED}` : '';
  if (line.removedReason === 'unavailable') return label('removed', '✕', `${REMOVED_UNAVAILABLE}${suffix}`);
  if (line.removedReason === 'diner') return label('removed', '✕', `${REMOVED_BY_YOU}${suffix}`);
  return null;
}

/** "4:12" from milliseconds left: whole seconds rounded up, never below 0:00. */
export function clockText(msLeft: number): string {
  const seconds = Math.max(0, Math.ceil(msLeft / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** "4 minutes 12 seconds", for screen readers (read on focus only, BR25.1). */
export function clockSpoken(msLeft: number): string {
  const seconds = Math.max(0, Math.ceil(msLeft / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const part = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
  return minutes === 0 ? part(rest, 'second') : `${part(minutes, 'minute')} ${part(rest, 'second')}`;
}

/** BR25.4: My orders' link on a line with an open offer. */
export function chooseByText(msLeft: number): string {
  return `Choose by ${clockText(msLeft)}`;
}

/** BR24.3: the board's chip on a line whose table is being asked. */
export function askedText(msLeft: number): string {
  return `⏳ Asked table · ${clockText(msLeft)}`;
}

/** The line a swap replaced with this one (the removed line whose replacedBy is this line's id), or null. */
export function replacedLine<T extends LineLike>(lines: readonly T[], line: LineLike): T | null {
  if (line.state !== 'changed' || !line.lineId) return null;
  return lines.find((other) => other.state === 'removed' && other.removedReason === 'swapped' && other.replacedBy === line.lineId) ?? null;
}

/** The ticket's note under a changed line: "was Mushroom Risotto". */
export function wasText(lines: readonly LineLike[], line: LineLike): string | null {
  const before = replacedLine(lines, line);
  return before ? `was ${before.itemName}` : null;
}

/** The bill's note under a changed line: "was Mushroom Risotto ($14.00)". */
export function billWasText(lines: ReadonlyArray<LineLike & { unitPriceCents?: number }>, line: LineLike): string | null {
  const before = replacedLine(lines, line);
  if (!before) return null;
  return typeof before.unitPriceCents === 'number' ? `was ${before.itemName} (${formatUsd(before.unitPriceCents)})` : `was ${before.itemName}`;
}

/** My orders' note under a changed line: "in place of Mushroom Risotto, which ran out" (the reason when known). */
export function inPlaceText(lines: readonly LineLike[], line: LineLike, kind: 'unavailable' | 'delayed' | null = null): string | null {
  const before = replacedLine(lines, line);
  if (!before) return null;
  const why = kind === 'unavailable' ? ', which ran out' : kind === 'delayed' ? ', which was running late' : '';
  return `in place of ${before.itemName}${why}`;
}
