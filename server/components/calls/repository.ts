// Calls storage: a diner's waiter or bill call, at most one open per visit and type (C12; BR7.1, BR7.3, BR7.4).
import type { Database, Tx } from '../../db.ts';

export type CallType = 'waiter' | 'bill';
export type DoneReason = 'staff' | 'closed';

export interface CallRow {
  call_id: string;
  table_id: number;
  visit_id: string;
  type: CallType;
  opened_at: string;
  done_at: string | null;
  done_reason: DoneReason | null;
}

/** C12 TableCall. */
export interface TableCall {
  callId: string;
  tableId: number;
  visitId: string;
  type: CallType;
  openedAt: string;
  doneAt: string | null;
}

export function createCallsTables(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS table_calls (
      call_id TEXT PRIMARY KEY,
      table_id INTEGER NOT NULL CHECK (table_id BETWEEN 1 AND 10),
      visit_id TEXT NOT NULL REFERENCES visits(id),
      type TEXT NOT NULL CHECK (type IN ('waiter', 'bill')),
      opened_at TEXT NOT NULL,
      done_at TEXT,
      done_reason TEXT CHECK (done_reason IS NULL OR done_reason IN ('staff', 'closed'))
    ) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS table_calls_one_open ON table_calls(visit_id, type) WHERE done_at IS NULL;
  `);
}

const COLUMNS = 'call_id, table_id, visit_id, type, opened_at, done_at, done_reason';

export function toCall(row: CallRow): TableCall {
  return {
    callId: row.call_id,
    tableId: row.table_id,
    visitId: row.visit_id,
    type: row.type,
    openedAt: row.opened_at,
    doneAt: row.done_at,
  };
}

export function getCall(tx: Tx, callId: string): CallRow | undefined {
  return tx.get<CallRow>(`SELECT ${COLUMNS} FROM table_calls WHERE call_id = ?`, callId);
}

export function getOpenCall(tx: Tx, visitId: string, type: CallType): CallRow | undefined {
  return tx.get<CallRow>(`SELECT ${COLUMNS} FROM table_calls WHERE visit_id = ? AND type = ? AND done_at IS NULL`, visitId, type);
}

export function listOpenCalls(tx: Tx, visitId?: string): CallRow[] {
  if (visitId === undefined) {
    return tx.all<CallRow>(`SELECT ${COLUMNS} FROM table_calls WHERE done_at IS NULL ORDER BY opened_at, call_id`);
  }
  return tx.all<CallRow>(
    `SELECT ${COLUMNS} FROM table_calls WHERE done_at IS NULL AND visit_id = ? ORDER BY opened_at, call_id`,
    visitId,
  );
}

export function insertCall(tx: Tx, call: { callId: string; tableId: number; visitId: string; type: CallType; at: string }): void {
  tx.run(
    'INSERT INTO table_calls (call_id, table_id, visit_id, type, opened_at, done_at, done_reason) VALUES (?, ?, ?, ?, ?, NULL, NULL)',
    call.callId,
    call.tableId,
    call.visitId,
    call.type,
    call.at,
  );
}

/** Marks a call done once; answers whether it was still open. */
export function markDone(tx: Tx, callId: string, reason: DoneReason, at: string): boolean {
  const { changes } = tx.run(
    'UPDATE table_calls SET done_at = ?, done_reason = ? WHERE call_id = ? AND done_at IS NULL',
    at,
    reason,
    callId,
  );
  return changes > 0;
}
