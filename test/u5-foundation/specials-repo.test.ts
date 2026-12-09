// Specials repository (U5): runs of a special dish, at most one running (C11; BR6.1, BR6.4).
import { describe, expect, it } from 'vitest';
import { endRun, getOpenRun, getRun, insertRun, isRunning, setLeft } from '../../server/components/specials/repository.ts';
import { useFreshApp } from './fixtures.ts';

const START = Date.parse('2026-12-09T12:00:00.000Z');
const run = (runId: string, itemId = 'truffle-tagliatelle', portions = 5) => ({
  runId,
  itemId,
  startedAt: new Date(START).toISOString(),
  endsAt: new Date(START + 10 * 60_000).toISOString(),
  portions,
});

describe('Specials repository (U5)', () => {
  const app = useFreshApp('u5-specials-repo');

  it('stores a run with its portions and reads it back as the open run', () => {
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => insertRun(tx, run('r1')));
    const open = ctx.withReadTransaction((tx) => getOpenRun(tx));
    expect(open).toMatchObject({ run_id: 'r1', menu_item_id: 'truffle-tagliatelle', portions_total: 5, portions_left: 5, ended_at: null });
    expect(ctx.withReadTransaction((tx) => getRun(tx, 'nope'))).toBeUndefined();
  });

  it('allows at most one run that has not ended (FR7.5)', () => {
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => insertRun(tx, run('r1')));
    expect(() => ctx.withWriteTransaction((tx) => insertRun(tx, run('r2', 'mango-passion-pavlova')))).toThrow(/UNIQUE constraint failed/);
    ctx.withWriteTransaction((tx) => endRun(tx, 'r1', 'staff', new Date(START).toISOString()));
    ctx.withWriteTransaction((tx) => insertRun(tx, run('r2', 'mango-passion-pavlova')));
    expect(ctx.withReadTransaction((tx) => getOpenRun(tx))!.run_id).toBe('r2');
  });

  it('counts a run as running only before its endsAt and while not ended', () => {
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => insertRun(tx, run('r1')));
    const row = ctx.withReadTransaction((tx) => getRun(tx, 'r1'));
    expect(isRunning(row, START + 60_000)).toBe(true);
    expect(isRunning(row, START + 10 * 60_000)).toBe(false);
    expect(isRunning(undefined, START)).toBe(false);
    ctx.withWriteTransaction((tx) => endRun(tx, 'r1', 'sold-out', new Date(START).toISOString()));
    expect(isRunning(ctx.withReadTransaction((tx) => getRun(tx, 'r1')), START + 60_000)).toBe(false);
  });

  it('ends a run once, keeping the first reason', () => {
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => insertRun(tx, run('r1')));
    expect(ctx.withWriteTransaction((tx) => endRun(tx, 'r1', 'time-up', new Date(START).toISOString()))).toBe(true);
    expect(ctx.withWriteTransaction((tx) => endRun(tx, 'r1', 'staff', new Date(START).toISOString()))).toBe(false);
    expect(ctx.withReadTransaction((tx) => getRun(tx, 'r1'))!.end_reason).toBe('time-up');
  });

  it('never lets portions left go below 0 or above the portions launched', () => {
    const { ctx } = app();
    ctx.withWriteTransaction((tx) => insertRun(tx, run('r1', 'truffle-tagliatelle', 3)));
    ctx.withWriteTransaction((tx) => setLeft(tx, 'r1', 0));
    expect(ctx.withReadTransaction((tx) => getRun(tx, 'r1'))!.portions_left).toBe(0);
    expect(() => ctx.withWriteTransaction((tx) => setLeft(tx, 'r1', 4))).toThrow(/CHECK constraint failed/);
    expect(() => ctx.withWriteTransaction((tx) => setLeft(tx, 'r1', -1))).toThrow(/CHECK constraint failed/);
  });
});
