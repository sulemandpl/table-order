// Ordering storage: orders and their lines, and the Order view of C3 (BR3.6, BR3.10).
import type { Database, Tx } from '../../db.ts';
import type { Order, OrderStatus } from '../../context.ts';

export interface OrderRow {
  number: number;
  visit_id: string;
  table_id: number;
  status: OrderStatus;
  idempotency_key: string;
  placed_at: string;
  status_changed_at: string;
}

interface LineRow {
  order_number: number;
  menu_item_id: string;
  item_name: string;
  unit_price_cents: number;
  quantity: number;
}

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

const ORDER_SELECT = `SELECT orders.number, orders.visit_id, visits.table_id, orders.status, orders.idempotency_key,
  orders.placed_at, orders.status_changed_at FROM orders JOIN visits ON visits.id = orders.visit_id`;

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

export function insertOrder(
  tx: Tx,
  order: { number: number; visitId: string; key: string; at: string },
  lines: Array<{ itemId: string; itemName: string; unitPriceCents: number; quantity: number }>,
): void {
  tx.run(
    "INSERT INTO orders (number, visit_id, status, idempotency_key, placed_at, status_changed_at) VALUES (?, ?, 'PENDING', ?, ?, ?)",
    order.number,
    order.visitId,
    order.key,
    order.at,
    order.at,
  );
  for (const line of lines) {
    tx.run(
      'INSERT INTO order_lines (order_number, menu_item_id, item_name, unit_price_cents, quantity) VALUES (?, ?, ?, ?, ?)',
      order.number,
      line.itemId,
      line.itemName,
      line.unitPriceCents,
      line.quantity,
    );
  }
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

export function toOrders(tx: Tx, rows: OrderRow[]): Order[] {
  if (rows.length === 0) return [];
  const numbers = rows.map((row) => row.number);
  const lines = tx.all<LineRow>(
    `SELECT order_number, menu_item_id, item_name, unit_price_cents, quantity FROM order_lines
     WHERE order_number IN (${numbers.map(() => '?').join(', ')}) ORDER BY id`,
    ...numbers,
  );
  return rows.map((row) => {
    const own = lines
      .filter((line) => line.order_number === row.number)
      .map((line) => ({
        itemId: line.menu_item_id,
        itemName: line.item_name,
        unitPriceCents: line.unit_price_cents,
        quantity: line.quantity,
        lineTotalCents: line.unit_price_cents * line.quantity,
      }));
    return {
      number: row.number,
      tableId: row.table_id,
      visitId: row.visit_id,
      status: row.status,
      isNew: row.status === 'PENDING',
      placedAt: row.placed_at,
      statusChangedAt: row.status_changed_at,
      lines: own,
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
