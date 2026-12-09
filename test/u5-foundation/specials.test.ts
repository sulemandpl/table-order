// Specials rules (U5, server part): launch, portions taken with the order, sold out, time up, portions back
// (C11, C13 special.*, C14 takePortions; BR6.1 to BR6.5).
import { describe, expect, it } from 'vitest';
import type { ServerContext } from '../../server/context.ts';
import type { SpecialsService } from '../../server/components/specials/service.ts';
import { cancelOrder, swapLine } from '../../server/components/ordering/service.ts';
import { appErrorOf, eventTypes, placeV2, storedEvents, useFreshApp } from './fixtures.ts';

const specialsOf = (ctx: ServerContext) => ctx.services.specials as unknown as SpecialsService;
const launch = (ctx: ServerContext, body: Record<string, unknown>, nowMs?: number) =>
  ctx.withWriteTransaction((tx) => specialsOf(ctx).launch(tx, body, nowMs));

describe('Specials (U5)', () => {
  const app = useFreshApp('u5-specials');

  it('launches a special dish with its time and portions, and publishes special.launched with the Menu item (BR6.1)', () => {
    const { ctx } = app();
    const now = Date.now();
    const run = launch(ctx, { itemId: 'truffle-tagliatelle', minutes: 30, portions: 6 }, now);
    expect(run).toMatchObject({ itemId: 'truffle-tagliatelle', name: 'Truffle Tagliatelle', portions: 6, left: 6 });
    expect(Date.parse(run.endsAt) - Date.parse(run.startedAt)).toBe(30 * 60_000);
    const event = storedEvents(ctx).find((stored) => stored.type === 'special.launched')!;
    expect(event.tableId).toBeNull();
    expect(event.data).toMatchObject({ run: { runId: run.runId }, item: { id: 'truffle-tagliatelle', special: { runId: run.runId, left: 6 } } });
    const menu = ctx.withReadTransaction((tx) => ctx.services.menu.getMenuItem(tx, 'truffle-tagliatelle'));
    expect(menu?.special?.runId).toBe(run.runId);
  });

  it('checks the launch: 5 to 120 minutes, 1 to 99 portions, a special dish, one at a time (BR6.1)', () => {
    const { ctx } = app();
    const minutes = appErrorOf(() => launch(ctx, { itemId: 'truffle-tagliatelle', minutes: 4, portions: 5 }));
    expect(minutes).toMatchObject({ code: 'VALIDATION_FAILED', message: 'The time must be 5 to 120 minutes.' });
    expect(appErrorOf(() => launch(ctx, { itemId: 'truffle-tagliatelle', minutes: 121, portions: 5 })).code).toBe('VALIDATION_FAILED');
    expect(appErrorOf(() => launch(ctx, { itemId: 'truffle-tagliatelle', minutes: 10, portions: 100 })).details).toMatchObject({ field: 'portions' });
    expect(appErrorOf(() => launch(ctx, { itemId: 'garden-soup', minutes: 10, portions: 5 })).code).toBe('ITEM_NOT_FOUND');
    launch(ctx, { itemId: 'truffle-tagliatelle', minutes: 10, portions: 5 });
    const second = appErrorOf(() => launch(ctx, { itemId: 'mango-passion-pavlova', minutes: 10, portions: 5 }));
    expect(second).toMatchObject({ code: 'SPECIAL_ALREADY_RUNNING', httpStatus: 409, message: 'Truffle Tagliatelle is already running.' });
  });

  it('takes the portions in the order\'s transaction and refuses more than are left (BR6.3)', () => {
    const { ctx } = app();
    launch(ctx, { itemId: 'mango-passion-pavlova', minutes: 30, portions: 4 });
    const order = placeV2(ctx, 2, [
      { itemId: 'mango-passion-pavlova', quantity: 1 },
      { itemId: 'mango-passion-pavlova', quantity: 2 },
    ]);
    expect(order.lines.map((line) => line.unitPriceCents)).toEqual([850, 850]);
    expect(ctx.withReadTransaction((tx) => specialsOf(ctx).runningFor(tx, 'mango-passion-pavlova'))!.left).toBe(1);
    const tooMany = appErrorOf(() => placeV2(ctx, 3, [{ itemId: 'mango-passion-pavlova', quantity: 2 }]));
    expect(tooMany).toMatchObject({ code: 'NOT_ENOUGH_PORTIONS', message: 'Only 1 Mango Passion Pavlova are left.', details: { left: 1 } });
    // The refused order placed nothing and opened no visit.
    expect(ctx.withReadTransaction((tx) => ctx.services.tables.getCurrentVisitId(tx, 3))).toBeNull();
  });

  it('ends the special as sold out when the last portion goes, and refuses it after (BR6.3)', () => {
    const { ctx } = app();
    launch(ctx, { itemId: 'spiced-lamb-flatbread', minutes: 30, portions: 2 });
    placeV2(ctx, 4, [{ itemId: 'spiced-lamb-flatbread', quantity: 2 }]);
    expect(eventTypes(ctx).slice(-3)).toEqual(['special.portions_changed', 'special.ended', 'order.placed']);
    expect(storedEvents(ctx).find((event) => event.type === 'special.ended')!.data).toMatchObject({ reason: 'sold-out' });
    expect(appErrorOf(() => placeV2(ctx, 4, [{ itemId: 'spiced-lamb-flatbread', quantity: 1 }])).code).toBe('SPECIAL_NOT_RUNNING');
    expect(appErrorOf(() => placeV2(ctx, 4, [{ itemId: 'truffle-tagliatelle', quantity: 1 }])).details).toEqual({ itemId: 'truffle-tagliatelle' });
  });

  it('ends the special when its time is up, within the 1-second check (BR6.4)', () => {
    const { ctx } = app();
    const start = Date.now();
    launch(ctx, { itemId: 'truffle-tagliatelle', minutes: 5, portions: 5 }, start);
    expect(specialsOf(ctx).endIfTimeUp(start + 5 * 60_000 - 1)).toBe(false);
    expect(specialsOf(ctx).endIfTimeUp(start + 5 * 60_000)).toBe(true);
    expect(specialsOf(ctx).endIfTimeUp(start + 5 * 60_000 + 1000)).toBe(false);
    expect(storedEvents(ctx).filter((event) => event.type === 'special.ended').map((event) => event.data.reason)).toEqual(['time-up']);
    expect(ctx.withReadTransaction((tx) => specialsOf(ctx).list(tx).running)).toBeNull();
  });

  it('gives the portions back when an order is cancelled, never above the portions launched (BR6.5)', () => {
    const { ctx } = app();
    launch(ctx, { itemId: 'truffle-tagliatelle', minutes: 30, portions: 3 });
    const order = placeV2(ctx, 6, [{ itemId: 'truffle-tagliatelle', quantity: 2 }]);
    ctx.withWriteTransaction((tx) => cancelOrder(ctx, tx, 6, String(order.number)));
    expect(ctx.withReadTransaction((tx) => specialsOf(ctx).runningFor(tx, 'truffle-tagliatelle'))!.left).toBe(3);
    const runId = ctx.withReadTransaction((tx) => specialsOf(ctx).runningFor(tx, 'truffle-tagliatelle'))!.runId;
    ctx.withWriteTransaction((tx) => specialsOf(ctx).returnPortions(tx, runId, 5));
    expect(ctx.withReadTransaction((tx) => specialsOf(ctx).runningFor(tx, 'truffle-tagliatelle'))!.left).toBe(3);
    // A swap onto the special takes its portions; a swap away from it gives them back (BR8.2, BR6.5).
    const burger = placeV2(ctx, 7, [{ itemId: 'chicken-burger', quantity: 1, choiceIds: ['spice:mild', 'extras:extra-cheese', 'extras:add-bacon'] }]);
    const onto = ctx.withWriteTransaction((tx) => swapLine(ctx, tx, burger.number, burger.lines[0].lineId, { itemId: 'truffle-tagliatelle' }));
    expect(ctx.withReadTransaction((tx) => specialsOf(ctx).runningFor(tx, 'truffle-tagliatelle'))!.left).toBe(2);
    ctx.withWriteTransaction((tx) => swapLine(ctx, tx, burger.number, onto.lines[1].lineId, { itemId: 'garden-soup' }));
    expect(ctx.withReadTransaction((tx) => specialsOf(ctx).runningFor(tx, 'truffle-tagliatelle'))!.left).toBe(3);
  });

  it('lets staff end the special now, and gives nothing back to an ended run (BR6.5)', () => {
    const { ctx } = app();
    launch(ctx, { itemId: 'truffle-tagliatelle', minutes: 30, portions: 3 });
    const order = placeV2(ctx, 6, [{ itemId: 'truffle-tagliatelle', quantity: 1 }]);
    const ended = ctx.withWriteTransaction((tx) => specialsOf(ctx).endByStaff(tx));
    expect(ended.left).toBe(2);
    ctx.withWriteTransaction((tx) => cancelOrder(ctx, tx, 6, String(order.number)));
    const left = ctx.withReadTransaction((tx) => tx.get<{ left: number }>('SELECT portions_left AS left FROM special_runs')!.left);
    expect(left).toBe(2);
    expect(appErrorOf(() => ctx.withWriteTransaction((tx) => specialsOf(ctx).endByStaff(tx))).code).toBe('SPECIAL_NOT_RUNNING');
  });
});
