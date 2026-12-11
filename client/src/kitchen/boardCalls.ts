// U7 board calls (US8.2; BR19.1, BR19.2, BR19.4): every open call of every table as the kitchen board shows it.
// Loaded once from GET /api/calls when the board opens and again on every stream.reload; kept in step from
// call.opened and call.done. Call events heard while a read is out are kept and applied, in order, after it lands,
// so a call.done is never undone by an older read. A failed read keeps what is shown and is tried again after
// 5 seconds until it succeeds or the board closes. The reader and the timer are passed in, so tests control both.
import type { LiveEnvelope, LiveMessage } from '../live/liveClient.ts';
import type { CallType, TableCall } from '../calls/callsState.ts';

/** BR19.1: a failed read is tried again after 5 seconds. */
export const RETRY_MS = 5_000;

/** BR19.2: waiter first, then bill. */
const TYPE_ORDER: Record<CallType, number> = { waiter: 0, bill: 1 };

export type Schedule = (run: () => void, ms: number) => () => void;

export interface BoardCallsOptions {
  read: () => Promise<TableCall[]>;
  schedule?: Schedule;
  retryMs?: number;
  /** Told after every change of what the board shows. */
  onChange?: () => void;
}

const realSchedule: Schedule = (run, ms) => {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
};

function isOpenCall(value: unknown): value is TableCall {
  if (!value || typeof value !== 'object') return false;
  const call = value as Partial<TableCall>;
  return (
    typeof call.callId === 'string' &&
    call.callId !== '' &&
    typeof call.tableId === 'number' &&
    (call.type === 'waiter' || call.type === 'bill') &&
    (call.doneAt === null || call.doneAt === undefined)
  );
}

function isCallEvent(message: LiveMessage): message is LiveEnvelope {
  return 'sequence' in message && (message.type === 'call.opened' || message.type === 'call.done' || message.type === 'table.closed');
}

/** Adds or replaces the call of that table and type (one open call per type per table, U5 BR7.1). */
function withCall(calls: TableCall[], call: TableCall): TableCall[] {
  return [...calls.filter((c) => c.callId !== call.callId && !(c.tableId === call.tableId && c.type === call.type)), { ...call, doneAt: null }];
}

/** Applies one call event to a list. Answers the same list when nothing changed. */
export function applyBoardCallEvent(calls: TableCall[], event: LiveEnvelope): TableCall[] {
  if (event.type === 'call.opened') {
    const call = event.data?.call;
    return isOpenCall(call) ? withCall(calls, call) : calls;
  }
  if (event.type === 'call.done') {
    // BR19.4: reason staff or closed, the call goes all the same
    const callId = event.data?.callId;
    if (typeof callId !== 'string') return calls;
    const next = calls.filter((call) => call.callId !== callId);
    return next.length === calls.length ? calls : next;
  }
  if (event.type === 'table.closed' && event.tableId !== null) {
    // U5 ends every call at close with call.done; this only guards against a call the board missed
    const next = calls.filter((call) => call.tableId !== event.tableId);
    return next.length === calls.length ? calls : next;
  }
  return calls;
}

export class BoardCalls {
  private calls: TableCall[] = [];
  private readonly sending = new Set<string>();
  private queued: LiveEnvelope[] = [];
  private reading = false;
  private readSeq = 0;
  private cancelRetry: (() => void) | null = null;
  private stopped = false;
  private readonly schedule: Schedule;

  constructor(private readonly options: BoardCallsOptions) {
    this.schedule = options.schedule ?? realSchedule;
  }

  /** True while a read of GET /api/calls is out. */
  get loading(): boolean {
    return this.reading;
  }

  /** BR19.1: reads every open call. A later read replaces an earlier one still out. */
  async load(): Promise<void> {
    if (this.stopped) return;
    this.cancelRetry?.();
    this.cancelRetry = null;
    const seq = ++this.readSeq;
    this.reading = true;
    let calls: TableCall[];
    try {
      calls = await this.options.read();
    } catch (error) {
      if (this.stopped || seq !== this.readSeq) return;
      this.reading = false;
      // BR19.1: the shown calls stay; the events heard meanwhile still apply; the read is tried again later
      console.warn(`The open calls could not be read; trying again in ${(this.options.retryMs ?? RETRY_MS) / 1000} s.`, error);
      this.applyQueued(this.calls);
      this.cancelRetry = this.schedule(() => {
        this.cancelRetry = null;
        void this.load();
      }, this.options.retryMs ?? RETRY_MS);
      return;
    }
    if (this.stopped || seq !== this.readSeq) return;
    this.reading = false;
    // a call with doneAt set is never shown (BR19.1)
    const fresh = (Array.isArray(calls) ? calls : []).filter(isOpenCall).reduce<TableCall[]>((list, call) => withCall(list, call), []);
    this.applyQueued(fresh, true);
  }

  /** BR19.1: stream.reload reads again; call events apply at once, or after a read that is out. */
  handle(message: LiveMessage): void {
    if (this.stopped) return;
    if (message.type === 'stream.reload') {
      void this.load();
      return;
    }
    if (!isCallEvent(message)) return;
    if (this.reading) {
      this.queued.push(message);
      return;
    }
    this.set(applyBoardCallEvent(this.calls, message));
  }

  /** BR19.2: a table's open calls, waiter first, then bill. */
  forTable(tableId: number): TableCall[] {
    return this.calls.filter((call) => call.tableId === tableId).sort((a, b) => TYPE_ORDER[a.type] - TYPE_ORDER[b.type]);
  }

  /** BR19.2: the card rings while the table has at least one open call. */
  isCalling(tableId: number): boolean {
    return this.calls.some((call) => call.tableId === tableId);
  }

  all(): TableCall[] {
    return [...this.calls];
  }

  isSending(callId: string): boolean {
    return this.sending.has(callId);
  }

  /** BR19.3: Done is being sent (its button is disabled), or not any more. */
  setSending(callId: string, on: boolean): void {
    const had = this.sending.has(callId);
    if (on === had) return;
    if (on) this.sending.add(callId);
    else this.sending.delete(callId);
    this.options.onChange?.();
  }

  /** BR19.3: a Done answered 200 or 404; the call.done event may have removed it already. */
  remove(callId: string): void {
    this.sending.delete(callId);
    const next = this.calls.filter((call) => call.callId !== callId);
    if (next.length !== this.calls.length) this.set(next);
    else this.options.onChange?.();
  }

  /** The board closed: no more reads or retries. */
  stop(): void {
    this.stopped = true;
    this.cancelRetry?.();
    this.cancelRetry = null;
    this.queued = [];
    this.reading = false;
  }

  private applyQueued(base: TableCall[], force = false): void {
    const pending = this.queued;
    this.queued = [];
    let calls = base;
    for (const event of pending) calls = applyBoardCallEvent(calls, event);
    if (force || calls !== this.calls) this.set(calls);
  }

  private set(calls: TableCall[]): void {
    if (calls === this.calls) return;
    this.calls = calls;
    for (const callId of [...this.sending]) if (!calls.some((call) => call.callId === callId)) this.sending.delete(callId);
    this.options.onChange?.();
  }
}
