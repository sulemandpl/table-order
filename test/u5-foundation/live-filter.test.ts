// LiveUpdates filter (U5): who gets which event, live and on catch-up (C13; BR9.1).
import { describe, expect, it } from 'vitest';
import { eventsAfter } from '../../server/components/live-updates/events.ts';
import { hubFor } from '../../server/components/live-updates/index.ts';
import { matches } from '../../server/components/live-updates/hub.ts';
import type { ServerContext } from '../../server/context.ts';
import { fakeSink, storedEvents, useFreshApp } from './fixtures.ts';

function publish(ctx: ServerContext, type: string, tableId: number | null, staffOnly = false): void {
  ctx.withWriteTransaction((tx) => ctx.services.liveUpdates.publish(tx, { type, tableId, data: { type }, staffOnly }));
}

function lastSequence(ctx: ServerContext): number {
  return ctx.withReadTransaction((tx) => tx.get<{ seq: number }>("SELECT seq FROM sqlite_sequence WHERE name = 'events'")?.seq ?? 0);
}

describe('Live event filter (U5)', () => {
  const app = useFreshApp('u5-live-filter');

  it('decides by stream: staff gets everything, a diner its table and no-table events, never staff-only', () => {
    expect(matches({ scope: 'staff' }, { tableId: 3 }, true)).toBe(true);
    expect(matches({ tableId: 3 }, { tableId: null })).toBe(true);
    expect(matches({ tableId: 3 }, { tableId: 3 })).toBe(true);
    expect(matches({ tableId: 3 }, { tableId: 4 })).toBe(false);
    expect(matches({ tableId: 3 }, { tableId: null }, true)).toBe(false);
  });

  it('stores the staff-only flag with the event, off by default', () => {
    const { ctx } = app();
    publish(ctx, 'special.launched', null);
    publish(ctx, 'ratings.saved', null, true);
    expect(storedEvents(ctx).map((event) => [event.type, event.staffOnly])).toEqual([
      ['special.launched', false],
      ['ratings.saved', true],
    ]);
  });

  it('sends a diner stream item.availability_changed and every special.* live, but not ratings.saved', () => {
    const { ctx } = app();
    const diner = fakeSink();
    const close = hubFor(ctx).open({ filter: { tableId: 5 }, after: null, streamId: null }, diner.sink);
    publish(ctx, 'item.availability_changed', null);
    publish(ctx, 'special.launched', null);
    publish(ctx, 'special.portions_changed', null);
    publish(ctx, 'special.ended', null);
    publish(ctx, 'ratings.saved', null, true);
    publish(ctx, 'call.opened', 6);
    close();
    expect(diner.events).toEqual(['stream.hello', 'item.availability_changed', 'special.launched', 'special.portions_changed', 'special.ended']);
  });

  it('leaves staff-only events out of a diner catch-up, live or replayed', () => {
    const { ctx } = app();
    const after = lastSequence(ctx);
    publish(ctx, 'special.launched', null);
    publish(ctx, 'ratings.saved', null, true);
    publish(ctx, 'call.opened', 5);
    const replay = ctx.withReadTransaction((tx) => eventsAfter(tx, after, 5)).map((event) => event.type);
    expect(replay).toEqual(['special.launched', 'call.opened']);
    const diner = fakeSink();
    const streamId = ctx.db.getMeta('streamId');
    const close = hubFor(ctx).open({ filter: { tableId: 5 }, after, streamId }, diner.sink);
    close();
    expect(diner.events).toEqual(['stream.hello', 'special.launched', 'call.opened']);
  });

  it('sends a staff stream every event, staff-only ones included, live and on catch-up', () => {
    const { ctx } = app();
    const after = lastSequence(ctx);
    publish(ctx, 'ratings.saved', null, true);
    const staff = fakeSink();
    const close = hubFor(ctx).open({ filter: { scope: 'staff' }, after, streamId: ctx.db.getMeta('streamId') }, staff.sink);
    publish(ctx, 'call.opened', 4);
    publish(ctx, 'ratings.saved', null, true);
    close();
    expect(staff.events).toEqual(['stream.hello', 'ratings.saved', 'call.opened', 'ratings.saved']);
    expect(ctx.withReadTransaction((tx) => eventsAfter(tx, after, null)).map((event) => event.type)).toEqual([
      'ratings.saved',
      'call.opened',
      'ratings.saved',
    ]);
  });
});
