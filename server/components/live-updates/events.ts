// LiveEvent storage: written in the change's transaction, kept for one hour (BR4.1, BR4.4, BR4.5).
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

export function insertEvent(
  tx: Tx,
  streamId: string,
  event: { type: LiveEventType; tableId: number | null; data: Record<string, unknown> },
): LiveEvent {
  const at = new Date().toISOString();
  const { lastInsertRowid } = tx.run(
    'INSERT INTO events (stream_id, type, table_id, payload, created_at) VALUES (?, ?, ?, ?, ?)',
    streamId,
    event.type,
    event.tableId,
    JSON.stringify(event.data),
    at,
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

export function eventsAfter(tx: Tx, after: number, tableId: number | null): LiveEvent[] {
  const rows =
    tableId === null
      ? tx.all<EventRow>('SELECT * FROM events WHERE sequence > ? ORDER BY sequence', after)
      : tx.all<EventRow>(
          'SELECT * FROM events WHERE sequence > ? AND (table_id = ? OR table_id IS NULL) ORDER BY sequence',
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
