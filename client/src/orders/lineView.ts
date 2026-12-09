// How an order line shows on My orders, the kitchen ticket and the table bill (C10; BR3.8, BR3.11). Plain
// functions shared by the diner and staff screens, so the three show a line the same way.

export type LineState = 'active' | 'changed' | 'removed';
export type RemovedReason = 'unavailable' | 'diner' | 'swapped';

export interface LineOption {
  choiceId?: string;
  groupName: string;
  choiceName: string;
  priceCents: number;
}

/** The C10 line; every v2 field is optional, so a v1-shaped line (no options, no state) still reads. */
export interface LineLike {
  lineId?: string;
  itemId: string;
  itemName: string;
  quantity: number;
  lineTotalCents: number;
  options?: LineOption[];
  state?: LineState;
  removedReason?: RemovedReason | null;
  replacedBy?: string | null;
}

/** The separator between options, under the dish name (BR3.8). */
export const OPTION_SEPARATOR = ' · ';

/** "Hot · No onions", or '' for a line without options (BR3.8). The server already lists them in menu order. */
export function optionsText(line: Pick<LineLike, 'options'>): string {
  return (line.options ?? []).map((option) => option.choiceName).join(OPTION_SEPARATOR);
}

/** BR3.11: a line removed by a swap shows only as the line that replaced it. */
export function isHidden(line: LineLike): boolean {
  return line.state === 'removed' && line.removedReason === 'swapped';
}

/** BR3.11: a line taken off (not by a swap) stays on screen, struck through at $0.00. */
export function isStruck(line: LineLike): boolean {
  return line.state === 'removed' && line.removedReason !== 'swapped';
}

/** The lines to show, in order: active, changed and removed ones, without the ones a swap replaced. */
export function visibleLines<T extends LineLike>(lines: T[]): T[] {
  return lines.filter((line) => !isHidden(line));
}

/** A stable React key for a line: its lineId, or (v1-shaped lines) the item id and position. */
export function lineKey(line: LineLike, index: number): string {
  return line.lineId ?? `${line.itemId}-${index}`;
}

/** What a removed line's amount reads: always $0.00 in cents, as the server sends it (BR10.1). */
export function shownTotalCents(line: LineLike): number {
  return isStruck(line) ? 0 : line.lineTotalCents;
}
