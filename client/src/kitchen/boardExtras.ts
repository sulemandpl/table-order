// U7 board store (US7.2, US8.2, US9.1; BR18, BR19, BR20.1, BR20.4): the one board-level store behind the kitchen
// board's extras. The board-top filler starts it once when the board opens and stops it when the board closes, so
// the board opens one extra subscription (to the shell's live stream it already has) however many tables it shows.
// It combines the arrivals (outline and chime), the chime setting and the open calls, and tells React through
// subscribe(). The clock, storage, reader, Done sender, timer and tone are passed in, so tests control them all.
import { useSyncExternalStore } from 'react';
import type { CallType, TableCall } from '../calls/callsState.ts';
import type { LiveMessage } from '../live/liveClient.ts';
import { Arrivals } from './arrivals.ts';
import { BoardCalls, type Schedule } from './boardCalls.ts';
import { markCallDone, listCalls, type DoneResult } from './callsApi.ts';
import { ChimeSetting, type ChimeState, type StorageLike } from './chimeSetting.ts';

export const DONE_FAILED = "Couldn't mark the call done. Try again.";

/** BR18.6: U7 announces only calls; new orders keep v1's own announcement. */
export const CALL_ANNOUNCE: Record<CallType, (tableId: number) => string> = {
  waiter: (tableId) => `Table ${tableId} is calling the waiter`,
  bill: (tableId) => `Table ${tableId} is asking for the bill`,
};

/** The CallChipView of entities.md. */
export interface CallChipView {
  callId: string;
  type: CallType;
  label: string;
  doneLabel: string;
  sending: boolean;
}

export const CHIP_LABEL: Record<CallType, string> = { waiter: '🛎 Waiter', bill: '🧾 Bill' };

export function chipView(call: TableCall, sending: boolean): CallChipView {
  return {
    callId: call.callId,
    type: call.type,
    label: CHIP_LABEL[call.type],
    doneLabel: call.type === 'waiter' ? `Done: waiter call at Table ${call.tableId}` : `Done: bill request at Table ${call.tableId}`,
    sending,
  };
}

export interface BoardExtrasDeps {
  now?: () => number;
  storage?: StorageLike | null;
  /** The page was already clicked or typed on (a sign-in on this page): sound is allowed at once (BR18.4). */
  activated?: boolean;
  read?: () => Promise<TableCall[]>;
  done?: (callId: string) => Promise<DoneResult>;
  schedule?: Schedule;
  retryMs?: number;
  /** Plays the two-note tone (BR18.3). */
  play?: () => void;
}

export interface DoneToast {
  id: number;
  tableId: number;
  title: string;
}

const realSchedule: Schedule = (run, ms) => {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
};

export class BoardExtras {
  private users = 0;
  private version = 0;
  private readonly listeners = new Set<() => void>();
  private now: () => number = Date.now;
  private schedule: Schedule = realSchedule;
  private play: () => void = () => {};
  private done: (callId: string) => Promise<DoneResult> = markCallDone;
  private arrivals = new Arrivals();
  private chime = new ChimeSetting(null);
  private calls: BoardCalls | null = null;
  private cancelExpiry: (() => void) | null = null;
  private announcementText = '';
  private toastState: DoneToast | null = null;
  private toastSeq = 0;

  /**
   * Starts the store when the board opens (BR20.1): reads the saved mute and the open calls. A second start while
   * it runs only counts the user. Answers the matching stop.
   */
  start(deps: BoardExtrasDeps = {}): () => void {
    this.users += 1;
    if (this.users === 1) {
      this.now = deps.now ?? Date.now;
      this.schedule = deps.schedule ?? realSchedule;
      this.play = deps.play ?? (() => {});
      this.done = deps.done ?? markCallDone;
      this.arrivals = new Arrivals();
      this.chime = new ChimeSetting(deps.storage ?? null, deps.activated ?? false);
      this.announcementText = '';
      this.toastState = null;
      this.calls = new BoardCalls({ read: deps.read ?? listCalls, schedule: this.schedule, retryMs: deps.retryMs, onChange: () => this.emit() });
      void this.calls.load();
      this.emit();
    }
    let stopped = false;
    return () => {
      if (stopped) return;
      stopped = true;
      this.stop();
    };
  }

  private stop(): void {
    this.users = Math.max(0, this.users - 1);
    if (this.users > 0) return;
    this.calls?.stop();
    this.calls = null;
    this.cancelExpiry?.();
    this.cancelExpiry = null;
    this.arrivals = new Arrivals();
    this.announcementText = '';
    this.toastState = null;
    this.emit();
  }

  get running(): boolean {
    return this.users > 0;
  }

  /** BR18.1, BR19.1, BR20.4: one live message from the shell's stream, applied as soon as it is heard. */
  handle(message: LiveMessage): void {
    if (!this.running) return;
    const now = this.now();
    const arrival = this.arrivals.fromMessage(message, now);
    if (arrival.added) {
      if (arrival.chime && this.chime.canPlay) {
        try {
          this.play();
        } catch (error) {
          // BR18.3: a browser that refuses to play is ignored; the outline still shows
          console.warn('The chime could not play:', error);
        }
      }
      this.scheduleExpiry();
      this.emit();
    }
    if (message.type === 'call.opened' && 'data' in message) {
      const call = message.data?.call as Partial<TableCall> | undefined;
      const tableId = typeof call?.tableId === 'number' ? call.tableId : message.tableId;
      if ((call?.type === 'waiter' || call?.type === 'bill') && typeof tableId === 'number') {
        // BR18.6: one polite announcement per call; the region repeats nothing on re-render
        this.announcementText = CALL_ANNOUNCE[call.type](tableId);
        this.emit();
      }
    }
    this.calls?.handle(message);
  }

  // ---------- arrivals (BR18.1, BR18.2) ----------

  isArrived(orderNumber: number): boolean {
    return this.running && this.arrivals.isHighlighted(orderNumber, this.now());
  }

  private scheduleExpiry(): void {
    this.cancelExpiry?.();
    this.cancelExpiry = null;
    const next = this.arrivals.nextExpiry();
    if (next === null) return;
    this.cancelExpiry = this.schedule(() => {
      this.cancelExpiry = null;
      if (this.arrivals.expire(this.now())) this.emit();
      this.scheduleExpiry();
    }, Math.max(0, next - this.now()));
  }

  // ---------- chime (BR18.3 to BR18.5) ----------

  get chimeState(): ChimeState & { showHint: boolean } {
    return { ...this.chime.current, showHint: this.chime.showHint };
  }

  setMuted(muted: boolean): void {
    this.chime.setMuted(muted);
    this.emit();
  }

  /** BR18.4: the first click or key press on the page. */
  unlock(): void {
    if (this.chime.unlock()) this.emit();
  }

  // ---------- calls (BR19.1 to BR19.4) ----------

  callsFor(tableId: number): CallChipView[] {
    const calls = this.calls;
    if (!calls) return [];
    return calls.forTable(tableId).map((call) => chipView(call, calls.isSending(call.callId)));
  }

  isCalling(tableId: number): boolean {
    return this.calls?.isCalling(tableId) ?? false;
  }

  get announcement(): string {
    return this.announcementText;
  }

  get toast(): DoneToast | null {
    return this.toastState;
  }

  clearToast(id: number): void {
    if (this.toastState?.id !== id) return;
    this.toastState = null;
    this.emit();
  }

  /**
   * BR19.3: Done on one call, sent once however often it is pressed. 200 or 404 removes the chip; any other
   * failure keeps it, enables Done again and shows the toast. Answers the result, or null when already sending.
   */
  async markDone(callId: string, tableId: number): Promise<DoneResult | null> {
    const calls = this.calls;
    if (!calls || calls.isSending(callId)) return null;
    calls.setSending(callId, true);
    let result: DoneResult;
    try {
      result = await this.done(callId);
    } catch (error) {
      console.error('Marking the call done failed:', error);
      result = { ok: false, status: 0, code: 'UNKNOWN', message: DONE_FAILED };
    }
    if (calls !== this.calls) return result; // the board closed meanwhile
    if (result.ok) {
      calls.remove(callId);
    } else {
      calls.setSending(callId, false);
      this.toastSeq += 1;
      this.toastState = { id: this.toastSeq, tableId, title: DONE_FAILED };
      this.emit();
    }
    return result;
  }

  // ---------- React ----------

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getVersion = (): number => this.version;

  private emit(): void {
    this.version += 1;
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (error) {
        console.error('A board extras listener failed:', error);
      }
    });
  }
}

/** The board's one store (BR20.1). */
export const boardExtras = new BoardExtras();

/** Renders again whenever the store changes, and answers it. */
export function useBoardExtras(): BoardExtras {
  useSyncExternalStore(boardExtras.subscribe, boardExtras.getVersion, boardExtras.getVersion);
  return boardExtras;
}
