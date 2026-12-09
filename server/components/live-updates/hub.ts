// The stream hub: who is connected, what each may see, catch-up and hand-over (BR4.2, BR4.3, BR4.6).
// v2 (U5): staff-only events stay off diner streams, and staff streams are re-checked at each keep-alive and
// closed with staff.signed_out (C13; BR1.6, BR1.7, BR9.1).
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

/** v2 (BR1.6, BR1.7): a staff stream's sign-in, re-checked at every keep-alive. */
export interface StaffSessionCheck {
  tokenHash: string;
  stillSignedIn: () => boolean;
}

interface Subscriber {
  filter: StreamFilter;
  sink: StreamSink;
  holding: boolean;
  held: LiveEvent[];
  lastSent: number;
  staff: StaffSessionCheck | null;
}

/** BR9.1: a staff stream gets every event; a diner stream its table's and the no-table ones, never staff-only. */
export function matches(filter: StreamFilter, event: Pick<LiveEvent, 'tableId'>, staffOnly = false): boolean {
  if ('scope' in filter) return true;
  if (staffOnly) return false;
  return event.tableId === null || event.tableId === filter.tableId;
}

/** C13 staff.signed_out: never stored, sent only on the staff stream being closed. */
export function formatSignedOut(): string {
  const data = { type: 'staff.signed_out', tableId: null, at: new Date().toISOString(), data: {} };
  return `event: staff.signed_out\ndata: ${JSON.stringify(data)}\n\n`;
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
  broadcast(event: LiveEvent, staffOnly = false): void {
    for (const subscriber of this.subscribers) {
      if (!matches(subscriber.filter, event, staffOnly)) continue;
      if (subscriber.holding) subscriber.held.push(event);
      else this.send(subscriber, event);
    }
  }

  /**
   * BR4.3: register for live events first, send stream.hello, then either stream.reload or the replay,
   * then the held live events above the last replayed sequence, in order.
   */
  open(params: StreamParams, sink: StreamSink, staff: StaffSessionCheck | null = null): () => void {
    const subscriber: Subscriber = { filter: params.filter, sink, holding: true, held: [], lastSent: 0, staff };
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

  /** BR1.6, BR1.7: sends staff.signed_out on a staff stream and closes it. */
  private signOff(subscriber: Subscriber): void {
    this.subscribers.delete(subscriber);
    try {
      subscriber.sink.write(formatSignedOut());
      subscriber.sink.end();
    } catch (error) {
      console.error('A staff stream did not close cleanly:', error);
    }
    if (this.subscribers.size === 0) this.stopKeepAlive();
  }

  /** BR1.6: Sign out closes that sign-in's staff streams. Answers how many. */
  endStaffSession(tokenHash: string): number {
    let count = 0;
    for (const subscriber of [...this.subscribers]) {
      if (subscriber.staff?.tokenHash !== tokenHash) continue;
      this.signOff(subscriber);
      count += 1;
    }
    return count;
  }

  /** BR4.6: a comment line keeps each open stream alive. v2 (BR1.7): staff streams re-check their sign-in first. */
  ping(): void {
    for (const subscriber of [...this.subscribers]) {
      if (subscriber.staff) {
        let signedIn: boolean;
        try {
          signedIn = subscriber.staff.stillSignedIn();
        } catch (error) {
          console.error('Re-checking a staff stream\'s sign-in failed:', error);
          signedIn = false;
        }
        if (!signedIn) {
          this.signOff(subscriber);
          continue;
        }
      }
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
