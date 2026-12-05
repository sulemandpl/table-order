// The one SQLite connection (Node's built-in node:sqlite), its transactions and AppMeta (BR5.5, BR5.7).
import { DatabaseSync, type SQLInputValue, type StatementSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export type SqlValue = SQLInputValue;
export type Row = Record<string, unknown>;

/** The handle every service call receives. A service that takes a Tx never opens its own transaction. */
export interface Tx {
  get<T = Row>(sql: string, ...params: SqlValue[]): T | undefined;
  all<T = Row>(sql: string, ...params: SqlValue[]): T[];
  run(sql: string, ...params: SqlValue[]): { changes: number; lastInsertRowid: number };
  /** Runs after the transaction commits; dropped on rollback (BR4.1). */
  afterCommit(callback: () => void): void;
  readonly writable: boolean;
}

export type AppMetaKey = 'streamId' | 'seededMenu' | 'seededTables' | 'schemaVersion' | (string & {});

export class Database {
  readonly raw: DatabaseSync;
  private readonly statements = new Map<string, StatementSync>();
  private inTransaction = false;

  constructor(readonly file: string) {
    try {
      mkdirSync(dirname(file), { recursive: true });
      this.raw = new DatabaseSync(file);
      this.raw.exec('PRAGMA journal_mode = WAL');
      this.raw.exec('PRAGMA foreign_keys = ON');
      this.raw.exec('PRAGMA busy_timeout = 5000');
      this.raw.exec(
        'CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT',
      );
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`Could not open the database file "${file}": ${reason}`);
    }
  }

  private prepare(sql: string): StatementSync {
    let statement = this.statements.get(sql);
    if (!statement) {
      statement = this.raw.prepare(sql);
      this.statements.set(sql, statement);
    }
    return statement;
  }

  /** Creates storage outside a transaction (idempotent DDL). */
  exec(sql: string): void {
    this.raw.exec(sql);
  }

  private makeTx(writable: boolean, callbacks: Array<() => void>): Tx {
    return {
      writable,
      get: <T>(sql: string, ...params: SqlValue[]) => this.prepare(sql).get(...params) as T | undefined,
      all: <T>(sql: string, ...params: SqlValue[]) => this.prepare(sql).all(...params) as T[],
      run: (sql: string, ...params: SqlValue[]) => {
        if (!writable) throw new Error('A read transaction cannot write.');
        const result = this.prepare(sql).run(...params);
        return { changes: Number(result.changes), lastInsertRowid: Number(result.lastInsertRowid) };
      },
      afterCommit: (callback) => {
        callbacks.push(callback);
      },
    };
  }

  private transaction<T>(begin: string, writable: boolean, fn: (tx: Tx) => T): T {
    if (this.inTransaction) {
      throw new Error('A transaction is already open: pass its tx to the service instead of opening another.');
    }
    const callbacks: Array<() => void> = [];
    this.raw.exec(begin);
    this.inTransaction = true;
    let result: T;
    try {
      result = fn(this.makeTx(writable, callbacks));
      this.raw.exec('COMMIT');
    } catch (error) {
      try {
        this.raw.exec('ROLLBACK');
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
      throw error;
    } finally {
      this.inTransaction = false;
    }
    for (const callback of callbacks) {
      try {
        callback();
      } catch (error) {
        // The change is committed; a failing listener must not turn it into an error answer.
        console.error('An after-commit step failed:', error);
      }
    }
    return result;
  }

  /** BEGIN IMMEDIATE takes the write lock before the first read (BR5.5). */
  withWriteTransaction<T>(fn: (tx: Tx) => T): T {
    return this.transaction('BEGIN IMMEDIATE', true, fn);
  }

  withReadTransaction<T>(fn: (tx: Tx) => T): T {
    return this.transaction('BEGIN', false, fn);
  }

  getMeta(key: AppMetaKey): string | null {
    const row = this.prepare('SELECT value FROM app_meta WHERE key = ?').get(key) as { value: string } | undefined;
    return row?.value ?? null;
  }

  setMeta(tx: Tx, key: AppMetaKey, value: string): void {
    tx.run(
      'INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      value,
    );
  }

  close(): void {
    if (this.raw.isOpen) this.raw.close();
  }
}
