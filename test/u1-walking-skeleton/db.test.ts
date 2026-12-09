// Data model and storage (BR1.3, BR2.5, BR4.5, BR5.5, BR5.7).
import { rmSync, writeFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, resetDb, testDbFile } from '../helpers/server.ts';
import type { CreatedApp } from '../../server/app.ts';
import { Database } from '../../server/db.ts';

const dbFile = testDbFile('u1-db');
let created: CreatedApp | null = null;

async function open(): Promise<CreatedApp> {
  created?.close();
  created = await createTestApp({ dbFile });
  return created;
}

function count(app: CreatedApp, table: string): number {
  return app.ctx.withReadTransaction((tx) => tx.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${table}`)!.n);
}

/** v1's dishes: the items that are not v2 chef's specials. */
function regularItems(app: CreatedApp): number {
  return app.ctx.withReadTransaction((tx) => tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM items WHERE is_special = 0')!.n);
}

beforeEach(() => resetDb(dbFile));
afterEach(() => {
  created?.close();
  created = null;
  resetDb(dbFile);
});

describe('U1 storage and seed', () => {
  it('seeds 10 tables, 4 categories and 12 items with USD prices in cents', async () => {
    const app = await open();
    expect(count(app, 'tables')).toBe(10);
    expect(count(app, 'categories')).toBe(4);
    // v2 (U5): the items table also holds the 3 chef's specials, hidden until launched; v1's 12 dishes are as before
    expect(count(app, 'items')).toBe(15);
    expect(regularItems(app)).toBe(12);
    const pizza = app.ctx.withReadTransaction((tx) => tx.get<{ price_cents: number; image: string }>("SELECT price_cents, image FROM items WHERE id = 'margherita-pizza'"));
    expect(pizza).toEqual({ price_cents: 1200, image: '🍕' });
  });

  it('does not reseed on a restart', async () => {
    let app = await open();
    const seededAt = app.ctx.db.getMeta('seededMenu');
    expect(seededAt).not.toBeNull();
    app = await open();
    expect(count(app, 'items')).toBe(15); // v2 (U5): 12 dishes and the 3 hidden specials
    expect(regularItems(app)).toBe(12);
    expect(count(app, 'tables')).toBe(10);
    expect(app.ctx.db.getMeta('seededMenu')).toBe(seededAt);
  });

  it('keeps sold-out marks and orders across a reopen', async () => {
    let app = await open();
    app.ctx.withWriteTransaction((tx) => {
      tx.run("UPDATE items SET sold_out = 1 WHERE id = 'garden-soup'");
      const visitId = app.ctx.services.tables.getOrOpenVisit(tx, 3);
      tx.run(
        "INSERT INTO orders (number, visit_id, status, idempotency_key, placed_at, status_changed_at) VALUES (1, ?, 'PENDING', 'k-0000000000000001', 'x', 'x')",
        visitId,
      );
    });
    app = await open();
    const soup = app.ctx.withReadTransaction((tx) => tx.get<{ sold_out: number }>("SELECT sold_out FROM items WHERE id = 'garden-soup'"));
    expect(soup?.sold_out).toBe(1);
    expect(count(app, 'orders')).toBe(1);
  });

  it('leaves nothing behind when a transaction rolls back', async () => {
    const app = await open();
    expect(() =>
      app.ctx.withWriteTransaction((tx) => {
        app.ctx.services.tables.getOrOpenVisit(tx, 4);
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(count(app, 'visits')).toBe(0);
  });

  it('refuses a second open visit at the same table by constraint', async () => {
    const app = await open();
    app.ctx.withWriteTransaction((tx) => app.ctx.services.tables.getOrOpenVisit(tx, 2));
    expect(() =>
      app.ctx.withWriteTransaction((tx) =>
        tx.run("INSERT INTO visits (id, table_id, opened_at, closed_at) VALUES ('second', 2, 'now', NULL)"),
      ),
    ).toThrow(/UNIQUE/);
  });

  it('creates the stream id once and keeps it', async () => {
    let app = await open();
    const streamId = app.ctx.db.getMeta('streamId');
    expect(streamId).toMatch(/^[0-9a-f-]{36}$/);
    app = await open();
    expect(app.ctx.db.getMeta('streamId')).toBe(streamId);
  });

  it('refuses a nested transaction and a write in a read transaction', async () => {
    const app = await open();
    expect(() => app.ctx.withWriteTransaction(() => app.ctx.withReadTransaction(() => 1))).toThrow(/already open/);
    expect(() => app.ctx.withReadTransaction((tx) => tx.run("UPDATE items SET sold_out = 1"))).toThrow(/cannot write/);
  });

  it('names the file when the database cannot be opened', () => {
    // A plain file where a folder should be: the database folder cannot be created.
    const blocker = `${dbFile}.blocker`;
    writeFileSync(blocker, 'not a folder');
    try {
      expect(() => new Database(`${blocker}/inner/table-order.db`)).toThrow(/Could not open the database file/);
    } finally {
      rmSync(blocker, { force: true });
    }
  });
});
