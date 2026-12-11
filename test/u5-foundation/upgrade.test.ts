// U5 upgrade tests: a v1 database opened by v2 keeps every v1 order and bill (US2.1; AC2.1.1 to AC2.1.5;
// BR2.1 to BR2.5). The v1 database is built from test/u5-foundation/fixtures/v1-schema.sql.
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp, runDataSteps, stepOrder, type CreatedApp } from '../../server/app.ts';
import { projectRoot } from '../../server/config.ts';
import { Database } from '../../server/db.ts';
import type { ServerComponentModule } from '../../server/context.ts';
import { createBillingService } from '../../server/components/billing/service.ts';
import { listMenu } from '../../server/components/menu/repository.ts';
import { DISH_FACTS, SPECIAL_DISHES } from '../../server/components/menu/dishFacts.ts';
import { resetDb, testConfig, testDbFile } from '../helpers/server.ts';

const FIXTURE = resolve(projectRoot, 'test/u5-foundation/fixtures/v1-schema.sql');
const CHECKPOINT = resolve(projectRoot, 'data-v1/checkpoint-u4.db');

const opened: CreatedApp[] = [];
const files: string[] = [];

afterEach(() => {
  while (opened.length) opened.pop()!.close();
  while (files.length) resetDb(files.pop()!);
});

function v1Database(name: string): string {
  const file = testDbFile(`u5-upgrade-${name}`);
  resetDb(file);
  files.push(file);
  mkdirSync(dirname(file), { recursive: true });
  const raw = new DatabaseSync(file);
  raw.exec(readFileSync(FIXTURE, 'utf8'));
  raw.close();
  return file;
}

async function open(file: string): Promise<CreatedApp> {
  const created = await createApp(testConfig({ dbFile: file }));
  opened.push(created);
  return created;
}

/** v1's view of the data, read straight from v1's own tables. */
function v1Snapshot(file: string) {
  const raw = new DatabaseSync(file, { readOnly: true });
  try {
    const lines = raw.prepare('SELECT * FROM order_lines ORDER BY id').all();
    const orders = raw.prepare('SELECT * FROM orders ORDER BY number').all();
    const items = raw.prepare('SELECT id, category_id, name, description, price_cents, image, sold_out, position FROM items ORDER BY id').all();
    const bills = raw
      .prepare(
        `SELECT visits.table_id AS tableId, SUM(order_lines.unit_price_cents * order_lines.quantity) AS totalCents
         FROM visits JOIN orders ON orders.visit_id = visits.id JOIN order_lines ON order_lines.order_number = orders.number
         WHERE visits.closed_at IS NULL AND orders.status <> 'CANCELLED' GROUP BY visits.table_id ORDER BY visits.table_id`,
      )
      .all() as Array<{ tableId: number; totalCents: number }>;
    const subtotals = raw
      .prepare('SELECT order_number AS number, SUM(unit_price_cents * quantity) AS cents FROM order_lines GROUP BY order_number ORDER BY order_number')
      .all() as Array<{ number: number; cents: number }>;
    return { lines, orders, items, bills, subtotals };
  } finally {
    raw.close();
  }
}

function allVisitOrders(created: CreatedApp) {
  return created.ctx.withReadTransaction((tx) => {
    const visits = tx.all<{ id: string }>('SELECT id FROM visits ORDER BY opened_at');
    return visits
      .flatMap((visit) => created.ctx.services.ordering.listVisitOrders(tx, visit.id))
      .sort((a, b) => a.number - b.number);
  });
}

describe('U5 data upgrade', () => {
  it('keeps every v1 bill and order total the same after the upgrade (AC2.1.3)', async () => {
    const file = v1Database('bills');
    const before = v1Snapshot(file);
    const created = await open(file);
    const billing = createBillingService(created.ctx.services);
    const bills = created.ctx.withReadTransaction((tx) => before.bills.map(({ tableId }) => billing.getBill(tx, tableId)));
    expect(bills.map((bill) => ({ tableId: bill.tableId, totalCents: bill.totalCents }))).toEqual(before.bills);
    const orders = allVisitOrders(created);
    expect(orders.map((order) => ({ number: order.number, cents: order.subtotalCents }))).toEqual(before.subtotals);
    // Every line keeps v1's name, price and quantity, with no options.
    const line6 = orders.find((order) => order.number === 3)!.lines.find((line) => line.itemId === 'crispy-calamari')!;
    expect(line6).toMatchObject({ lineId: 'v1-6', itemName: 'Crispy Calamari', unitPriceCents: 750, priceCents: 750, quantity: 1, options: [], state: 'active' });
  });

  it('leaves v1\'s own rows exactly as they were (BR2.2)', async () => {
    const file = v1Database('untouched');
    const before = v1Snapshot(file);
    const created = await open(file);
    created.close();
    opened.pop();
    const after = v1Snapshot(file);
    expect(after.lines).toEqual(before.lines);
    expect(after.orders).toEqual(before.orders);
    expect(after.items.filter((item) => DISH_FACTS.some((dish) => dish.itemId === (item as { id: string }).id))).toEqual(before.items);
  });

  it('gives the 12 dishes their facts and option groups (AC2.1.1)', async () => {
    const created = await open(v1Database('facts'));
    const facts = created.ctx.withReadTransaction((tx) =>
      created.ctx.services.menu.getItemFacts(
        tx,
        DISH_FACTS.map((dish) => dish.itemId),
      ),
    );
    expect(facts).toHaveLength(12);
    for (const dish of facts) {
      expect(dish.prepMinutes).toBeGreaterThanOrEqual(1);
      expect(dish.isSpecial).toBe(false);
      if (dish.categoryId === 'mains') expect(dish.optionGroups.map((group) => group.optionGroupId)).toContain('spice');
      if (dish.categoryId === 'drinks') expect(dish.optionGroups.map((group) => group.optionGroupId)).toContain('size');
    }
    const several = (category: string) =>
      facts.some((dish) => dish.categoryId === category && dish.optionGroups.some((group) => group.kind === 'several'));
    expect(several('starters')).toBe(true);
    expect(several('mains')).toBe(true);
    const burger = facts.find((dish) => dish.itemId === 'chicken-burger')!;
    expect(burger.allergens).toEqual(['eggs', 'gluten', 'mustard', 'sesame']);
    expect(burger.prepMinutes).toBe(15);
    expect(burger.optionGroups[1].choices.map((choice) => [choice.choiceId, choice.priceCents])).toEqual([
      ['extras:no-onions', 0],
      ['extras:extra-cheese', 150],
      ['extras:add-bacon', 200],
    ]);
    // v1's sold-out mark survives the upgrade.
    expect(facts.find((dish) => dish.itemId === 'mushroom-risotto')!.soldOut).toBe(true);
  });

  it('adds the special dishes, ready to launch and hidden from the Menu (AC2.1.2)', async () => {
    const created = await open(v1Database('specials'));
    const { specials, menu } = created.ctx.withReadTransaction((tx) => ({
      specials: created.ctx.services.menu.listSpecialDishes(tx),
      menu: listMenu(tx),
    }));
    expect(specials.map((dish) => dish.id)).toEqual(['truffle-tagliatelle', 'spiced-lamb-flatbread', 'mango-passion-pavlova']);
    expect(specials.every((dish) => dish.isSpecial && dish.special === null)).toBe(true);
    const listed = menu.flatMap((category) => category.items.map((item) => item.id));
    expect(listed).toHaveLength(12);
    for (const dish of SPECIAL_DISHES) expect(listed).not.toContain(dish.itemId);
  });

  it('changes nothing when v2 starts again on an upgraded database (AC2.1.4)', async () => {
    const file = v1Database('restart');
    const first = await open(file);
    const meta = () =>
      first.ctx.db.raw.prepare("SELECT key, value FROM app_meta WHERE key LIKE 'step:%' ORDER BY key").all();
    const counts = (created: CreatedApp) =>
      created.ctx.withReadTransaction((tx) => ({
        items: tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM items')!.n,
        groups: tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM option_groups')!.n,
        choices: tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM option_choices')!.n,
        lines: tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM order_lines_v2')!.n,
      }));
    const steps = meta();
    // U8 adds its own one-time step, recovery:1 (a new table only); U5's three are unchanged.
    // U9 adds ratings:1 (a new table only) the same way.
    expect(steps.map((row) => (row as { key: string }).key)).toEqual(['step:live-updates:1', 'step:menu:1', 'step:ordering:1', 'step:ratings:1', 'step:recovery:1']);
    const before = counts(first);
    first.close();
    opened.pop();
    const second = await open(file);
    expect(second.ctx.db.raw.prepare("SELECT key, value FROM app_meta WHERE key LIKE 'step:%' ORDER BY key").all()).toEqual(steps);
    expect(counts(second)).toEqual(before);
    expect(runDataSteps(second.ctx.db, [])).toEqual([]);
  });

  it('rolls a failing step back and stops start-up naming it, keeping the steps before it (BR2.1)', () => {
    const file = testDbFile('u5-upgrade-failing-step');
    resetDb(file);
    files.push(file);
    const db = new Database(file);
    try {
      const component = (name: string, dataSteps: ServerComponentModule['dataSteps']): ServerComponentModule => ({ name, dataSteps });
      const components = [
        component('zeta', [
          { id: 'zeta:2', run: () => undefined },
          {
            id: 'zeta:1',
            run: (tx) => {
              tx.run('CREATE TABLE half_done (id INTEGER) STRICT');
              throw new Error('boom');
            },
          },
        ]),
        component('menu', [{ id: 'menu:1', run: (tx) => void tx.run('CREATE TABLE menu_done (id INTEGER) STRICT') }]),
      ];
      expect(stepOrder(components).map((c) => c.name)).toEqual(['menu', 'zeta']);
      expect(() => runDataSteps(db, components)).toThrow('The data step "zeta:1" failed and was rolled back: boom');
      expect(db.getMeta('step:menu:1')).not.toBeNull();
      expect(db.getMeta('step:zeta:1')).toBeNull();
      expect(db.getMeta('step:zeta:2')).toBeNull();
      const tables = db.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => (row as { name: string }).name);
      expect(tables).toContain('menu_done');
      expect(tables).not.toContain('half_done');
      expect(() => runDataSteps(db, [component('menu', [{ id: 'other:1', run: () => undefined }])])).toThrow(/must be named "menu:<n>"/);
    } finally {
      db.close();
    }
  });

  it('gives an empty database v1\'s tables, categories and dishes plus the facts and specials (AC2.1.5, BR2.5)', async () => {
    const file = testDbFile('u5-upgrade-empty');
    resetDb(file);
    files.push(file);
    const fresh = await open(file);
    const upgraded = await open(v1Database('compare'));
    const read = (created: CreatedApp) =>
      created.ctx.withReadTransaction((tx) => ({
        tables: tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM tables')!.n,
        categories: tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM categories')!.n,
        dishes: tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM items WHERE is_special = 0')!.n,
        specials: tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM items WHERE is_special = 1')!.n,
        facts: created.ctx.services.menu
          .getItemFacts(tx, [...DISH_FACTS, ...SPECIAL_DISHES].map((dish) => dish.itemId))
          .map(({ soldOut: _soldOut, ...rest }) => rest),
      }));
    const freshData = read(fresh);
    expect(freshData).toMatchObject({ tables: 10, categories: 4, dishes: 12, specials: 3 });
    expect(freshData.facts).toEqual(read(upgraded).facts);
  });

  it('numbers each copied order\'s lines by v1 row id (BR2.4)', async () => {
    const created = await open(v1Database('positions'));
    const orders = allVisitOrders(created);
    const lineIds = (number: number) => orders.find((order) => order.number === number)!.lines.map((line) => line.lineId);
    expect(lineIds(1)).toEqual(['v1-1', 'v1-2']);
    expect(lineIds(6)).toEqual(['v1-9', 'v1-10', 'v1-11']);
    const positions = created.ctx.withReadTransaction((tx) =>
      tx.all<{ line_id: string; position: number }>("SELECT line_id, position FROM order_lines_v2 WHERE order_number = 6 ORDER BY position"),
    );
    expect(positions).toEqual([
      { line_id: 'v1-9', position: 1 },
      { line_id: 'v1-10', position: 2 },
      { line_id: 'v1-11', position: 3 },
    ]);
  });

  it.runIf(existsSync(CHECKPOINT))('opens a copy of the v1 checkpoint database and keeps every bill (AC2.1.3)', async () => {
    const copy = testDbFile('u5-upgrade-checkpoint-copy');
    resetDb(copy);
    files.push(copy);
    mkdirSync(dirname(copy), { recursive: true });
    // The original is only read (copied with its WAL side files); v2 opens the copy.
    for (const suffix of ['', '-wal', '-shm']) {
      if (existsSync(CHECKPOINT + suffix)) copyFileSync(CHECKPOINT + suffix, copy + suffix);
    }
    const before = v1Snapshot(copy);
    const created = await open(copy);
    const orders = allVisitOrders(created);
    expect(orders.map((order) => ({ number: order.number, cents: order.subtotalCents }))).toEqual(before.subtotals);
    const billing = createBillingService(created.ctx.services);
    const bills = created.ctx.withReadTransaction((tx) => before.bills.map(({ tableId }) => billing.getBill(tx, tableId).totalCents));
    expect(bills).toEqual(before.bills.map((bill) => bill.totalCents));
    created.close();
    opened.pop();
    expect(v1Snapshot(copy).lines).toEqual(before.lines);
  });
});
