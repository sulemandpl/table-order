// Specials rules (server part): launch, portions in the order's transaction, ending, portions coming back
// (C11, C13 special.*, C14 takePortions; BR6.1 to BR6.5). The Specials screen is U6's.
import { randomUUID } from 'node:crypto';
import type { ServerContext, Tx } from '../../context.ts';
import { AppError, validationFailed } from '../../errors.ts';
import { isPlainObject } from '../../validation.ts';
import { endRun, getOpenRun, getRun, insertRun, isRunning, setLeft, type EndReason, type RunRow } from './repository.ts';

export const MINUTES = { min: 5, max: 120 } as const;
export const PORTIONS = { min: 1, max: 99 } as const;

/** C11 SpecialRun. */
export interface SpecialRun {
  runId: string;
  itemId: string;
  name: string;
  startedAt: string;
  endsAt: string;
  portions: number;
  left: number;
}

function wholeNumberIn(body: Record<string, unknown>, field: string, range: { min: number; max: number }, message: string): number {
  const value = body[field];
  if (typeof value !== 'number' || !Number.isInteger(value) || value < range.min || value > range.max) {
    throw validationFailed(message, { field, min: range.min, max: range.max });
  }
  return value;
}

export function notRunning(itemId: string | null): AppError {
  return new AppError(
    'SPECIAL_NOT_RUNNING',
    'This special is no longer available.',
    409,
    itemId === null ? undefined : { itemId },
  );
}

export function createSpecialsService(ctx: ServerContext) {
  const nameOf = (tx: Tx, itemId: string) => ctx.services.menu.getItemFacts(tx, [itemId])[0]?.name ?? itemId;

  function toRun(tx: Tx, row: RunRow): SpecialRun {
    return {
      runId: row.run_id,
      itemId: row.menu_item_id,
      name: nameOf(tx, row.menu_item_id),
      startedAt: row.started_at,
      endsAt: row.ends_at,
      portions: row.portions_total,
      left: row.portions_left,
    };
  }

  function end(tx: Tx, row: RunRow, reason: EndReason, at: string): void {
    if (!endRun(tx, row.run_id, reason, at)) return;
    ctx.services.liveUpdates.publish(tx, {
      type: 'special.ended',
      tableId: null,
      data: { runId: row.run_id, itemId: row.menu_item_id, reason },
    });
  }

  /** The open run, ending it first when its time has passed. */
  function currentRun(tx: Tx, nowMs: number): RunRow | null {
    const row = getOpenRun(tx);
    if (!row) return null;
    if (isRunning(row, nowMs)) return row;
    if (tx.writable) end(tx, row, 'time-up', new Date(nowMs).toISOString());
    return null;
  }

  /** BR6.2: the running run of a dish, or null. */
  function runningFor(tx: Tx, itemId: string, nowMs = Date.now()): { runId: string; endsAt: string; left: number } | null {
    const row = getOpenRun(tx);
    if (!isRunning(row, nowMs) || row.menu_item_id !== itemId) return null;
    return { runId: row.run_id, endsAt: row.ends_at, left: row.portions_left };
  }

  /** BR6.1: one special at a time, 5 to 120 minutes, 1 to 99 portions. */
  function launch(tx: Tx, body: unknown, nowMs = Date.now()): SpecialRun {
    if (!isPlainObject(body)) throw validationFailed('The launch must be a JSON object.');
    const minutes = wholeNumberIn(body, 'minutes', MINUTES, 'The time must be 5 to 120 minutes.');
    const portions = wholeNumberIn(body, 'portions', PORTIONS, 'The portions must be 1 to 99.');
    if (typeof body.itemId !== 'string' || body.itemId === '') {
      throw validationFailed('itemId is required.', { field: 'itemId' });
    }
    const facts = ctx.services.menu.getItemFacts(tx, [body.itemId])[0];
    if (!facts || !facts.isSpecial) {
      throw new AppError('ITEM_NOT_FOUND', 'That is not one of the special dishes.', 404);
    }
    const running = currentRun(tx, nowMs);
    if (running) {
      const run = toRun(tx, running);
      throw new AppError('SPECIAL_ALREADY_RUNNING', `${run.name} is already running.`, 409, { running: run });
    }
    const startedAt = new Date(nowMs).toISOString();
    const endsAt = new Date(nowMs + minutes * 60_000).toISOString();
    const runId = randomUUID();
    insertRun(tx, { runId, itemId: facts.itemId, startedAt, endsAt, portions });
    const run = toRun(tx, getRun(tx, runId)!);
    const item = ctx.services.menu.getMenuItem(tx, facts.itemId);
    ctx.services.liveUpdates.publish(tx, { type: 'special.launched', tableId: null, data: { run, item } });
    return run;
  }

  /** C11 DELETE: staff end the running special now. */
  function endByStaff(tx: Tx, nowMs = Date.now()): SpecialRun {
    const running = currentRun(tx, nowMs);
    if (!running) throw notRunning(null);
    end(tx, running, 'staff', new Date(nowMs).toISOString());
    return toRun(tx, getRun(tx, running.run_id)!);
  }

  /** BR6.3: inside the place-order (or swap) transaction. */
  function takePortions(tx: Tx, itemId: string, quantity: number, nowMs = Date.now()): { runId: string; left: number } {
    const running = currentRun(tx, nowMs);
    if (!running || running.menu_item_id !== itemId) throw notRunning(itemId);
    if (quantity > running.portions_left) {
      const name = nameOf(tx, itemId);
      throw new AppError('NOT_ENOUGH_PORTIONS', `Only ${running.portions_left} ${name} are left.`, 409, {
        itemId,
        left: running.portions_left,
      });
    }
    const left = running.portions_left - quantity;
    setLeft(tx, running.run_id, left);
    ctx.services.liveUpdates.publish(tx, {
      type: 'special.portions_changed',
      tableId: null,
      data: { runId: running.run_id, left },
    });
    if (left === 0) end(tx, running, 'sold-out', new Date(nowMs).toISOString());
    return { runId: running.run_id, left };
  }

  /** BR6.5: portions go back only to the run that is still running. */
  function returnPortions(tx: Tx, runId: string | null, quantity: number, nowMs = Date.now()): void {
    if (!runId) return;
    const row = getRun(tx, runId);
    if (!isRunning(row, nowMs)) return;
    const left = Math.min(row.portions_total, row.portions_left + quantity);
    if (left === row.portions_left) return;
    setLeft(tx, runId, left);
    ctx.services.liveUpdates.publish(tx, { type: 'special.portions_changed', tableId: null, data: { runId, left } });
  }

  /** BR6.4: the 1-second check. Answers whether a run ended. */
  function endIfTimeUp(nowMs = Date.now()): boolean {
    const due = ctx.withReadTransaction((tx) => {
      const row = getOpenRun(tx);
      return !!row && !isRunning(row, nowMs);
    });
    if (!due) return false;
    return ctx.withWriteTransaction((tx) => {
      const row = getOpenRun(tx);
      if (!row || isRunning(row, nowMs)) return false;
      end(tx, row, 'time-up', new Date(nowMs).toISOString());
      return true;
    });
  }

  function list(tx: Tx, nowMs = Date.now()) {
    const row = getOpenRun(tx);
    return {
      dishes: ctx.services.menu.listSpecialDishes(tx),
      running: isRunning(row, nowMs) ? toRun(tx, row) : null,
    };
  }

  return { launch, endByStaff, takePortions, returnPortions, runningFor, endIfTimeUp, list };
}

export type SpecialsService = ReturnType<typeof createSpecialsService>;
