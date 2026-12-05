// The stream hub: who is connected, what each may see, catch-up and hand-over (BR4.2, BR4.3, BR4.6).
import type { Database } from '../../db.ts';
import type { LiveEvent } from '../../context.ts';
import { eventsAfter, lastSequence, oldestKeptSequence } from './events.ts';

export const KEEP_ALIVE_MS = 15_000;

export type StreamFilter = { scope: 'staff' } | { tableId: number };

export interface StreamParams {
  filter: StreamFilter;
  /** The last sequence the screen applied; null on its first connection. */
  after: number | null;
  streamId: string | null;
}

export interface StreamSink {
  write(chunk: string): void;
  end(): void;
}

interface Subscriber {
  filter: StreamFilter;
  sink: StreamSink;
  holding: boolean;
  held: LiveEvent[];
  lastSent: number;
}

export function matches(filter: StreamFilter, event: Pick<LiveEvent, 'tableId'>): boolean {
  if ('scope' in filter) return true;
  return event.tableId === null || event.tableId === filter.tableId;
}

export function formatEvent(event: LiveEvent): string {
  return `id: ${event.sequence}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

function formatControl(type: 'stream.hello' | 'stream.reload', data: Record<string, unknown>): string {
  return `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
}

export class StreamHub {
  private readonly subscribers = new Set<Subscriber>();
  private keepAlive: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly db: Database,
    private readonly streamId: () => string,
    private readonly keepAliveMs = KEEP_ALIVE_MS,
  ) {}

  get size(): number {
    return this.subscribers.size;
  }

  private send(subscriber: Subscriber, event: LiveEvent): void {
    if (event.sequence <= subscriber.lastSent) return;
    subscriber.lastSent = event.sequence;
    try {
      subscriber.sink.write(formatEvent(event));
    } catch (error) {
      console.error('Dropping a stream that could not be written:', error);
      this.subscribers.delete(subscriber);
    }
  }

  /** Called after commit (BR4.1). Held connections get it after their replay. */
  broadcast(event: LiveEvent): void {
    for (const subscriber of this.subscribers) {
      if (!matches(subscriber.filter, event)) continue;
      if (subscriber.holding) subscriber.held.push(event);
      else this.send(subscriber, event);
    }
  }

  /**
   * BR4.3: register for live events first, send stream.hello, then either stream.reload or the replay,
   * then the held live events above the last replayed sequence, in order.
   */
  open(params: StreamParams, sink: StreamSink): () => void {
    const subscriber: Subscriber = { filter: params.filter, sink, holding: true, held: [], lastSent: 0 };
    this.subscribers.add(subscriber);
    this.ensureKeepAlive();
    const unsubscribe = () => {
      this.subscribers.delete(subscriber);
      if (this.subscribers.size === 0) this.stopKeepAlive();
    };

    try {
      return this.replayAndGoLive(params, subscriber, unsubscribe);
    } catch (error) {
      // A failed hello or replay must not leave a dead subscriber behind.
      unsubscribe();
      throw error;
    }
  }

  private replayAndGoLive(params: StreamParams, subscriber: Subscriber, unsubscribe: () => void): () => void {
    const { sink } = subscriber;
    const currentStreamId = this.streamId();
    const replay = this.db.withReadTransaction((tx) => {
      const last = lastSequence(tx);
      sink.write(formatControl('stream.hello', { streamId: currentStreamId, lastSequence: last }));
      if (params.after === null) return { events: [] as LiveEvent[], last };
      if (params.streamId !== null && params.streamId !== currentStreamId) {
        sink.write(formatControl('stream.reload', { reason: 'stream-changed' }));
        return { events: [] as LiveEvent[], last };
      }
      const oldest = oldestKeptSequence(tx);
      const tooOld = params.after > last || (oldest !== null ? params.after < oldest - 1 : params.after < last);
      if (tooOld) {
        sink.write(formatControl('stream.reload', { reason: params.after > last ? 'stream-changed' : 'too-old' }));
        return { events: [] as LiveEvent[], last };
      }
      const tableId = 'tableId' in params.filter ? params.filter.tableId : null;
      return { events: eventsAfter(tx, params.after, tableId), last };
    });

    subscriber.lastSent = params.after ?? replay.last;
    for (const event of replay.events) this.send(subscriber, event);
    subscriber.lastSent = Math.max(subscriber.lastSent, replay.last);
    subscriber.holding = false;
    const held = subscriber.held.sort((a, b) => a.sequence - b.sequence);
    subscriber.held = [];
    for (const event of held) this.send(subscriber, event);

    return unsubscribe;
  }

  private ensureKeepAlive(): void {
    if (this.keepAlive) return;
    this.keepAlive = setInterval(() => this.ping(), this.keepAliveMs);
    this.keepAlive.unref?.();
  }

  private stopKeepAlive(): void {
    if (this.keepAlive) clearInterval(this.keepAlive);
    this.keepAlive = null;
  }

  /** BR4.6: a comment line keeps each open stream alive. */
  ping(): void {
    for (const subscriber of this.subscribers) {
      try {
        subscriber.sink.write(': ping\n\n');
      } catch (error) {
        console.error('Dropping a stream that could not be pinged:', error);
        this.subscribers.delete(subscriber);
      }
    }
  }

  /** Ends every open stream (shutdown, and the test hook that simulates a dropped connection). */
  endAll(): number {
    const count = this.subscribers.size;
    for (const subscriber of this.subscribers) {
      try {
        subscriber.sink.end();
      } catch (error) {
        console.error('A stream did not end cleanly:', error);
      }
    }
    this.subscribers.clear();
    this.stopKeepAlive();
    return count;
  }
}
