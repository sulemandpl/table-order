// Calls rules: open a waiter or bill call, Done, and ending a visit's calls at close
// (C12, C13 call.*, C14 endForVisit; BR7.1 to BR7.6). The board's chips are U7's.
import { randomUUID } from 'node:crypto';
import type { ServerContext, Tx } from '../../context.ts';
import { AppError, validationFailed } from '../../errors.ts';
import { isPlainObject } from '../../validation.ts';
import {
  getCall,
  getOpenCall,
  insertCall,
  listOpenCalls,
  markDone,
  toCall,
  type CallRow,
  type CallType,
  type DoneReason,
  type TableCall,
} from './repository.ts';

export const CALL_TYPES: readonly CallType[] = ['waiter', 'bill'];

export function createCallsService(ctx: ServerContext) {
  function publishDone(tx: Tx, row: CallRow, reason: DoneReason, at: string): void {
    ctx.services.liveUpdates.publish(tx, {
      type: 'call.done',
      tableId: row.table_id,
      data: { callId: row.call_id, type: row.type, doneAt: at, reason },
    });
  }

  /** C12 GET: the table's open calls for its open visit; none when the table is free (BR7.6). */
  function listForTable(tx: Tx, tableId: number): TableCall[] {
    const visitId = ctx.services.tables.getCurrentVisitId(tx, tableId);
    if (!visitId) return [];
    return listOpenCalls(tx, visitId).map(toCall);
  }

  /** BR7.1: the table id is already checked; answers the new call or throws CALL_ALREADY_OPEN. */
  function open(tx: Tx, tableId: number, body: unknown): TableCall {
    if (!isPlainObject(body)) throw validationFailed('The call must be a JSON object.');
    const type = body.type;
    if (typeof type !== 'string' || !CALL_TYPES.includes(type as CallType)) {
      throw validationFailed('type must be waiter or bill.', { field: 'type' });
    }
    if (typeof body.visitId !== 'string' || body.visitId === '') {
      throw validationFailed('visitId is required.', { field: 'visitId' });
    }
    const tables = ctx.services.tables;
    if (!tables.isVisitOpen(tx, tableId, body.visitId)) {
      throw new AppError('TABLE_CLOSED', 'This table was closed.', 409, {
        currentVisitId: tables.getCurrentVisitId(tx, tableId),
      });
    }
    const existing = getOpenCall(tx, body.visitId, type as CallType);
    if (existing) {
      throw new AppError('CALL_ALREADY_OPEN', 'Staff are on the way.', 409, { call: toCall(existing) });
    }
    const callId = randomUUID();
    insertCall(tx, { callId, tableId, visitId: body.visitId, type: type as CallType, at: new Date().toISOString() });
    const call = toCall(getCall(tx, callId)!);
    ctx.services.liveUpdates.publish(tx, { type: 'call.opened', tableId, data: { call } });
    return call;
  }

  /** BR7.3: Done; repeating it answers the same call and changes nothing. */
  function done(tx: Tx, callId: string): TableCall {
    const row = getCall(tx, callId);
    if (!row) throw new AppError('NOT_FOUND', 'There is no such call.', 404);
    if (row.done_at === null) {
      const at = new Date().toISOString();
      markDone(tx, callId, 'staff', at);
      publishDone(tx, row, 'staff', at);
    }
    return toCall(getCall(tx, callId)!);
  }

  /** BR7.4: Billing calls it in the close-table transaction. */
  function endForVisit(tx: Tx, visitId: string): void {
    const at = new Date().toISOString();
    for (const row of listOpenCalls(tx, visitId)) {
      if (markDone(tx, row.call_id, 'closed', at)) publishDone(tx, row, 'closed', at);
    }
  }

  /** BR7.5 */
  function listOpen(tx: Tx): TableCall[] {
    return listOpenCalls(tx).map(toCall);
  }

  return { listForTable, open, done, endForVisit, listOpen };
}

export type CallsService = ReturnType<typeof createCallsService>;
