// StaffAccess storage: sign-ins by token hash and wrong-PIN counts by connection address (C8; BR1.3, BR1.5, BR1.10).
// Only the SHA-256 of a sign-in token is ever stored.
import type { Database, Tx } from '../../db.ts';

export const SESSION_HOURS = 12;
export const SESSION_MS = SESSION_HOURS * 60 * 60 * 1000;
export const MAX_WRONG = 5;
export const WAIT_MS = 30_000;

export interface SessionRow {
  token_hash: string;
  created_at: string;
  expires_at: string;
  ended_at: string | null;
}

export interface AttemptsRow {
  address: string;
  failed_in_a_row: number;
  wait_until: string | null;
  updated_at: string;
}

export function createStaffTables(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS staff_sessions (
      token_hash TEXT PRIMARY KEY,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      ended_at TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS sign_in_attempts (
      address TEXT PRIMARY KEY,
      failed_in_a_row INTEGER NOT NULL DEFAULT 0 CHECK (failed_in_a_row BETWEEN 0 AND 5),
      wait_until TEXT,
      updated_at TEXT NOT NULL
    ) STRICT;
  `);
}

export function insertSession(tx: Tx, tokenHash: string, nowMs: number): SessionRow {
  const row: SessionRow = {
    token_hash: tokenHash,
    created_at: new Date(nowMs).toISOString(),
    expires_at: new Date(nowMs + SESSION_MS).toISOString(),
    ended_at: null,
  };
  tx.run(
    'INSERT INTO staff_sessions (token_hash, created_at, expires_at, ended_at) VALUES (?, ?, ?, NULL)',
    row.token_hash,
    row.created_at,
    row.expires_at,
  );
  return row;
}

export function getSession(tx: Tx, tokenHash: string): SessionRow | undefined {
  return tx.get<SessionRow>('SELECT token_hash, created_at, expires_at, ended_at FROM staff_sessions WHERE token_hash = ?', tokenHash);
}

/** A session is valid when it has not ended and now is before expiresAt. */
export function isValid(row: SessionRow | undefined, nowMs: number): boolean {
  return !!row && row.ended_at === null && nowMs < Date.parse(row.expires_at);
}

/** Ends a session; answers whether it was still open. */
export function endSession(tx: Tx, tokenHash: string, nowMs: number): boolean {
  const { changes } = tx.run(
    'UPDATE staff_sessions SET ended_at = ? WHERE token_hash = ? AND ended_at IS NULL',
    new Date(nowMs).toISOString(),
    tokenHash,
  );
  return changes > 0;
}

export function getAttempts(tx: Tx, address: string): AttemptsRow | undefined {
  return tx.get<AttemptsRow>(
    'SELECT address, failed_in_a_row, wait_until, updated_at FROM sign_in_attempts WHERE address = ?',
    address,
  );
}

export function saveAttempts(tx: Tx, address: string, failedInARow: number, waitUntil: string | null, nowMs: number): void {
  tx.run(
    `INSERT INTO sign_in_attempts (address, failed_in_a_row, wait_until, updated_at) VALUES (?, ?, ?, ?)
     ON CONFLICT(address) DO UPDATE SET failed_in_a_row = excluded.failed_in_a_row,
       wait_until = excluded.wait_until, updated_at = excluded.updated_at`,
    address,
    failedInARow,
    waitUntil,
    new Date(nowMs).toISOString(),
  );
}

export function clearAttempts(tx: Tx, address?: string): number {
  if (address === undefined) return tx.run('DELETE FROM sign_in_attempts').changes;
  return tx.run('DELETE FROM sign_in_attempts WHERE address = ?', address).changes;
}

/**
 * BR1.10: delete sign-ins that ended or expired more than an hour ago, and wrong-PIN counts with no wrong PIN
 * for 10 minutes that are not waiting. Answers how many rows went.
 */
export function cleanUp(tx: Tx, nowMs: number): number {
  const hourAgo = new Date(nowMs - 60 * 60 * 1000).toISOString();
  const tenMinutesAgo = new Date(nowMs - 10 * 60 * 1000).toISOString();
  const now = new Date(nowMs).toISOString();
  const sessions = tx.run(
    'DELETE FROM staff_sessions WHERE (ended_at IS NOT NULL AND ended_at < ?) OR expires_at < ?',
    hourAgo,
    hourAgo,
  ).changes;
  const attempts = tx.run(
    'DELETE FROM sign_in_attempts WHERE updated_at < ? AND (wait_until IS NULL OR wait_until <= ?)',
    tenMinutesAgo,
    now,
  ).changes;
  return sessions + attempts;
}
