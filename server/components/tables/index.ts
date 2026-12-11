// Tables component: the 10 tables and their visits (C2; BR2.1 to BR2.5).
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import type { Database, Tx } from '../../db.ts';
import type { ServerComponentModule, ServerContext, Table } from '../../context.ts';
import { AppError } from '../../errors.ts';
import { TABLE_COUNT, parseTableId } from '../../validation.ts';
import { isLatestVisit, listClosedVisits } from './closedVisits.ts';

export function createTablesStorage(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS tables (
      id INTEGER PRIMARY KEY CHECK (id BETWEEN 1 AND 10),
      label TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY,
      table_id INTEGER NOT NULL REFERENCES tables(id),
      opened_at TEXT NOT NULL,
      closed_at TEXT
    ) STRICT;
    CREATE UNIQUE INDEX IF NOT EXISTS visits_one_open_per_table ON visits(table_id) WHERE closed_at IS NULL;
    CREATE TRIGGER IF NOT EXISTS visits_closed_at_never_changes
      BEFORE UPDATE OF closed_at ON visits
      WHEN OLD.closed_at IS NOT NULL
      BEGIN SELECT RAISE(ABORT, 'closedAt, once set, never changes'); END;
  `);
}

export function seedTables(tx: Tx): void {
  for (let id = 1; id <= TABLE_COUNT; id += 1) {
    tx.run('INSERT INTO tables (id, label) VALUES (?, ?)', id, `Table ${id}`);
  }
}

export function getCurrentVisitId(tx: Tx, tableId: number): string | null {
  const row = tx.get<{ id: string }>('SELECT id FROM visits WHERE table_id = ? AND closed_at IS NULL', tableId);
  return row?.id ?? null;
}

export function getTable(tx: Tx, tableId: number): Table | null {
  const row = tx.get<{ id: number; label: string }>('SELECT id, label FROM tables WHERE id = ?', tableId);
  if (!row) return null;
  return { id: row.id, label: row.label, currentVisitId: getCurrentVisitId(tx, tableId) };
}

export function listTables(tx: Tx): Table[] {
  const rows = tx.all<{ id: number; label: string; visit_id: string | null }>(
    `SELECT tables.id, tables.label, visits.id AS visit_id FROM tables
     LEFT JOIN visits ON visits.table_id = tables.id AND visits.closed_at IS NULL
     ORDER BY tables.id`,
  );
  return rows.map((row) => ({ id: row.id, label: row.label, currentVisitId: row.visit_id }));
}

/** BR2.2: the first order at a free table opens a visit; later ones join it. */
export function getOrOpenVisit(tx: Tx, tableId: number): string {
  const current = getCurrentVisitId(tx, tableId);
  if (current) return current;
  const id = randomUUID();
  tx.run('INSERT INTO visits (id, table_id, opened_at, closed_at) VALUES (?, ?, ?, NULL)', id, tableId, new Date().toISOString());
  return id;
}

/** BR2.3: open only when it is this table's open visit; closed or unknown answers false. */
export function isVisitOpen(tx: Tx, tableId: number, visitId: string): boolean {
  return getCurrentVisitId(tx, tableId) === visitId;
}

/** BR2.4: stamps closedAt once; a closed (or unknown) visit is refused with TABLE_CLOSED. */
export function closeVisit(tx: Tx, visitId: string): { closedAt: string } {
  const closedAt = new Date().toISOString();
  const { changes } = tx.run('UPDATE visits SET closed_at = ? WHERE id = ? AND closed_at IS NULL', closedAt, visitId);
  if (changes === 0) {
    throw new AppError('TABLE_CLOSED', 'This table visit is already closed.', 409, { currentVisitId: null });
  }
  return { closedAt };
}

const tables: ServerComponentModule = {
  name: 'tables',
  createTables: createTablesStorage,
  seed: seedTables,
  services: () => ({ getTable, listTables, getCurrentVisitId, getOrOpenVisit, isVisitOpen, closeVisit, listClosedVisits, isLatestVisit }),
  router: (ctx: ServerContext) => {
    const router = Router();
    router.get('/tables', (_req, res) => {
      res.json({ tables: ctx.withReadTransaction((tx) => listTables(tx)) });
    });
    router.get('/tables/:tableId', (req, res) => {
      const tableId = parseTableId(req.params.tableId);
      const table = ctx.withReadTransaction((tx) => getTable(tx, tableId));
      if (!table) throw new AppError('TABLE_NOT_FOUND', 'We couldn\'t find this table.', 404);
      res.json(table);
    });
    router.get('/tables/:tableId/visits/:visitId', (req, res) => {
      const tableId = parseTableId(req.params.tableId);
      const { visitId } = req.params;
      const currentVisitId = ctx.withReadTransaction((tx) => getCurrentVisitId(tx, tableId));
      res.json({ visitId, open: currentVisitId === visitId, currentVisitId });
    });
    return router;
  },
};

export default tables;
