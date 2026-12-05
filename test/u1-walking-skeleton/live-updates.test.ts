// LiveUpdates: events in the transaction, filtering, catch-up, reload, pruning, hand-over, keep-alive
// (BR4.1 to BR4.6).
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { LiveEvent } from '../../server/context.ts';
import { StreamHub, matches, type StreamParams } from '../../server/components/live-updates/hub.ts';
import { pruneEvents } from '../../server/components/live-updates/events.ts';
import { hubFor, parseStreamParams } from '../../server/components/live-updates/index.ts';
import { appErrorOf, parseSse, useFreshApp } from './fixtures.ts';

const app = useFreshApp('u1-live');

function sink() {
  const chunks: string[] = [];
  return {
    chunks,
    ended: false,
    write(chunk: string) {
      chunks.push(chunk);
    },
    end() {
      this.ended = true;
    },
    messages() {
      return parseSse(chunks.join(''));
    },
    events() {
      return this.messages().filter((m) => m.id !== undefined).map((m) => m.data as LiveEvent);
    },
  };
}

function hub() {
  const { ctx } = app();
  return new StreamHub(ctx.db, () => ctx.db.getMeta('streamId')!);
}

function publish(tableId: number | null, type = 'order.placed') {
  const { ctx } = app();
  ctx.withWriteTransaction((tx) => ctx.services.liveUpdates.publish(tx, { type, tableId, data: { n: tableId } }));
}

const staff = (after: number | null = null, streamId: string | null = null): StreamParams => ({ filter: { scope: 'staff' }, after, streamId });

afterEach(() => {
  vi.useRealTimers();
});

describe('LiveUpdates', () => {
  it('streams an event only after its transaction commits, and never after a rollback', () => {
    const { ctx } = app();
    // the app's own hub, which publish() hands committed events to
    const s = sink();
    hubFor(ctx).open(staff(), s);
    ctx.withWriteTransaction((tx) => {
      ctx.services.liveUpdates.publish(tx, { type: 'order.placed', tableId: 1, data: { n: 1 } });
      expect(s.events()).toHaveLength(0); // inside the transaction nothing has gone out yet
    });
    expect(s.events().map((e) => [e.sequence, e.type, e.data])).toEqual([[1, 'order.placed', { n: 1 }]]);
    expect(() =>
      ctx.withWriteTransaction((tx) => {
        ctx.services.liveUpdates.publish(tx, { type: 'order.placed', tableId: 1, data: {} });
        throw new Error('rolled back');
      }),
    ).toThrow('rolled back');
    expect(s.events()).toHaveLength(1);
    expect(ctx.withReadTransaction((tx) => tx.all('SELECT sequence FROM events'))).toEqual([{ sequence: 1 }]);
    const live = ctx.services.liveUpdates as unknown as { endAllStreams(): number };
    expect(live.endAllStreams()).toBe(1);
    expect(s.ended).toBe(true);
  });

  it('sends a diner only its table and menu events; staff get every event', () => {
    const h = hub();
    const diner = sink();
    const all = sink();
    h.open({ filter: { tableId: 5 }, after: null, streamId: null }, diner);
    h.open(staff(), all);
    const event = (sequence: number, tableId: number | null): LiveEvent => ({ sequence, streamId: 's', type: 't', tableId, at: '', data: {} });
    [event(1, 5), event(2, 6), event(3, null)].forEach((e) => h.broadcast(e));
    expect(diner.events().map((e) => e.sequence)).toEqual([1, 3]);
    expect(all.events().map((e) => e.sequence)).toEqual([1, 2, 3]);
    expect(matches({ tableId: 2 }, { tableId: 3 })).toBe(false);
  });

  it('sends stream.hello first, then replays every later event the screen may see', () => {
    publish(1);
    publish(2);
    publish(1);
    const streamId = app().ctx.db.getMeta('streamId');
    const s = sink();
    hub().open({ filter: { tableId: 1 }, after: 1, streamId }, s);
    const messages = s.messages();
    expect(messages[0]).toEqual({ event: 'stream.hello', data: { streamId, lastSequence: 3 } });
    expect(s.events().map((e) => e.sequence)).toEqual([3]);
    expect(messages[1]).toMatchObject({ id: '3', event: 'order.placed' });
  });

  it('tells the screen to reload when its stream id differs or its gap is older than the events kept', () => {
    publish(1);
    const other = sink();
    hub().open(staff(0, 'another-database'), other);
    expect(other.messages()[1]).toEqual({ event: 'stream.reload', data: { reason: 'stream-changed' } });

    const { ctx } = app();
    const streamId = ctx.db.getMeta('streamId');
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    ctx.withWriteTransaction((tx) => tx.run('UPDATE events SET created_at = ?', old));
    publish(1);
    publish(1);
    ctx.withWriteTransaction((tx) => pruneEvents(tx, Date.now()));
    const stale = sink();
    hub().open(staff(0, streamId), stale);
    expect(stale.messages()[1]).toEqual({ event: 'stream.reload', data: { reason: 'too-old' } });
    const ahead = sink();
    hub().open(staff(99, streamId), ahead);
    expect(ahead.messages()[1]).toEqual({ event: 'stream.reload', data: { reason: 'stream-changed' } });
  });

  it('prunes events older than one hour but always keeps the newest', () => {
    publish(1);
    publish(2);
    const { ctx } = app();
    const old = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
    ctx.withWriteTransaction((tx) => tx.run('UPDATE events SET created_at = ?', old));
    expect(ctx.withWriteTransaction((tx) => pruneEvents(tx, Date.now()))).toBe(1);
    expect(ctx.withReadTransaction((tx) => tx.all<{ sequence: number }>('SELECT sequence FROM events'))).toEqual([{ sequence: 2 }]);
    publish(3);
    expect(ctx.withReadTransaction((tx) => tx.all<{ sequence: number }>('SELECT sequence FROM events ORDER BY sequence')).map((r) => r.sequence)).toEqual([2, 3]);
  });

  it('hands over from the replay to live events without a duplicate or a gap', () => {
    publish(1);
    publish(1);
    const h = hub();
    const streamId = app().ctx.db.getMeta('streamId')!;
    const replayed: LiveEvent = { sequence: 2, streamId, type: 'order.placed', tableId: 1, at: '', data: { n: 1 } };
    const fresh: LiveEvent = { sequence: 3, streamId, type: 'order.placed', tableId: 1, at: '', data: { n: 1 } };
    const s = sink();
    const write = s.write.bind(s);
    let first = true;
    s.write = (chunk: string) => {
      write(chunk);
      if (first) {
        first = false;
        // events that arrive while the replay is read are held
        h.broadcast(replayed);
        h.broadcast(fresh);
      }
    };
    h.open(staff(1, streamId), s);
    expect(s.events().map((e) => e.sequence)).toEqual([2, 3]);
  });

  it('sends a keep-alive every 15 seconds and ends every stream on close', () => {
    vi.useFakeTimers();
    const h = hub();
    const s = sink();
    const close = h.open(staff(), s);
    vi.advanceTimersByTime(14_999);
    expect(s.chunks.join('')).not.toContain(': ping');
    vi.advanceTimersByTime(1);
    expect(s.chunks.join('')).toContain(': ping\n\n');
    close();
    expect(h.size).toBe(0);
    h.open(staff(), s);
    expect(h.endAll()).toBe(1);
    expect(s.ended).toBe(true);
  });

  it('regression: a stream whose hello cannot be written is not left subscribed', () => {
    const h = hub();
    const broken = {
      write() {
        throw new Error('socket closed');
      },
      end() {},
    };
    expect(() => h.open(staff(), broken)).toThrow('socket closed');
    expect(h.size).toBe(0);
    // a later publish reaches the healthy streams only
    const s = sink();
    h.open(staff(), s);
    expect(h.size).toBe(1);
  });

  it('validates the stream parameters', () => {
    expect(parseStreamParams({ scope: 'staff' }, undefined)).toEqual({ filter: { scope: 'staff' }, after: null, streamId: null });
    expect(parseStreamParams({ tableId: '4', streamId: 'x' }, '12')).toEqual({ filter: { tableId: 4 }, after: 12, streamId: 'x' });
    expect(parseStreamParams({ tableId: ['4', '5'], after: '3' }, undefined).after).toBe(3);
    expect(appErrorOf(() => parseStreamParams({}, undefined)).code).toBe('VALIDATION_FAILED');
    expect(appErrorOf(() => parseStreamParams({ scope: 'kitchen' }, undefined)).code).toBe('VALIDATION_FAILED');
    expect(appErrorOf(() => parseStreamParams({ tableId: '11' }, undefined)).code).toBe('TABLE_NOT_FOUND');
    expect(appErrorOf(() => parseStreamParams({ tableId: '1', after: '-1' }, undefined)).code).toBe('VALIDATION_FAILED');
  });
});
