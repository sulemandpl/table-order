// Ordering rules: place, list, cancel, move and the board (BR3.1 to BR3.11 of v1).
// v2 (U5): options and repeated dishes (BR3.1 to BR3.6), special portions in the place-order transaction (BR6.3),
// swapLine and removeLine (BR8.2, BR8.3), status listeners on every change (BR8.4), and the C14 reads (BR8.5).
import type { Order, OrderStatus, ServerContext, StatusChange, Tx } from '../../context.ts';
import { AppError, validationFailed } from '../../errors.ts';
import { TABLE_COUNT, isPlainObject, parseOrderNumber } from '../../validation.ts';
import {
  compareAndSetStatus,
  getLine,
  getOrderRow,
  getOrderRowByKey,
  insertLine,
  insertOrder,
  lineRows,
  listVisitOrderRows,
  markLineRemoved,
  nextLinePosition,
  nextOrderNumber,
  openOrderRowsWithItem,
  toLineView,
  lineOptions,
  toOrder,
  toOrders,
  type NewLine,
  type OrderRow,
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
  /** undefined when the line sent none: the dish's default choices (BR3.1). */
  choiceIds: string[] | undefined;
}

type StatusListener = (tx: Tx, change: StatusChange) => void;

const listeners = new WeakMap<ServerContext, StatusListener[]>();

/** C14 onStatusChange (BR8.4): listeners run inside the change's transaction; one that throws rolls it back. */
export function onStatusChange(ctx: ServerContext, listener: StatusListener): void {
  const list = listeners.get(ctx) ?? [];
  list.push(listener);
  listeners.set(ctx, list);
}

function tellListeners(ctx: ServerContext, tx: Tx, change: StatusChange): void {
  for (const listener of listeners.get(ctx) ?? []) listener(tx, change);
}

function readKey(body: Record<string, unknown>): string {
  const key = body.idempotencyKey;
  if (typeof key !== 'string' || key.length < 16 || key.length > 64) {
    throw validationFailed('idempotencyKey must be a text of 16 to 64 characters.');
  }
  return key;
}

/** BR3.5, BR3.6: 1 to 12 lines of quantity 1 to 20; the same dish may appear on several lines. */
function readLines(body: Record<string, unknown>): PlacementLine[] {
  const { lines } = body;
  if (!Array.isArray(lines) || lines.length < 1 || lines.length > MAX_LINES) {
    throw validationFailed(`An order needs 1 to ${MAX_LINES} lines.`, { field: 'lines', min: 1, max: MAX_LINES });
  }
  return lines.map((line) => {
    if (!isPlainObject(line) || typeof line.itemId !== 'string' || line.itemId === '') {
      throw validationFailed('Each line needs an itemId.');
    }
    const { quantity } = line;
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw validationFailed(`Each quantity must be a whole number from 1 to ${MAX_QUANTITY}.`, {
        field: 'quantity',
        min: 1,
        max: MAX_QUANTITY,
      });
    }
    const { choiceIds } = line;
    if (choiceIds !== undefined && !Array.isArray(choiceIds)) {
      throw new AppError('OPTIONS_INVALID', 'choiceIds must be a list of option ids.', 400, { itemId: line.itemId, field: 'choiceIds' });
    }
    return { itemId: line.itemId, quantity, choiceIds: choiceIds as string[] | undefined };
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

/** W6: one write-locked transaction; the caller has already opened it and checked the table id. */
export function placeOrder(ctx: ServerContext, tx: Tx, tableId: number, body: unknown): PlaceResult {
  if (!isPlainObject(body)) throw validationFailed('The order must be a JSON object.');

  // BR3.4 (v1): the key is checked before every other rule except the table id.
  const key = readKey(body);
  const existing = getOrderRowByKey(tx, key);
  if (existing) {
    if (existing.table_id !== tableId) {
      throw validationFailed('This submission key was already used at another table.');
    }
    return { order: toOrder(tx, existing), created: false };
  }

  const visitId = readVisitId(body);
  const lines = readLines(body);
  const { menu } = ctx.services;
  const facts = menu.getItemFacts(
    tx,
    lines.map((line) => line.itemId),
  );
  const factsById = new Map(facts.map((item) => [item.itemId, item]));
  const unknown = [...new Set(lines.filter((line) => !factsById.has(line.itemId)).map((line) => line.itemId))];
  if (unknown.length > 0) {
    throw new AppError('ITEM_NOT_FOUND', 'One or more items are not on the menu.', 404, { itemIds: unknown });
  }

  // v1 BR3.2: name every sold-out item; nothing is placed.
  const soldOut = [...new Set(lines.map((line) => line.itemId))].map((id) => factsById.get(id)!).filter((item) => item.soldOut);
  if (soldOut.length > 0) {
    throw new AppError('ITEM_SOLD_OUT', `Sold out: ${soldOut.map((item) => item.name).join(', ')}.`, 409, {
      soldOutItems: soldOut.map((item) => ({ itemId: item.itemId, name: item.name })),
    });
  }

  // BR3.1, BR3.2: each line's choices checked and priced on the server.
  const priced = lines.map((line) => ({ line, price: menu.priceWithChoices(tx, line.itemId, line.choiceIds) }));

  // v1 BR3.3: join only the visit the phone saw.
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

  // BR6.3: a special dish takes its portions here, all of the order's quantity at once.
  const runIds = new Map<string, string>();
  for (const itemId of new Set(lines.map((line) => line.itemId))) {
    if (!factsById.get(itemId)!.isSpecial) continue;
    const quantity = lines.filter((line) => line.itemId === itemId).reduce((sum, line) => sum + line.quantity, 0);
    runIds.set(itemId, ctx.services.specials.takePortions(tx, itemId, quantity).runId);
  }

  // BR3.3: names and prices copied from the menu, never from the request.
  const number = nextOrderNumber(tx);
  const at = new Date().toISOString();
  insertOrder(
    tx,
    { number, visitId: orderVisitId, key, at },
    priced.map(({ line, price }): NewLine => {
      const item = factsById.get(line.itemId)!;
      return {
        itemId: item.itemId,
        itemName: item.name,
        priceCents: item.priceCents,
        unitPriceCents: price.unitPriceCents,
        quantity: line.quantity,
        options: price.options,
        specialRunId: runIds.get(item.itemId) ?? null,
      };
    }),
  );
  const order = toOrder(tx, getOrderRow(tx, number)!);
  ctx.services.liveUpdates.publish(tx, { type: 'order.placed', tableId, data: { order } });
  return { order, created: true };
}

/** v1 BR3.7: the current visit's orders, newest first, cancelled included. */
export function listTableOrders(ctx: ServerContext, tx: Tx, tableId: number): { visitId: string | null; orders: Order[] } {
  const visitId = ctx.services.tables.getCurrentVisitId(tx, tableId);
  if (!visitId) return { visitId: null, orders: [] };
  return { visitId, orders: toOrders(tx, listVisitOrderRows(tx, visitId, 'DESC')) };
}

/** C5/C14 service: oldest first, cancelled included, with C10 lines. */
export function listVisitOrders(tx: Tx, visitId: string): Order[] {
  return toOrders(tx, listVisitOrderRows(tx, visitId, 'ASC'));
}

/** C14 (BR8.5). */
export function listOpenOrdersWithItem(tx: Tx, itemId: string): Order[] {
  return toOrders(tx, openOrderRowsWithItem(tx, itemId));
}

function orderNotFound(): AppError {
  return new AppError('ORDER_NOT_FOUND', 'We couldn\'t find this order.', 404);
}

function statusConflict(current: OrderStatus): AppError {
  return new AppError('STATUS_CONFLICT', `This order is already ${current.toLowerCase()}.`, 409, { currentStatus: current });
}

function lineNotFound(): AppError {
  return new AppError('LINE_NOT_FOUND', 'That line is not on this order.', 404);
}

/** BR6.5: an order taken off gives the portions of its live lines back to the run they came from. */
function returnLinePortions(ctx: ServerContext, tx: Tx, number: number): void {
  for (const line of lineRows(tx, number)) {
    if (line.state !== 'removed' && line.special_run_id) {
      ctx.services.specials.returnPortions(tx, line.special_run_id, line.quantity);
    }
  }
}

/** v1 BR3.8: a diner cancels a Pending order of their own table; the first change wins. */
export function cancelOrder(ctx: ServerContext, tx: Tx, tableId: number, rawNumber: string): Order {
  const number = parseOrderNumber(rawNumber);
  const row = getOrderRow(tx, number);
  if (!row || row.table_id !== tableId) throw orderNotFound();
  const at = new Date().toISOString();
  if (!compareAndSetStatus(tx, number, 'PENDING', 'CANCELLED', at)) throw statusConflict(row.status);
  returnLinePortions(ctx, tx, number);
  tellListeners(ctx, tx, { number, tableId, from: 'PENDING', to: 'CANCELLED' });
  ctx.services.liveUpdates.publish(tx, { type: 'order.cancelled', tableId, data: { number, statusChangedAt: at } });
  return toOrder(tx, getOrderRow(tx, number)!);
}

const FORWARD_STEPS: ReadonlyArray<[OrderStatus, OrderStatus]> = [
  ['PENDING', 'PREPARING'],
  ['PREPARING', 'COMPLETED'],
];

/** v1 BR3.9: staff move one step forward from the status they saw; the first change wins. */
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
  tellListeners(ctx, tx, { number, tableId: row.table_id, from, to });
  ctx.services.liveUpdates.publish(tx, {
    type: 'order.status_changed',
    tableId: row.table_id,
    data: { number, from, to, statusChangedAt: at },
  });
  return toOrder(tx, getOrderRow(tx, number)!);
}

/** The checks swapLine and removeLine share (C14). */
function openOrderAndLine(tx: Tx, number: number, lineId: string): { row: OrderRow; line: NonNullable<ReturnType<typeof getLine>> } {
  const row = getOrderRow(tx, number);
  if (!row) throw orderNotFound();
  if (row.status === 'COMPLETED' || row.status === 'CANCELLED') throw statusConflict(row.status);
  const line = getLine(tx, number, lineId);
  if (!line || line.state === 'removed') throw lineNotFound();
  return { row, line };
}

/** BR8.2: keep the old line as removed (swapped), add a changed line; never raise the line's total. */
export function swapLine(
  ctx: ServerContext,
  tx: Tx,
  number: number,
  lineId: string,
  change: { itemId: string; choiceIds?: string[] },
): Order {
  const { row, line } = openOrderAndLine(tx, number, lineId);
  if (!isPlainObject(change) || typeof change.itemId !== 'string' || change.itemId === '') {
    throw validationFailed('The swap needs the new dish.', { field: 'itemId' });
  }
  const dish = ctx.services.menu.getItemFacts(tx, [change.itemId])[0];
  if (!dish) throw new AppError('ITEM_NOT_FOUND', 'That dish is not on the menu.', 404, { itemIds: [change.itemId] });
  if (dish.soldOut) {
    throw new AppError('ITEM_SOLD_OUT', `Sold out: ${dish.name}.`, 409, { soldOutItems: [{ itemId: dish.itemId, name: dish.name }] });
  }
  const price = ctx.services.menu.priceWithChoices(tx, dish.itemId, change.choiceIds ?? [], { fillMissing: true });
  const oldTotal = line.unit_price_cents * line.quantity;
  if (price.unitPriceCents * line.quantity > oldTotal) {
    throw validationFailed('The new dish would cost more than the one it replaces.', { reason: 'dearer' });
  }
  const specialRunId = dish.isSpecial ? ctx.services.specials.takePortions(tx, dish.itemId, line.quantity).runId : null;

  const at = new Date().toISOString();
  const newLineId = insertLine(
    tx,
    number,
    nextLinePosition(tx, number),
    {
      itemId: dish.itemId,
      itemName: dish.name,
      priceCents: dish.priceCents,
      unitPriceCents: price.unitPriceCents,
      quantity: line.quantity,
      options: price.options,
      specialRunId,
    },
    'changed',
    at,
  );
  markLineRemoved(tx, line.line_id, 'swapped', at, newLineId);
  ctx.services.specials.returnPortions(tx, line.special_run_id, line.quantity);

  const order = toOrder(tx, getOrderRow(tx, number)!);
  const newLine = getLine(tx, number, newLineId)!;
  ctx.services.liveUpdates.publish(tx, {
    type: 'order.line_swapped',
    tableId: row.table_id,
    data: { number, oldLineId: line.line_id, line: toLineView(newLine, lineOptions(tx, newLineId)), totalCents: order.subtotalCents },
  });
  return order;
}

/** BR8.3: keep the line as removed; removing the last live line cancels the order. */
export function removeLine(ctx: ServerContext, tx: Tx, number: number, lineId: string, reason: 'unavailable' | 'diner'): Order {
  if (reason !== 'unavailable' && reason !== 'diner') {
    throw validationFailed('reason must be unavailable or diner.', { field: 'reason' });
  }
  const { row, line } = openOrderAndLine(tx, number, lineId);
  const at = new Date().toISOString();
  markLineRemoved(tx, line.line_id, reason, at);
  ctx.services.specials.returnPortions(tx, line.special_run_id, line.quantity);

  const stillLive = lineRows(tx, number).some((other) => other.state !== 'removed');
  let orderStatus: OrderStatus = row.status;
  if (!stillLive) {
    if (!compareAndSetStatus(tx, number, row.status, 'CANCELLED', at)) throw statusConflict(row.status);
    orderStatus = 'CANCELLED';
    tellListeners(ctx, tx, { number, tableId: row.table_id, from: row.status, to: 'CANCELLED' });
  }
  const order = toOrder(tx, getOrderRow(tx, number)!);
  ctx.services.liveUpdates.publish(tx, {
    type: 'order.line_removed',
    tableId: row.table_id,
    data: { number, lineId: line.line_id, reason, totalCents: order.subtotalCents, orderStatus },
  });
  if (orderStatus === 'CANCELLED') {
    ctx.services.liveUpdates.publish(tx, { type: 'order.cancelled', tableId: row.table_id, data: { number, statusChangedAt: at } });
  }
  return order;
}

/** v1 BR3.11: all 10 tables, each with its open visit's orders oldest first, or none when free. */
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
