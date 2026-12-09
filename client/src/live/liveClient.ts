// The live-event client behind useLiveEvents (contract C6; BR6.6, BR6.7). Framework-free, so it is tested
// with a fake EventSource.

export const LIVE_EVENT_TYPES = [
  'order.placed',
  'order.status_changed',
  'order.cancelled',
  'item.availability_changed',
  'table.closed',
  // v2 (C13): every name registered here by U5, so a screen built before its publisher drops nothing.
  'special.launched',
  'special.portions_changed',
  'special.ended',
  'order.line_swapped',
  'order.line_removed',
  'call.opened',
  'call.done',
  'recovery.offered',
  'recovery.settled',
  'ratings.saved',
] as const;

/** C13: sent only on a staff stream the server is closing because its sign-in ended; not stored, no sequence. */
export const SIGNED_OUT_EVENT = 'staff.signed_out';

export const RETRY_MS = 1000;

export type LiveTarget = { scope: 'staff' } | { tableId: number };

export interface LiveEnvelope {
  sequence: number;
  streamId: string;
  type: string;
  tableId: number | null;
  at: string;
  data: Record<string, unknown>;
}

export interface StreamReload {
  type: 'stream.reload';
  reason: 'first-connect' | 'too-old' | 'stream-changed' | string;
}

export interface StaffSignedOut {
  type: 'staff.signed_out';
}

export type LiveMessage = LiveEnvelope | StreamReload | StaffSignedOut;

export interface LiveStatus {
  /** The stream is open and stream.hello arrived. */
  connected: boolean;
  /** stream.hello arrived at least once, so the screen has loaded its data. */
  ready: boolean;
  /** The connection dropped and the client is retrying (the reconnecting banner shows). */
  reconnecting: boolean;
  /** How many times the stream came back after a drop. */
  reconnects: number;
}

export interface EventSourceLike {
  addEventListener(type: string, listener: (event: { data: string }) => void): void;
  close(): void;
  onerror: ((event: unknown) => void) | null;
}

export interface LiveClientOptions {
  target: LiveTarget;
  onEvent: (message: LiveMessage) => void;
  onStatus?: (status: LiveStatus) => void;
  createEventSource?: (url: string) => EventSourceLike;
  retryMs?: number;
  baseUrl?: string;
  /** v2 (BR1.8): told each time the stream fails, before the retry; the staff shell asks whether it is signed in. */
  onFailure?: () => void;
}

export function streamUrl(target: LiveTarget, after: number | null, streamId: string | null, baseUrl = ''): string {
  const params = new URLSearchParams();
  if ('scope' in target) params.set('scope', target.scope);
  else params.set('tableId', String(target.tableId));
  if (after !== null) params.set('after', String(after));
  if (streamId !== null) params.set('streamId', streamId);
  return `${baseUrl}/api/events?${params.toString()}`;
}

export class LiveClient {
  private source: EventSourceLike | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = true;
  private lastSequence: number | null = null;
  private streamId: string | null = null;
  private hello: { streamId: string; lastSequence: number } | null = null;
  private status: LiveStatus = { connected: false, ready: false, reconnecting: false, reconnects: 0 };

  constructor(private readonly options: LiveClientOptions) {}

  get current(): LiveStatus {
    return this.status;
  }

  start(): void {
    if (!this.stopped) return;
    this.stopped = false;
    this.connect();
  }

  stop(): void {
    this.stopped = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.source?.close();
    this.source = null;
  }

  private setStatus(next: Partial<LiveStatus>): void {
    this.status = { ...this.status, ...next };
    this.options.onStatus?.(this.status);
  }

  private connect(): void {
    if (this.stopped) return;
    const create = this.options.createEventSource ?? ((url: string) => new EventSource(url) as unknown as EventSourceLike);
    let source: EventSourceLike;
    try {
      source = create(streamUrl(this.options.target, this.lastSequence, this.streamId, this.options.baseUrl));
    } catch (error) {
      console.error('Could not open the live stream:', error);
      this.scheduleRetry();
      return;
    }
    this.source = source;
    source.addEventListener('stream.hello', (event) => this.onHello(source, event.data));
    source.addEventListener('stream.reload', (event) => this.onReload(source, event.data));
    for (const type of LIVE_EVENT_TYPES) {
      source.addEventListener(type, (event) => this.onLiveEvent(source, event.data));
    }
    source.addEventListener(SIGNED_OUT_EVENT, () => {
      if (source !== this.source) return;
      this.options.onEvent({ type: SIGNED_OUT_EVENT });
    });
    source.onerror = () => {
      if (source !== this.source) return;
      source.close();
      this.source = null;
      this.setStatus({ connected: false, reconnecting: true });
      try {
        this.options.onFailure?.();
      } catch (error) {
        console.error('A stream failure listener failed:', error);
      }
      this.scheduleRetry();
    };
  }

  private scheduleRetry(): void {
    if (this.stopped || this.retryTimer) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.connect();
    }, this.options.retryMs ?? RETRY_MS);
  }

  private parse<T>(data: string): T | null {
    try {
      return JSON.parse(data) as T;
    } catch (error) {
      console.error('Ignoring a live message that is not JSON:', error);
      return null;
    }
  }

  private onHello(source: EventSourceLike, data: string): void {
    if (source !== this.source) return;
    const hello = this.parse<{ streamId: string; lastSequence: number }>(data);
    if (!hello) return;
    this.hello = hello;
    const firstConnect = this.lastSequence === null;
    const wasReconnecting = this.status.reconnecting;
    if (firstConnect) {
      this.streamId = hello.streamId;
      this.lastSequence = hello.lastSequence;
    }
    this.setStatus({
      connected: true,
      ready: true,
      reconnecting: false,
      reconnects: this.status.reconnects + (wasReconnecting && !firstConnect ? 1 : 0),
    });
    // C6: the first connection reaches the screen as a reload, so it loads its data only once the stream is open.
    if (firstConnect) this.options.onEvent({ type: 'stream.reload', reason: 'first-connect' });
  }

  private onReload(source: EventSourceLike, data: string): void {
    if (source !== this.source) return;
    const reload = this.parse<{ reason: string }>(data);
    if (!reload) return;
    if (this.hello) {
      this.streamId = this.hello.streamId;
      this.lastSequence = this.hello.lastSequence;
    }
    this.options.onEvent({ type: 'stream.reload', reason: reload.reason });
  }

  private onLiveEvent(source: EventSourceLike, data: string): void {
    if (source !== this.source) return;
    const event = this.parse<LiveEnvelope>(data);
    if (!event || typeof event.sequence !== 'number') return;
    // BR6.7: apply each event once.
    if (this.lastSequence !== null && event.sequence <= this.lastSequence) return;
    this.lastSequence = event.sequence;
    this.options.onEvent(event);
  }
}
