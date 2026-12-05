// The live client with a fake EventSource (BR6.6, BR6.7; contract C6).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LiveClient, streamUrl, type EventSourceLike, type LiveMessage, type LiveStatus } from '../../client/src/live/liveClient.ts';

class FakeEventSource implements EventSourceLike {
  static all: FakeEventSource[] = [];
  listeners = new Map<string, Array<(event: { data: string }) => void>>();
  onerror: ((event: unknown) => void) | null = null;
  closed = false;
  constructor(readonly url: string) {
    FakeEventSource.all.push(this);
  }
  addEventListener(type: string, listener: (event: { data: string }) => void) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
  }
  close() {
    this.closed = true;
  }
  emit(type: string, data: unknown) {
    this.listeners.get(type)?.forEach((listener) => listener({ data: typeof data === 'string' ? data : JSON.stringify(data) }));
  }
  fail() {
    this.onerror?.({});
  }
  static get last() {
    return FakeEventSource.all[FakeEventSource.all.length - 1];
  }
}

const envelope = (sequence: number, type = 'order.placed') => ({ sequence, streamId: 's1', type, tableId: 5, at: '', data: {} });

let received: LiveMessage[];
let statuses: LiveStatus[];
let client: LiveClient;

function start(target: { tableId: number } | { scope: 'staff' } = { tableId: 5 }) {
  client = new LiveClient({
    target,
    onEvent: (m) => received.push(m),
    onStatus: (s) => statuses.push(s),
    createEventSource: (url) => new FakeEventSource(url),
  });
  client.start();
}

beforeEach(() => {
  FakeEventSource.all = [];
  received = [];
  statuses = [];
  vi.useFakeTimers();
});
afterEach(() => {
  client.stop();
  vi.useRealTimers();
});

describe('Live client', () => {
  it('passes a first-connect reload after stream.hello, then each event once, skipping duplicates', () => {
    start();
    expect(FakeEventSource.last.url).toBe('/api/events?tableId=5');
    FakeEventSource.last.emit('stream.hello', { streamId: 's1', lastSequence: 10 });
    expect(received).toEqual([{ type: 'stream.reload', reason: 'first-connect' }]);
    FakeEventSource.last.emit('order.placed', envelope(9)); // committed before the screen loaded: skipped
    FakeEventSource.last.emit('order.placed', envelope(11));
    FakeEventSource.last.emit('order.status_changed', envelope(11, 'order.status_changed')); // duplicate sequence
    FakeEventSource.last.emit('table.closed', envelope(12, 'table.closed'));
    FakeEventSource.last.emit('order.placed', 'not json');
    expect(received.slice(1).map((m) => ('sequence' in m ? m.sequence : m.type))).toEqual([11, 12]);
  });

  it('passes stream.reload to the screen and continues from the new stream', () => {
    start({ scope: 'staff' });
    FakeEventSource.last.emit('stream.hello', { streamId: 's1', lastSequence: 3 });
    FakeEventSource.last.fail();
    vi.advanceTimersByTime(1000);
    const second = FakeEventSource.last;
    expect(second.url).toBe('/api/events?scope=staff&after=3&streamId=s1');
    second.emit('stream.hello', { streamId: 's2', lastSequence: 40 });
    second.emit('stream.reload', { reason: 'stream-changed' });
    expect(received[received.length - 1]).toEqual({ type: 'stream.reload', reason: 'stream-changed' });
    second.emit('order.placed', envelope(40));
    second.emit('order.placed', envelope(41));
    expect(received.filter((m) => 'sequence' in m).map((m) => (m as { sequence: number }).sequence)).toEqual([41]);
    second.fail();
    vi.advanceTimersByTime(1000);
    expect(FakeEventSource.last.url).toContain('after=41&streamId=s2');
  });

  it('sends nothing as a first-connect reload on a reconnect, and counts the reconnects', () => {
    start();
    FakeEventSource.last.emit('stream.hello', { streamId: 's1', lastSequence: 0 });
    FakeEventSource.last.fail();
    vi.advanceTimersByTime(1000);
    FakeEventSource.last.emit('stream.hello', { streamId: 's1', lastSequence: 2 });
    expect(received.filter((m) => m.type === 'stream.reload')).toHaveLength(1);
    expect(client.current).toEqual({ connected: true, ready: true, reconnecting: false, reconnects: 1 });
  });

  it('retries 1 second after a drop, then every second, and stops retrying when stopped', () => {
    start();
    FakeEventSource.last.emit('stream.hello', { streamId: 's1', lastSequence: 0 });
    FakeEventSource.last.fail();
    expect(FakeEventSource.all).toHaveLength(1);
    expect(FakeEventSource.all[0].closed).toBe(true);
    vi.advanceTimersByTime(999);
    expect(FakeEventSource.all).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(FakeEventSource.all).toHaveLength(2);
    FakeEventSource.last.fail();
    vi.advanceTimersByTime(1000);
    expect(FakeEventSource.all).toHaveLength(3);
    client.stop();
    FakeEventSource.last.fail();
    vi.advanceTimersByTime(5000);
    expect(FakeEventSource.all).toHaveLength(3);
  });

  it('reports connected only while the stream is open', () => {
    start();
    expect(client.current.connected).toBe(false);
    FakeEventSource.last.emit('stream.hello', { streamId: 's1', lastSequence: 0 });
    expect(client.current).toMatchObject({ connected: true, ready: true, reconnecting: false });
    FakeEventSource.last.fail();
    expect(client.current).toMatchObject({ connected: false, ready: true, reconnecting: true });
    expect(statuses.map((s) => s.connected)).toEqual([true, false]);
  });

  it('builds the stream URL and retries when the EventSource cannot be created', () => {
    expect(streamUrl({ tableId: 2 }, 7, 'abc', 'http://h')).toBe('http://h/api/events?tableId=2&after=7&streamId=abc');
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    let attempts = 0;
    client = new LiveClient({
      target: { tableId: 1 },
      onEvent: () => {},
      createEventSource: (url) => {
        attempts += 1;
        if (attempts === 1) throw new Error('no EventSource');
        return new FakeEventSource(url);
      },
    });
    client.start();
    client.start(); // already started: no second stream
    vi.advanceTimersByTime(1000);
    expect(attempts).toBe(2);
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });
});
