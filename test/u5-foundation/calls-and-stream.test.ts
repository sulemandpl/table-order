// U5 diner calls (US8.1; BR7.1 to BR7.4) and the live client's v2 additions (C13; BR1.8): the 🛎 sheet's calls
// kept in step from GET /calls and the call events, every v2 event name heard, staff.signed_out passed on, and a
// failed stream told to the staff shell before the retry.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CALL_TEXT, ON_THE_WAY, WAITING, applyCallEvent, calledText, isWaiting, readCalls, withCall, type TableCall } from '../../client/src/calls/callsState.ts';
import { LIVE_EVENT_TYPES, LiveClient, SIGNED_OUT_EVENT, type EventSourceLike, type LiveMessage } from '../../client/src/live/liveClient.ts';

class FakeEventSource implements EventSourceLike {
  static all: FakeEventSource[] = [];
  listeners = new Map<string, Array<(event: { data: string }) => void>>();
  onerror: ((event: unknown) => void) | null = null;
  constructor(readonly url: string) {
    FakeEventSource.all.push(this);
  }
  addEventListener(type: string, listener: (event: { data: string }) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  close() {}
  emit(type: string, data: unknown) {
    this.listeners.get(type)?.forEach((listener) => listener({ data: JSON.stringify(data) }));
  }
  static get last() {
    return FakeEventSource.all[FakeEventSource.all.length - 1];
  }
}

const call = (type: 'waiter' | 'bill', callId = `c-${type}`): TableCall => ({ callId, tableId: 5, visitId: 'v', type, openedAt: '2026-12-09T12:00:00.000Z', doneAt: null });
const envelope = (type: string, tableId: number | null, data: Record<string, unknown>, sequence = 1) => ({ sequence, streamId: 's', type, tableId, at: '', data });

describe('Diner calls', () => {
  it('reads the open calls of GET /api/tables/{id}/calls, dropping anything unreadable or done', () => {
    expect(readCalls({ calls: [call('waiter'), { callId: 1 }, { ...call('bill'), doneAt: 'x' }, null] })).toEqual([call('waiter')]);
    expect(readCalls(null)).toEqual([]);
    expect(readCalls({ calls: 'no' })).toEqual([]);
  });

  it('BR7.2 to BR7.4: call.opened adds (one per type), call.done and table.closed take away; other tables are ignored', () => {
    let calls: TableCall[] = [];
    calls = applyCallEvent(calls, envelope('call.opened', 5, { call: call('waiter') }), 5);
    calls = applyCallEvent(calls, envelope('call.opened', 5, { call: call('waiter', 'c-again') }), 5);
    expect(calls.map((c) => c.callId)).toEqual(['c-again']);
    calls = applyCallEvent(calls, envelope('call.opened', 5, { call: call('bill') }), 5);
    expect(isWaiting(calls, 'waiter') && isWaiting(calls, 'bill')).toBe(true);
    expect(applyCallEvent(calls, envelope('call.opened', 6, { call: call('waiter', 'x') }), 5)).toBe(calls);
    expect(applyCallEvent(calls, envelope('call.opened', 5, { call: 'bad' }), 5)).toBe(calls);
    expect(applyCallEvent(calls, { type: 'stream.reload', reason: 'r' } as LiveMessage, 5)).toBe(calls);
    calls = applyCallEvent(calls, envelope('call.done', 5, { callId: 'c-again' }), 5);
    expect(isWaiting(calls, 'waiter')).toBe(false);
    expect(applyCallEvent(calls, envelope('call.done', 5, {}), 5)).toBe(calls);
    expect(applyCallEvent(calls, envelope('order.placed', 5, {}), 5)).toBe(calls);
    expect(applyCallEvent(calls, envelope('table.closed', 5, {}), 5)).toEqual([]);
    expect(withCall([call('bill')], call('waiter')).map((c) => c.type)).toEqual(['bill', 'waiter']);
  });

  it('the sheet words: "Staff are on the way", "✓ Waiting", "Called just now"', () => {
    expect(ON_THE_WAY).toBe('Staff are on the way');
    expect(WAITING).toBe('✓ Waiting');
    expect(CALL_TEXT.waiter).toMatchObject({ title: 'Call the waiter', sub: 'Someone comes to your table' });
    expect(CALL_TEXT.bill).toMatchObject({ title: 'Ask for the bill', sub: "Staff bring your table's bill" });
    const opened = Date.parse('2026-12-09T12:00:00.000Z');
    expect(calledText('2026-12-09T12:00:00.000Z', opened + 30_000)).toBe('Called just now');
    expect(calledText('2026-12-09T12:00:00.000Z', opened + 3 * 60_000 + 5_000)).toBe('Called 3 min ago');
    expect(calledText('not a date', opened)).toBe('Called');
  });
});

describe('Live client v2', () => {
  let client: LiveClient;
  let received: LiveMessage[];
  const failures = vi.fn();

  beforeEach(() => {
    FakeEventSource.all = [];
    received = [];
    failures.mockReset();
    vi.useFakeTimers();
    client = new LiveClient({
      target: { scope: 'staff' },
      onEvent: (m) => received.push(m),
      onStatus: () => {},
      onFailure: failures,
      createEventSource: (url) => new FakeEventSource(url),
    });
    client.start();
  });
  afterEach(() => {
    client.stop();
    vi.useRealTimers();
  });

  it('C13: hears every v2 event name; passes staff.signed_out on; tells onFailure before it retries', () => {
    expect(LIVE_EVENT_TYPES).toEqual(expect.arrayContaining(['special.launched', 'order.line_swapped', 'order.line_removed', 'call.opened', 'call.done', 'recovery.offered', 'ratings.saved']));
    const source = FakeEventSource.last;
    source.emit('stream.hello', { streamId: 's', lastSequence: 0 });
    source.emit('call.opened', envelope('call.opened', null, { call: call('waiter') }, 1));
    source.emit('order.line_removed', envelope('order.line_removed', 5, { number: 1 }, 2));
    source.emit(SIGNED_OUT_EVENT, {});
    expect(received.map((m) => m.type)).toEqual(['stream.reload', 'call.opened', 'order.line_removed', 'staff.signed_out']);
    source.onerror?.({});
    expect(failures).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10_000);
    expect(FakeEventSource.all.length).toBe(2);
  });

  it('a throwing failure listener is logged and the stream still retries', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    failures.mockImplementation(() => {
      throw new Error('boom');
    });
    FakeEventSource.last.onerror?.({});
    expect(error).toHaveBeenCalled();
    vi.advanceTimersByTime(10_000);
    expect(FakeEventSource.all.length).toBe(2);
    error.mockRestore();
  });
});
