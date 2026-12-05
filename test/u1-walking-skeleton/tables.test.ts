// Tables: ids, visits, the visit check and closing (BR2.1 to BR2.5; US4.3).
import { describe, expect, it } from 'vitest';
import { parseOrderNumber, parseTableId } from '../../server/validation.ts';
import { appErrorOf, useFreshApp } from './fixtures.ts';

const app = useFreshApp('u1-tables');

describe('Tables', () => {
  it('refuses table ids that are not whole numbers from 1 to 10', () => {
    for (const raw of ['0', '11', 'abc', '5.5', '-1', '', ' 5', '1e1', undefined, 99]) {
      expect(appErrorOf(() => parseTableId(raw))).toMatchObject({ code: 'TABLE_NOT_FOUND', httpStatus: 404 });
    }
    expect(parseTableId('1')).toBe(1);
    expect(parseTableId('10')).toBe(10);
    expect(parseTableId(5)).toBe(5);
  });

  it('refuses order numbers that are not whole numbers', () => {
    for (const raw of ['0', 'abc', '1.5', '-3', '']) {
      expect(appErrorOf(() => parseOrderNumber(raw)).code).toBe('VALIDATION_FAILED');
    }
    expect(parseOrderNumber('15')).toBe(15);
  });

  it('lists 10 free tables, and a table shows its open visit once one is opened', () => {
    const { ctx } = app();
    const tables = ctx.withReadTransaction((tx) => ctx.services.tables.listTables(tx));
    expect(tables).toHaveLength(10);
    expect(tables[4]).toEqual({ id: 5, label: 'Table 5', currentVisitId: null });
    const visitId = ctx.withWriteTransaction((tx) => ctx.services.tables.getOrOpenVisit(tx, 5));
    expect(ctx.withReadTransaction((tx) => ctx.services.tables.getTable(tx, 5))).toEqual({ id: 5, label: 'Table 5', currentVisitId: visitId });
    expect(ctx.withReadTransaction((tx) => ctx.services.tables.getTable(tx, 42))).toBeNull();
  });

  it('answers the visit check open true, then false after the close, and false for an unknown visit', () => {
    const { ctx } = app();
    const { tables } = ctx.services;
    const visitId = ctx.withWriteTransaction((tx) => tables.getOrOpenVisit(tx, 3));
    expect(ctx.withReadTransaction((tx) => tables.isVisitOpen(tx, 3, visitId))).toBe(true);
    expect(ctx.withReadTransaction((tx) => tables.isVisitOpen(tx, 4, visitId))).toBe(false);
    expect(ctx.withReadTransaction((tx) => tables.isVisitOpen(tx, 3, 'never-existed'))).toBe(false);
    ctx.withWriteTransaction((tx) => tables.closeVisit(tx, visitId));
    expect(ctx.withReadTransaction((tx) => tables.isVisitOpen(tx, 3, visitId))).toBe(false);
  });

  it('closes a visit once, then refuses with TABLE_CLOSED', () => {
    const { ctx } = app();
    const { tables } = ctx.services;
    const visitId = ctx.withWriteTransaction((tx) => tables.getOrOpenVisit(tx, 7));
    const { closedAt } = ctx.withWriteTransaction((tx) => tables.closeVisit(tx, visitId));
    expect(new Date(closedAt).toISOString()).toBe(closedAt);
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => tables.closeVisit(tx, visitId)))).toMatchObject({ code: 'TABLE_CLOSED', httpStatus: 409 });
    // the C5 listing also offers it under menu
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => ctx.services.menu.closeVisit(tx, visitId))).code).toBe('TABLE_CLOSED');
  });

  it('joins the open visit, and opens a new one after the close', () => {
    const { ctx } = app();
    const { tables } = ctx.services;
    const first = ctx.withWriteTransaction((tx) => tables.getOrOpenVisit(tx, 2));
    expect(ctx.withWriteTransaction((tx) => tables.getOrOpenVisit(tx, 2))).toBe(first);
    ctx.withWriteTransaction((tx) => tables.closeVisit(tx, first));
    expect(ctx.withReadTransaction((tx) => tables.getCurrentVisitId(tx, 2))).toBeNull();
    const second = ctx.withWriteTransaction((tx) => tables.getOrOpenVisit(tx, 2));
    expect(second).not.toBe(first);
  });
});
