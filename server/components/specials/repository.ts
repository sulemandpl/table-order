// Specials storage: one row per launch of a special dish, at most one running (C11; BR6.1 to BR6.5).
import type { Database, Tx } from '../../db.ts';

export type EndReason = 'sold-out' | 'time-up' | 'staff';

export interface RunRow {
  run_id: string;
  menu_item_id: string;
  started_at: string;
  ends_at: string;
  portions_total: number;
  portions_left: number;
  ended_at: string | null;
  end_reason: EndReason | null;
}

export function createSpecialsTables(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS special_runs (
      run_id TEXT PRIMARY KEY,
      menu_item_id TEXT NOT NULL REFERENCES items(id),
      started_at TEXT NOT NULL,
      ends_at TEXT NOT NULL,
      portions_total INTEGER NOT NULL CHECK (portions_total BETWEEN 1 AND 99),
      portions_left INTEGER NOT NULL CHECK (portions_left >= 0 AND portions_left <= portions_total),
      ended_at TEXT,
      end_reason TEXT CHECK (end_reason IS NULL OR end_reason IN ('sold-out', 'time-up', 'staff'))
    ) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS special_runs_one_running ON special_runs((ended_at IS NULL)) WHERE ended_at IS NULL;
  `);
}

const COLUMNS = 'run_id, menu_item_id, started_at, ends_at, portions_total, portions_left, ended_at, end_reason';

/** The run not yet ended (its endsAt may have passed; the 1-second check ends it). */
export function getOpenRun(tx: Tx): RunRow | undefined {
  return tx.get<RunRow>(`SELECT ${COLUMNS} FROM special_runs WHERE ended_at IS NULL`);
}

export function getRun(tx: Tx, runId: string): RunRow | undefined {
  return tx.get<RunRow>(`SELECT ${COLUMNS} FROM special_runs WHERE run_id = ?`, runId);
}

/** Running means not ended and endsAt still ahead (BR6.2, BR6.3). */
export function isRunning(row: RunRow | undefined, nowMs: number): row is RunRow {
  return !!row && row.ended_at === null && nowMs < Date.parse(row.ends_at);
}

export function insertRun(
  tx: Tx,
  run: { runId: string; itemId: string; startedAt: string; endsAt: string; portions: number },
): void {
  tx.run(
    `INSERT INTO special_runs (run_id, menu_item_id, started_at, ends_at, portions_total, portions_left, ended_at, end_reason)
     VALUES (?, ?, ?, ?, ?, ?, NULL, NULL)`,
    run.runId,
    run.itemId,
    run.startedAt,
    run.endsAt,
    run.portions,
    run.portions,
  );
}

export function setLeft(tx: Tx, runId: string, left: number): void {
  tx.run('UPDATE special_runs SET portions_left = ? WHERE run_id = ?', left, runId);
}

/** Ends a run once; answers whether it was still open. */
export function endRun(tx: Tx, runId: string, reason: EndReason, at: string): boolean {
  const { changes } = tx.run(
    'UPDATE special_runs SET ended_at = ?, end_reason = ? WHERE run_id = ? AND ended_at IS NULL',
    at,
    reason,
    runId,
  );
  return changes > 0;
}
