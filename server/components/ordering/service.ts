// Ordering rules: place, list, cancel, move and the board (BR3.1 to BR3.11).
import type { Order, OrderStatus, ServerContext, Tx } from '../../context.ts';
import { AppError, validationFailed } from '../../errors.ts';
import { TABLE_COUNT, isPlainObject, parseOrderNumber } from '../../validation.ts';
import {
  compareAndSetStatus,
  getOrderRow,
  getOrderRowByKey,
  insertOrder,
  listVisitOrderRows,
  nextOrderNumber,
  toOrder,
  toOrders,
} from './repository.ts';

export const MAX_LINES = 12;
export const MAX_QUANTITY = 20;

export interface PlaceResult {
  order: Order;
  /** false when a key already used replayed its first order (answer 200, not 201). */
  created: boolean;
}

interface PlacementLine {
  itemId: string;
  quantity: number;
}

function readKey(body: Record<string, unknown>): string {
  const key = body.idempotencyKey;
  if (typeof key !== 'string' || key.length < 16 || key.length > 64) {
    throw validationFailed('idempotencyKey must be a text of 16 to 64 characters.');
  }
  return key;
}

function readLines(body: Record<string, unknown>): PlacementLine[] {
  const { lines } = body;
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > MAX_LINES) {
    throw validationFailed(`An order needs 1 to ${MAX_LINES} different items.`);
  }
  const seen = new Set<string>();
  return lines.map((line) => {
    if (!isPlainObject(line) || typeof line.itemId !== 'string' || line.itemId === '') {
      throw validationFailed('Each line needs an itemId.');
    }
    const { quantity } = line;
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw validationFailed(`Each quantity must be a whole number from 1 to ${MAX_QUANTITY}.`);
    }
    if (seen.has(line.itemId)) throw validationFailed('Each item may appear only once in an order.');
    seen.add(line.itemId);
    return { itemId: line.itemId, quantity };
  });
}

function readVisitId(body: Record<string, unknown>): string | null {
  if (!('visitId' in body)) throw validationFailed('visitId is required (null when the table was free).');
  const { visitId } = body;
  if (visitId !== null && (typeof visitId !== 'string' || visitId === '')) {
    throw validationFailed('visitId must be a text or null.');
  }
  return visitId;
}

/** W3: one write-locked transaction; the caller has already opened it and checked the table id. */
export function placeOrder(ctx: ServerContext, tx: Tx, tableId: number, body: unknown): PlaceResult {
  if (!isPlainObject(body)) throw validationFailed('The order must be a JSON object.');

  // BR3.4: the key is checked before every other rule except the table id.
  const key = readKey(body);
  const existing = getOrderRowByKey(tx, key);
  if (existing) {
    if (existing.table_id !== tableId) {
      throw validationFailed('This submission key was already used at another table.');
    }
    return { order: toOrder(tx, existing), created: false };
  }

  // BR3.1
  const visitId = readVisitId(body);
  const lines = readLines(body);
  const items = ctx.services.menu.getItems(
    tx,
    lines.map((line) => line.itemId),
  );
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const unknown = lines.filter((line) => !itemsById.has(line.itemId));
  if (unknown.length > 0) {
    throw new AppError('ITEM_NOT_FOUND', 'One or more items are not on the menu.', 404, {
      itemIds: unknown.map((line) => line.itemId),
    });
  }

  // BR3.2: name every sold-out item; nothing is placed.
  const soldOut = lines.map((line) => itemsById.get(line.itemId)!).filter((item) => item.soldOut);
  if (soldOut.length > 0) {
    throw new AppError('ITEM_SOLD_OUT', `Sold out: ${soldOut.map((item) => item.name).join(', ')}.`, 409, {
      soldOutItems: soldOut.map((item) => ({ itemId: item.id, name: item.name })),
    });
  }

  // BR3.3: join only the visit the phone saw.
  const tables = ctx.services.tables;
  let orderVisitId: string;
  if (visitId === null) {
    orderVisitId = tables.getOrOpenVisit(tx, tableId);
  } else if (tables.isVisitOpen(tx, tableId, visitId)) {
    orderVisitId = visitId;
  } else {
    throw new AppError('TABLE_CLOSED', 'This table was closed. Your order was not placed.', 409, {
      currentVisitId: tables.getCurrentVisitId(tx, tableId),
    });
  }

  // BR3.5, BR3.6: the next number; names and prices copied from the menu, never from the request.
  const number = nextOrderNumber(tx);
  const at = new Date().toISOString();
  insertOrder(
    tx,
    { number, visitId: orderVisitId, key, at },
    lines.map((line) => {
      const item = itemsById.get(line.itemId)!;
      return { itemId: item.id, itemName: item.name, unitPriceCents: item.priceCents, quantity: line.quantity };
    }),
  );
  const order = toOrder(tx, getOrderRow(tx, number)!);
  ctx.services.liveUpdates.publish(tx, { type: 'order.placed', tableId, data: { order } });
  return { order, created: true };
}

/** BR3.7: the current visit's orders, newest first, cancelled included. */
export function listTableOrders(ctx: ServerContext, tx: Tx, tableId: number): { visitId: string | null; orders: Order[] } {
  const visitId = ctx.services.tables.getCurrentVisitId(tx, tableId);
  if (!visitId) return { visitId: null, orders: [] };
  return { visitId, orders: toOrders(tx, listVisitOrderRows(tx, visitId, 'DESC')) };
}

/** C5 service: oldest first, cancelled included. */
export function listVisitOrders(tx: Tx, visitId: string): Order[] {
  return toOrders(tx, listVisitOrderRows(tx, visitId, 'ASC'));
}

function orderNotFound(): AppError {
  return new AppError('ORDER_NOT_FOUND', 'We couldn\'t find this order.', 404);
}

function statusConflict(current: OrderStatus): AppError {
  return new AppError('STATUS_CONFLICT', `This order is already ${current.toLowerCase()}.`, 409, { currentStatus: current });
}

/** BR3.8: a diner cancels a Pending order of their own table; the first change wins. */
export function cancelOrder(ctx: ServerContext, tx: Tx, tableId: number, rawNumber: string): Order {
  const number = parseOrderNumber(rawNumber);
  const row = getOrderRow(tx, number);
  if (!row || row.table_id !== tableId) throw orderNotFound();
  const at = new Date().toISOString();
  if (!compareAndSetStatus(tx, number, 'PENDING', 'CANCELLED', at)) throw statusConflict(row.status);
  ctx.services.liveUpdates.publish(tx, { type: 'order.cancelled', tableId, data: { number, statusChangedAt: at } });
  return toOrder(tx, getOrderRow(tx, number)!);
}

const FORWARD_STEPS: ReadonlyArray<[OrderStatus, OrderStatus]> = [
  ['PENDING', 'PREPARING'],
  ['PREPARING', 'COMPLETED'],
];

/** BR3.9: staff move one step forward from the status they saw; the first change wins. */
export function moveOrder(ctx: ServerContext, tx: Tx, rawNumber: string, body: unknown): Order {
  const number = parseOrderNumber(rawNumber);
  if (!isPlainObject(body) || typeof body.from !== 'string' || typeof body.to !== 'string') {
    throw validationFailed('The move needs from and to.');
  }
  const step = FORWARD_STEPS.find(([from, to]) => from === body.from && to === body.to);
  if (!step) {
    throw validationFailed('An order moves one step forward only: Pending to Preparing, or Preparing to Completed.');
  }
  const [from, to] = step;
  const row = getOrderRow(tx, number);
  if (!row) throw orderNotFound();
  const at = new Date().toISOString();
  if (!compareAndSetStatus(tx, number, from, to, at)) throw statusConflict(row.status);
  ctx.services.liveUpdates.publish(tx, {
    type: 'order.status_changed',
    tableId: row.table_id,
    data: { number, from, to, statusChangedAt: at },
  });
  return toOrder(tx, getOrderRow(tx, number)!);
}

/** BR3.11: all 10 tables, each with its open visit's orders oldest first, or none when free. */
export function board(ctx: ServerContext, tx: Tx) {
  const tables = ctx.services.tables.listTables(tx);
  if (tables.length !== TABLE_COUNT) {
    console.warn(`The board expected ${TABLE_COUNT} tables but found ${tables.length}.`);
  }
  return {
    tables: tables.map((table) => ({
      tableId: table.id,
      label: table.label,
      visitId: table.currentVisitId,
      orders: table.currentVisitId ? listVisitOrders(tx, table.currentVisitId) : [],
    })),
  };
}
