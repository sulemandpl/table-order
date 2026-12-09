// Calls repository (U5): one open call per visit and type (C12; BR7.1, BR7.3).
import { describe, expect, it } from 'vitest';
import { getCall, getOpenCall, insertCall, listOpenCalls, markDone, toCall } from '../../server/components/calls/repository.ts';
import { useFreshApp } from './fixtures.ts';

const AT = '2026-12-09T12:00:00.000Z';

describe('Calls repository (U5)', () => {
  const app = useFreshApp('u5-calls-repo');

  function visit(tableId: number): string {
    const { ctx } = app();
    return ctx.withWriteTransaction((tx) => ctx.services.tables.getOrOpenVisit(tx, tableId));
  }

  it('stores a call and answers it in the C12 shape', () => {
    const { ctx } = app();
    const visitId = visit(5);
    ctx.withWriteTransaction((tx) => insertCall(tx, { callId: 'c1', tableId: 5, visitId, type: 'waiter', at: AT }));
    const row = ctx.withReadTransaction((tx) => getOpenCall(tx, visitId, 'waiter'))!;
    expect(toCall(row)).toEqual({ callId: 'c1', tableId: 5, visitId, type: 'waiter', openedAt: AT, doneAt: null });
    expect(ctx.withReadTransaction((tx) => getOpenCall(tx, visitId, 'bill'))).toBeUndefined();
  });

  it('refuses a second open call of the same type for the visit', () => {
    const { ctx } = app();
    const visitId = visit(5);
    ctx.withWriteTransaction((tx) => insertCall(tx, { callId: 'c1', tableId: 5, visitId, type: 'waiter', at: AT }));
    expect(() => ctx.withWriteTransaction((tx) => insertCall(tx, { callId: 'c2', tableId: 5, visitId, type: 'waiter', at: AT }))).toThrow(
      /UNIQUE constraint failed/,
    );
  });

  it('allows a waiter call and a bill call at once, and a new call once the first is done', () => {
    const { ctx } = app();
    const visitId = visit(5);
    ctx.withWriteTransaction((tx) => {
      insertCall(tx, { callId: 'c1', tableId: 5, visitId, type: 'waiter', at: AT });
      insertCall(tx, { callId: 'c2', tableId: 5, visitId, type: 'bill', at: AT });
    });
    expect(ctx.withReadTransaction((tx) => listOpenCalls(tx, visitId)).map((row) => row.type).sort()).toEqual(['bill', 'waiter']);
    ctx.withWriteTransaction((tx) => markDone(tx, 'c1', 'staff', AT));
    ctx.withWriteTransaction((tx) => insertCall(tx, { callId: 'c3', tableId: 5, visitId, type: 'waiter', at: AT }));
    expect(ctx.withReadTransaction((tx) => listOpenCalls(tx, visitId)).map((row) => row.call_id).sort()).toEqual(['c2', 'c3']);
  });

  it('marks a call done once, keeping the first reason', () => {
    const { ctx } = app();
    const visitId = visit(2);
    ctx.withWriteTransaction((tx) => insertCall(tx, { callId: 'c1', tableId: 2, visitId, type: 'bill', at: AT }));
    expect(ctx.withWriteTransaction((tx) => markDone(tx, 'c1', 'closed', AT))).toBe(true);
    expect(ctx.withWriteTransaction((tx) => markDone(tx, 'c1', 'staff', AT))).toBe(false);
    expect(ctx.withReadTransaction((tx) => getCall(tx, 'c1'))).toMatchObject({ done_at: AT, done_reason: 'closed' });
    expect(ctx.withWriteTransaction((tx) => markDone(tx, 'nope', 'staff', AT))).toBe(false);
  });

  it('lists every open call, or one visit\'s, and refuses an unknown type', () => {
    const { ctx } = app();
    const two = visit(2);
    const seven = visit(7);
    ctx.withWriteTransaction((tx) => {
      insertCall(tx, { callId: 'c1', tableId: 2, visitId: two, type: 'waiter', at: AT });
      insertCall(tx, { callId: 'c2', tableId: 7, visitId: seven, type: 'bill', at: AT });
    });
    expect(ctx.withReadTransaction((tx) => listOpenCalls(tx)).map((row) => row.call_id)).toEqual(['c1', 'c2']);
    expect(ctx.withReadTransaction((tx) => listOpenCalls(tx, seven)).map((row) => row.call_id)).toEqual(['c2']);
    expect(() =>
      ctx.withWriteTransaction((tx) => insertCall(tx, { callId: 'c3', tableId: 2, visitId: two, type: 'chef' as 'bill', at: AT })),
    ).toThrow(/CHECK constraint failed/);
  });
});
