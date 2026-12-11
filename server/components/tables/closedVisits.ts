// Tables read answers added and owned by U9 (C14; BR27.1, BR29.1): the visits closed in a time range, and whether
// a visit is still its table's latest. Read-only over the visits table; Tables' service list exposes both.
import type { Tx } from '../../db.ts';

/** A closed visit as Ratings and SalesReport read it (C14 listClosedVisits). */
export interface ClosedVisit {
  visitId: string;
  tableId: number;
  openedAt: string;
  closedAt: string;
}

/**
 * BR29.1: the visits closed at or after `fromIso` and before `toIso`, oldest closing first. A visit still open has
 * no closedAt and is never returned. Times are UTC ISO strings, which compare in time order.
 */
export function listClosedVisits(tx: Tx, fromIso: string, toIso: string): ClosedVisit[] {
  return tx
    .all<{ id: string; table_id: number; opened_at: string; closed_at: string }>(
      `SELECT id, table_id, opened_at, closed_at FROM visits
       WHERE closed_at IS NOT NULL AND closed_at >= ? AND closed_at < ?
       ORDER BY closed_at, id`,
      fromIso,
      toIso,
    )
    .map((row) => ({ visitId: row.id, tableId: row.table_id, openedAt: row.opened_at, closedAt: row.closed_at }));
}

/** BR27.1: true only when `visitId` is the most recently opened visit of `tableId` (another table's visit is false). */
export function isLatestVisit(tx: Tx, tableId: number, visitId: string): boolean {
  const latest = tx.get<{ id: string }>(
    'SELECT id FROM visits WHERE table_id = ? ORDER BY opened_at DESC, rowid DESC LIMIT 1',
    tableId,
  );
  return latest?.id === visitId;
}
