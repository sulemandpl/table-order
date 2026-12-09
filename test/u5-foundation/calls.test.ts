// Calls rules (U5, server part): open, one at a time per type, Done, ended at close (C12, C13 call.*; BR7.1 to BR7.6).
import { describe, expect, it } from 'vitest';
import type { ServerContext } from '../../server/context.ts';
import type { CallsService } from '../../server/components/calls/service.ts';
import { appErrorOf, placeV2, storedEvents, useFreshApp } from './fixtures.ts';

const callsOf = (ctx: ServerContext) => ctx.services.calls as unknown as CallsService;

describe('Calls (U5)', () => {
  const app = useFreshApp('u5-calls');

  function seated(tableId: number): string {
    return placeV2(app().ctx, tableId, [{ itemId: 'garden-soup', quantity: 1 }]).visitId;
  }
  const open = (tableId: number, body: Record<string, unknown>) =>
    app().ctx.withWriteTransaction((tx) => callsOf(app().ctx).open(tx, tableId, body));

  it('opens a waiter call for the table\'s visit and publishes call.opened to that table (BR7.1)', () => {
    const visitId = seated(5);
    const call = open(5, { type: 'waiter', visitId });
    expect(call).toMatchObject({ tableId: 5, visitId, type: 'waiter', doneAt: null });
    const event = storedEvents(app().ctx).find((stored) => stored.type === 'call.opened')!;
    expect(event).toMatchObject({ tableId: 5, staffOnly: false, data: { call } });
    expect(app().ctx.withReadTransaction((tx) => callsOf(app().ctx).listForTable(tx, 5))).toEqual([call]);
  });

  it('answers "Staff are on the way." for a second open call of the same type (BR7.1)', () => {
    const visitId = seated(5);
    const first = open(5, { type: 'bill', visitId });
    const again = appErrorOf(() => open(5, { type: 'bill', visitId }));
    expect(again).toMatchObject({ code: 'CALL_ALREADY_OPEN', httpStatus: 409, message: 'Staff are on the way.', details: { call: first } });
    expect(open(5, { type: 'waiter', visitId }).type).toBe('waiter');
  });

  it('refuses a bad type, a missing visit and a visit that is not the table\'s open one', () => {
    const visitId = seated(5);
    expect(appErrorOf(() => open(5, { type: 'chef', visitId })).details).toEqual({ field: 'type' });
    expect(appErrorOf(() => open(5, { type: 'waiter' })).details).toEqual({ field: 'visitId' });
    expect(appErrorOf(() => open(5, 'waiter' as unknown as Record<string, unknown>)).code).toBe('VALIDATION_FAILED');
    const closed = appErrorOf(() => open(6, { type: 'waiter', visitId }));
    expect(closed).toMatchObject({ code: 'TABLE_CLOSED', details: { currentVisitId: null } });
  });

  it('marks a call Done once; a second Done changes nothing (BR7.3)', () => {
    const { ctx } = app();
    const call = open(5, { type: 'waiter', visitId: seated(5) });
    const done = ctx.withWriteTransaction((tx) => callsOf(ctx).done(tx, call.callId));
    expect(done.doneAt).not.toBeNull();
    expect(ctx.withWriteTransaction((tx) => callsOf(ctx).done(tx, call.callId))).toEqual(done);
    expect(storedEvents(ctx).filter((event) => event.type === 'call.done').map((event) => event.data.reason)).toEqual(['staff']);
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => callsOf(ctx).done(tx, 'nope'))).code).toBe('NOT_FOUND');
  });

  it('ends every open call of a visit with reason closed (BR7.4)', () => {
    const { ctx } = app();
    const visitId = seated(8);
    open(8, { type: 'waiter', visitId });
    open(8, { type: 'bill', visitId });
    ctx.withWriteTransaction((tx) => callsOf(ctx).endForVisit(tx, visitId));
    expect(storedEvents(ctx).filter((event) => event.type === 'call.done').map((event) => event.data.reason)).toEqual(['closed', 'closed']);
    expect(ctx.withReadTransaction((tx) => callsOf(ctx).listOpen(tx))).toEqual([]);
  });

  it('lists every open call for staff, and none for a free table (BR7.5, BR7.6)', () => {
    const { ctx } = app();
    open(2, { type: 'waiter', visitId: seated(2) });
    open(9, { type: 'bill', visitId: seated(9) });
    expect(ctx.withReadTransaction((tx) => callsOf(ctx).listOpen(tx)).map((call) => [call.tableId, call.type])).toEqual([
      [2, 'waiter'],
      [9, 'bill'],
    ]);
    expect(ctx.withReadTransaction((tx) => callsOf(ctx).listForTable(tx, 10))).toEqual([]);
  });
});
