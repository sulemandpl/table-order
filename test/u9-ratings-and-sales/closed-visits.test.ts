// U9's Tables read answers (C14 listClosedVisits, isLatestVisit; BR27.1, BR29.1), through Tables' service list.
import { describe, expect, it } from 'vitest';
import { BURGER, closeVisitAt, placeOn, tablesReads, useFreshApp } from './fixtures.ts';

const iso = (text: string) => new Date(text).toISOString();

describe('Closed visits (U9, Tables C14)', () => {
  const app = useFreshApp('u9-closed-visits');

  function closedVisit(tableId: number, openedAt: string, closedAt: string): string {
    const { ctx } = app();
    const { visitId } = placeOn(ctx, tableId, [BURGER]);
    closeVisitAt(ctx, visitId, iso(openedAt), iso(closedAt));
    return visitId;
  }

  it('lists the visits closed in [from, to): one closed exactly at "to" is left out, one at "from" is in (BR29.1)', () => {
    const { ctx } = app();
    const atFrom = closedVisit(1, '2026-12-08T09:00:00Z', '2026-12-08T10:00:00Z');
    const inside = closedVisit(2, '2026-12-08T12:00:00Z', '2026-12-08T13:00:00Z');
    closedVisit(3, '2026-12-08T22:00:00Z', '2026-12-09T10:00:00Z');
    closedVisit(4, '2026-12-07T22:00:00Z', '2026-12-08T09:59:59.999Z');
    const listed = ctx.withReadTransaction((tx) => tablesReads(ctx).listClosedVisits(tx, iso('2026-12-08T10:00:00Z'), iso('2026-12-09T10:00:00Z')));
    expect(listed.map((visit) => visit.visitId)).toEqual([atFrom, inside]);
    expect(listed[1]).toEqual({ visitId: inside, tableId: 2, openedAt: iso('2026-12-08T12:00:00Z'), closedAt: iso('2026-12-08T13:00:00Z') });
  });

  it('never lists an open visit (BR29.1)', () => {
    const { ctx } = app();
    placeOn(ctx, 5, [BURGER]);
    const listed = ctx.withReadTransaction((tx) => tablesReads(ctx).listClosedVisits(tx, '2000-01-01T00:00:00.000Z', '2100-01-01T00:00:00.000Z'));
    expect(listed).toEqual([]);
  });

  it('orders them by closedAt, whatever order they opened in', () => {
    const { ctx } = app();
    const late = closedVisit(1, '2026-12-08T08:00:00Z', '2026-12-08T20:00:00Z');
    const early = closedVisit(2, '2026-12-08T11:00:00Z', '2026-12-08T12:00:00Z');
    const middle = closedVisit(3, '2026-12-08T09:00:00Z', '2026-12-08T15:00:00Z');
    const listed = ctx.withReadTransaction((tx) => tablesReads(ctx).listClosedVisits(tx, iso('2026-12-08T00:00:00Z'), iso('2026-12-09T00:00:00Z')));
    expect(listed.map((visit) => visit.visitId)).toEqual([early, middle, late]);
  });

  it("is the latest visit while no newer visit has opened at the table (BR27.1)", () => {
    const { ctx } = app();
    const visitId = closedVisit(4, '2026-12-08T09:00:00Z', '2026-12-08T10:00:00Z');
    expect(ctx.withReadTransaction((tx) => tablesReads(ctx).isLatestVisit(tx, 4, visitId))).toBe(true);
  });

  it('an older visit is not the latest once the next one opens (BR27.1)', () => {
    const { ctx } = app();
    const older = closedVisit(4, '2026-12-08T09:00:00Z', '2026-12-08T10:00:00Z');
    const newer = placeOn(ctx, 4, [BURGER]).visitId;
    expect(ctx.withReadTransaction((tx) => tablesReads(ctx).isLatestVisit(tx, 4, older))).toBe(false);
    expect(ctx.withReadTransaction((tx) => tablesReads(ctx).isLatestVisit(tx, 4, newer))).toBe(true);
  });

  it("another table's visit, or an unknown visit, is never this table's latest", () => {
    const { ctx } = app();
    const visitId = closedVisit(6, '2026-12-08T09:00:00Z', '2026-12-08T10:00:00Z');
    expect(ctx.withReadTransaction((tx) => tablesReads(ctx).isLatestVisit(tx, 4, visitId))).toBe(false);
    expect(ctx.withReadTransaction((tx) => tablesReads(ctx).isLatestVisit(tx, 6, 'no-such-visit'))).toBe(false);
  });
});
