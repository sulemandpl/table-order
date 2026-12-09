// Ordering storage: orders and their lines, and the Order view of C3 (BR3.6, BR3.10 of v1).
// v2 (U5): lines live in order_lines_v2 with line_options (C10; data step ordering:1, BR2.4). v1's order_lines
// table is kept exactly as it was, read once by the copy step and never written again.
import { randomUUID } from 'node:crypto';
import type { Database, Tx } from '../../db.ts';
import type { LineOptionView, LineState, Order, OrderLineView, OrderStatus, RemovedReason } from '../../context.ts';

export interface OrderRow {
  number: number;
  visit_id: string;
  table_id: number;
  status: OrderStatus;
  idempotency_key: string;
  placed_at: string;
  status_changed_at: string;
}

export interface LineRow {
  line_id: string;
  order_number: number;
  menu_item_id: string;
  item_name: string;
  price_cents: number;
  unit_price_cents: number;
  quantity: number;
  position: number;
  special_run_id: string | null;
  state: LineState;
  removed_reason: RemovedReason | null;
  replaced_by_line_id: string | null;
  changed_at: string | null;
  removed_at: string | null;
}

interface OptionRow {
  line_id: string;
  choice_id: string;
  group_name: string;
  choice_name: string;
  price_cents: number;
}

/** v1's storage, unchanged (the legacy order_lines table included). */
export function createOrderingTables(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      number INTEGER PRIMARY KEY CHECK (number >= 1),
      visit_id TEXT NOT NULL REFERENCES visits(id),
      status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PREPARING', 'COMPLETED', 'CANCELLED')),
      idempotency_key TEXT NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 16 AND 64),
      placed_at TEXT NOT NULL,
      status_changed_at TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS orders_by_visit ON orders(visit_id, number);
    CREATE TABLE IF NOT EXISTS order_lines (
      id INTEGER PRIMARY KEY,
      order_number INTEGER NOT NULL REFERENCES orders(number),
      menu_item_id TEXT NOT NULL REFERENCES items(id),
      item_name TEXT NOT NULL,
      unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 1),
      quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
      UNIQUE (order_number, menu_item_id)
    ) STRICT;
  `);
}

/**
 * ordering:1 (BR2.4): creates the new line tables and copies every v1 line once, as an active line with
 * lineId v1-<id>, unitPriceCents = priceCents = v1's price, and positions by v1 row id within each order.
 */
export function orderingStep1(tx: Tx): void {
  tx.run(`CREATE TABLE IF NOT EXISTS order_lines_v2 (
      line_id TEXT PRIMARY KEY,
      order_number INTEGER NOT NULL REFERENCES orders(number),
      menu_item_id TEXT NOT NULL REFERENCES items(id),
      item_name TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 0),
      quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
      position INTEGER NOT NULL CHECK (position >= 1),
      special_run_id TEXT,
      state TEXT NOT NULL DEFAULT 'active' CHECK (state IN ('active', 'changed', 'removed')),
      removed_reason TEXT CHECK (removed_reason IS NULL OR removed_reason IN ('unavailable', 'diner', 'swapped')),
      replaced_by_line_id TEXT,
      changed_at TEXT,
      removed_at TEXT,
      UNIQUE (order_number, position),
      CHECK ((state = 'removed') = (removed_reason IS NOT NULL AND removed_at IS NOT NULL)),
      CHECK ((removed_reason = 'swapped') = (replaced_by_line_id IS NOT NULL) OR removed_reason IS NULL)
    ) STRICT`);
  tx.run('CREATE INDEX IF NOT EXISTS order_lines_v2_by_item ON order_lines_v2(menu_item_id, state)');
  tx.run(`CREATE TABLE IF NOT EXISTS line_options (
      line_id TEXT NOT NULL REFERENCES order_lines_v2(line_id),
      choice_id TEXT NOT NULL,
      group_name TEXT NOT NULL,
      choice_name TEXT NOT NULL,
      price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
      position INTEGER NOT NULL CHECK (position >= 1),
      PRIMARY KEY (line_id, choice_id)
    ) STRICT`);
  tx.run(`INSERT OR IGNORE INTO order_lines_v2
      (line_id, order_number, menu_item_id, item_name, price_cents, unit_price_cents, quantity, position, state)
    SELECT 'v1-' || id, order_number, menu_item_id, item_name, unit_price_cents, unit_price_cents, quantity,
      ROW_NUMBER() OVER (PARTITION BY order_number ORDER BY id), 'active'
    FROM order_lines`);
}

const ORDER_SELECT = `SELECT orders.number, orders.visit_id, visits.table_id, orders.status, orders.idempotency_key,
  orders.placed_at, orders.status_changed_at FROM orders JOIN visits ON visits.id = orders.visit_id`;

const LINE_COLUMNS = `line_id, order_number, menu_item_id, item_name, price_cents, unit_price_cents, quantity, position,
  special_run_id, state, removed_reason, replaced_by_line_id, changed_at, removed_at`;

export function getOrderRow(tx: Tx, number: number): OrderRow | undefined {
  return tx.get<OrderRow>(`${ORDER_SELECT} WHERE orders.number = ?`, number);
}

export function getOrderRowByKey(tx: Tx, key: string): OrderRow | undefined {
  return tx.get<OrderRow>(`${ORDER_SELECT} WHERE orders.idempotency_key = ?`, key);
}

export function nextOrderNumber(tx: Tx): number {
  const row = tx.get<{ highest: number | null }>('SELECT MAX(number) AS highest FROM orders');
  return (row?.highest ?? 0) + 1;
}

/** A line to write: names and prices already copied from the menu (BR3.3). */
export interface NewLine {
  itemId: string;
  itemName: string;
  priceCents: number;
  unitPriceCents: number;
  quantity: number;
  options: LineOptionView[];
  specialRunId: string | null;
}

export function insertLine(
  tx: Tx,
  orderNumber: number,
  position: number,
  line: NewLine,
  state: 'active' | 'changed' = 'active',
  changedAt: string | null = null,
): string {
  const lineId = randomUUID();
  tx.run(
    `INSERT INTO order_lines_v2 (line_id, order_number, menu_item_id, item_name, price_cents, unit_price_cents, quantity,
       position, special_run_id, state, changed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    lineId,
    orderNumber,
    line.itemId,
    line.itemName,
    line.priceCents,
    line.unitPriceCents,
    line.quantity,
    position,
    line.specialRunId,
    state,
    changedAt,
  );
  line.options.forEach((option, index) => {
    tx.run(
      'INSERT INTO line_options (line_id, choice_id, group_name, choice_name, price_cents, position) VALUES (?, ?, ?, ?, ?, ?)',
      lineId,
      option.choiceId,
      option.groupName,
      option.choiceName,
      option.priceCents,
      index + 1,
    );
  });
  return lineId;
}

export function insertOrder(tx: Tx, order: { number: number; visitId: string; key: string; at: string }, lines: NewLine[]): void {
  tx.run(
    "INSERT INTO orders (number, visit_id, status, idempotency_key, placed_at, status_changed_at) VALUES (?, ?, 'PENDING', ?, ?, ?)",
    order.number,
    order.visitId,
    order.key,
    order.at,
    order.at,
  );
  lines.forEach((line, index) => insertLine(tx, order.number, index + 1, line));
}

export function getLine(tx: Tx, orderNumber: number, lineId: string): LineRow | undefined {
  return tx.get<LineRow>(`SELECT ${LINE_COLUMNS} FROM order_lines_v2 WHERE order_number = ? AND line_id = ?`, orderNumber, lineId);
}

export function lineRows(tx: Tx, orderNumber: number): LineRow[] {
  return tx.all<LineRow>(`SELECT ${LINE_COLUMNS} FROM order_lines_v2 WHERE order_number = ? ORDER BY position`, orderNumber);
}

export function lineOptions(tx: Tx, lineId: string): LineOptionView[] {
  return tx
    .all<OptionRow>('SELECT line_id, choice_id, group_name, choice_name, price_cents FROM line_options WHERE line_id = ? ORDER BY position', lineId)
    .map(toOption);
}

export function nextLinePosition(tx: Tx, orderNumber: number): number {
  const row = tx.get<{ highest: number | null }>('SELECT MAX(position) AS highest FROM order_lines_v2 WHERE order_number = ?', orderNumber);
  return (row?.highest ?? 0) + 1;
}

/** Marks a line removed once (BR8.2, BR8.3); answers whether it was still active or changed. */
export function markLineRemoved(tx: Tx, lineId: string, reason: RemovedReason, at: string, replacedBy: string | null = null): boolean {
  const { changes } = tx.run(
    `UPDATE order_lines_v2 SET state = 'removed', removed_reason = ?, removed_at = ?, replaced_by_line_id = ?
     WHERE line_id = ? AND state <> 'removed'`,
    reason,
    at,
    replacedBy,
    lineId,
  );
  return changes > 0;
}

/** Compare-and-set: changes the status only if it is still `from`. Answers whether it changed. */
export function compareAndSetStatus(tx: Tx, number: number, from: OrderStatus, to: OrderStatus, at: string): boolean {
  const { changes } = tx.run(
    'UPDATE orders SET status = ?, status_changed_at = ? WHERE number = ? AND status = ?',
    to,
    at,
    number,
    from,
  );
  return changes > 0;
}

function toOption(row: OptionRow): LineOptionView {
  return { choiceId: row.choice_id, groupName: row.group_name, choiceName: row.choice_name, priceCents: row.price_cents };
}

/** BR3.10: v1's fields (itemId, itemName, quantity, unitPriceCents) plus C10's. */
export function toLineView(row: LineRow, options: LineOptionView[]): OrderLineView {
  return {
    lineId: row.line_id,
    itemId: row.menu_item_id,
    itemName: row.item_name,
    name: row.item_name,
    unitPriceCents: row.unit_price_cents,
    priceCents: row.price_cents,
    quantity: row.quantity,
    lineTotalCents: row.state === 'removed' ? 0 : row.unit_price_cents * row.quantity,
    options,
    state: row.state,
    removedReason: row.removed_reason,
    replacedBy: row.replaced_by_line_id,
  };
}

export function toOrders(tx: Tx, rows: OrderRow[]): Order[] {
  if (rows.length === 0) return [];
  const numbers = rows.map((row) => row.number);
  const placeholders = numbers.map(() => '?').join(', ');
  const lines = tx.all<LineRow>(
    `SELECT ${LINE_COLUMNS} FROM order_lines_v2 WHERE order_number IN (${placeholders}) ORDER BY order_number, position`,
    ...numbers,
  );
  const options = tx.all<OptionRow>(
    `SELECT line_options.line_id, choice_id, group_name, choice_name, line_options.price_cents FROM line_options
     JOIN order_lines_v2 ON order_lines_v2.line_id = line_options.line_id
     WHERE order_lines_v2.order_number IN (${placeholders}) ORDER BY line_options.line_id, line_options.position`,
    ...numbers,
  );
  const optionsByLine = new Map<string, LineOptionView[]>();
  for (const option of options) {
    const list = optionsByLine.get(option.line_id) ?? [];
    list.push(toOption(option));
    optionsByLine.set(option.line_id, list);
  }
  return rows.map((row) => {
    const own = lines
      .filter((line) => line.order_number === row.number)
      .map((line) => toLineView(line, optionsByLine.get(line.line_id) ?? []));
    return {
      number: row.number,
      tableId: row.table_id,
      visitId: row.visit_id,
      status: row.status,
      isNew: row.status === 'PENDING',
      placedAt: row.placed_at,
      statusChangedAt: row.status_changed_at,
      lines: own,
      // BR3.2, BR10.1: only active and changed lines count (a removed line's total is 0).
      subtotalCents: own.reduce((sum, line) => sum + line.lineTotalCents, 0),
    };
  });
}

export function toOrder(tx: Tx, row: OrderRow): Order {
  return toOrders(tx, [row])[0];
}

export function listVisitOrderRows(tx: Tx, visitId: string, direction: 'ASC' | 'DESC'): OrderRow[] {
  return tx.all<OrderRow>(`${ORDER_SELECT} WHERE orders.visit_id = ? ORDER BY orders.number ${direction}`, visitId);
}

/** C14 listOpenOrdersWithItem: Pending or Preparing orders holding an active or changed line of the dish. */
export function openOrderRowsWithItem(tx: Tx, itemId: string): OrderRow[] {
  return tx.all<OrderRow>(
    `${ORDER_SELECT} WHERE orders.status IN ('PENDING', 'PREPARING') AND EXISTS (
       SELECT 1 FROM order_lines_v2 WHERE order_lines_v2.order_number = orders.number
         AND order_lines_v2.menu_item_id = ? AND order_lines_v2.state <> 'removed')
     ORDER BY orders.number`,
    itemId,
  );
}
