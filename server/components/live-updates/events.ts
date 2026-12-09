// LiveEvent storage: written in the change's transaction, kept for one hour (BR4.1, BR4.4, BR4.5).
// v2 (U5): a staff-only flag (data step live-updates:1), left out of diner catch-up (C13; BR9.1).
import type { Database, Tx } from '../../db.ts';
import type { LiveEvent, LiveEventType } from '../../context.ts';

export const RETENTION_MS = 60 * 60 * 1000;

interface EventRow {
  sequence: number;
  stream_id: string;
  type: string;
  table_id: number | null;
  payload: string;
  created_at: string;
}

export function createEventTables(db: Database): void {
  // AUTOINCREMENT: a sequence is never reused, even after pruning.
  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      sequence INTEGER PRIMARY KEY AUTOINCREMENT,
      stream_id TEXT NOT NULL,
      type TEXT NOT NULL,
      table_id INTEGER REFERENCES tables(id),
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS events_by_created_at ON events(created_at);
  `);
}

function toEvent(row: EventRow): LiveEvent {
  return {
    sequence: row.sequence,
    streamId: row.stream_id,
    type: row.type,
    tableId: row.table_id,
    at: row.created_at,
    data: JSON.parse(row.payload) as Record<string, unknown>,
  };
}

/** live-updates:1 (BR9.1): the staff-only flag, default 0, so every v1 event stays visible to diners. */
export function liveUpdatesStep1(tx: Tx): void {
  const columns = tx.all<{ name: string }>("SELECT name FROM pragma_table_info('events')");
  if (!columns.some((column) => column.name === 'staff_only')) {
    tx.run('ALTER TABLE events ADD COLUMN staff_only INTEGER NOT NULL DEFAULT 0 CHECK (staff_only IN (0, 1))');
  }
}

export function insertEvent(
  tx: Tx,
  streamId: string,
  event: { type: LiveEventType; tableId: number | null; data: Record<string, unknown>; staffOnly?: boolean },
): LiveEvent {
  const at = new Date().toISOString();
  const { lastInsertRowid } = tx.run(
    'INSERT INTO events (stream_id, type, table_id, payload, created_at, staff_only) VALUES (?, ?, ?, ?, ?, ?)',
    streamId,
    event.type,
    event.tableId,
    JSON.stringify(event.data),
    at,
    event.staffOnly ? 1 : 0,
  );
  return { sequence: lastInsertRowid, streamId, type: event.type, tableId: event.tableId, at, data: event.data };
}

/** The highest sequence ever written (0 when none), pruned or not. */
export function lastSequence(tx: Tx): number {
  const row = tx.get<{ seq: number }>("SELECT seq FROM sqlite_sequence WHERE name = 'events'");
  return row?.seq ?? 0;
}

export function oldestKeptSequence(tx: Tx): number | null {
  const row = tx.get<{ oldest: number | null }>('SELECT MIN(sequence) AS oldest FROM events');
  return row?.oldest ?? null;
}

/** Catch-up (BR9.1): a staff stream (tableId null) gets every event; a diner stream its table's and the no-table ones, never staff-only. */
export function eventsAfter(tx: Tx, after: number, tableId: number | null): LiveEvent[] {
  const columns = 'sequence, stream_id, type, table_id, payload, created_at';
  const rows =
    tableId === null
      ? tx.all<EventRow>(`SELECT ${columns} FROM events WHERE sequence > ? ORDER BY sequence`, after)
      : tx.all<EventRow>(
          `SELECT ${columns} FROM events WHERE sequence > ? AND (table_id = ? OR table_id IS NULL) AND staff_only = 0 ORDER BY sequence`,
          after,
          tableId,
        );
  return rows.map(toEvent);
}

/** BR4.4: delete events older than one hour, always keeping the newest. Answers how many went. */
export function pruneEvents(tx: Tx, nowMs: number): number {
  const cutoff = new Date(nowMs - RETENTION_MS).toISOString();
  const { changes } = tx.run(
    'DELETE FROM events WHERE created_at < ? AND sequence < (SELECT MAX(sequence) FROM events)',
    cutoff,
  );
  return changes;
}
