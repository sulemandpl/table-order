// BoardOfferView (U8; entities.md; BR24.1 to BR24.3): what the kitchen board knows of the open offers, for the
// Unavailable and Delayed marks, the "⏳ Asked table · m:ss" chips and the mark toast. The rules are plain functions
// (tested without a browser); BoardOffersStore holds the board's state, started by the board-top filler and read by
// every ticket-line filler.
import { useSyncExternalStore } from 'react';
import { ApiError, apiGet, apiSend } from '../api/client.ts';
import type { LiveMessage } from '../live/liveClient.ts';
import type { OfferKind, RecoveryOffer } from './tableOffers.ts';

export type { OfferKind, RecoveryOffer } from './tableOffers.ts';

export const TICK_MS = 1000;

/** BR24.3: applies recovery.offered (an open offer is kept) and recovery.settled (it goes). */
export function applyBoardEvent(offers: RecoveryOffer[], message: LiveMessage): { offers: RecoveryOffer[]; reload: boolean } {
  if (!('sequence' in message)) return { offers, reload: false };
  if (message.type === 'recovery.offered') {
    const offer = message.data.offer as RecoveryOffer | undefined;
    if (!offer || typeof offer.offerId !== 'string') return { offers, reload: true };
    const others = offers.filter((known) => known.offerId !== offer.offerId);
    return { offers: offer.status === 'open' ? [...others, offer] : others, reload: false };
  }
  if (message.type === 'recovery.settled') {
    const offerId = message.data.offerId;
    if (typeof offerId !== 'string') return { offers, reload: true };
    return { offers: offers.filter((known) => known.offerId !== offerId), reload: false };
  }
  return { offers, reload: false };
}

/** The open offer of a ticket line, if its table is being asked. */
export function offerForLine(offers: readonly RecoveryOffer[], lineId: string | undefined): RecoveryOffer | null {
  if (!lineId) return null;
  return offers.find((offer) => offer.lineId === lineId && offer.status === 'open') ?? null;
}

/** BR24.1: the kinds with at least one open offer for the dish; those mark buttons are lit and send nothing. */
export function markedKinds(offers: readonly RecoveryOffer[], itemId: string): Set<OfferKind> {
  return new Set(offers.filter((offer) => offer.itemId === itemId && offer.status === 'open').map((offer) => offer.kind));
}

/** "Table 3", "Tables 3 and 9", "Tables 3, 5 and 9": each table once, in number order. */
export function tablesText(tableIds: readonly number[]): string {
  const ids = [...new Set(tableIds)].sort((a, b) => a - b);
  if (ids.length === 0) return '';
  if (ids.length === 1) return `Table ${ids[0]}`;
  return `Tables ${ids.slice(0, -1).join(', ')} and ${ids[ids.length - 1]}`;
}

export interface MarkToast {
  kind: OfferKind;
  title: string;
  body: string;
}

/** BR24.2: "<dish> marked unavailable" and the tables asked, or that no open order holds the dish. */
export function markToast(itemName: string, kind: OfferKind, offers: readonly Pick<RecoveryOffer, 'tableId'>[]): MarkToast {
  const tables = offers.map((offer) => offer.tableId);
  const soldOut = kind === 'unavailable' ? ' It now shows Sold out on the Menu.' : '';
  const asked =
    tables.length === 0
      ? `No open order holds ${itemName}.`
      : `${tablesText(tables)} ${new Set(tables).size === 1 ? 'is' : 'are'} choosing what to do.`;
  return { kind, title: `${itemName} marked ${kind}`, body: `${asked}${soldOut}` };
}

export interface BoardOffersState {
  offers: RecoveryOffer[];
  /** "<itemId>:<kind>" of marks being sent. */
  sending: string[];
  toast: (MarkToast & { id: number; tone: 'info' | 'error' }) | null;
  now: number;
}

type Listener = () => void;

export class BoardOffersStore {
  private state: BoardOffersState = { offers: [], sending: [], toast: null, now: Date.now() };
  private readonly listeners = new Set<Listener>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private users = 0;
  private loadSeq = 0;
  private toastSeq = 0;

  get(): BoardOffersState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private set(next: Partial<BoardOffersState>): void {
    this.state = { ...this.state, ...next };
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (error) {
        console.error('A board recovery listener failed:', error);
      }
    });
  }

  /** The board opened: read the open offers and tick every second. Answers the stop for when it closes. */
  start(): () => void {
    this.users += 1;
    if (this.users === 1) {
      this.timer = setInterval(() => {
        if (this.state.offers.length > 0) this.set({ now: Date.now() });
      }, TICK_MS);
      void this.load();
    }
    return () => {
      this.users -= 1;
      if (this.users === 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  }

  async load(): Promise<void> {
    const seq = ++this.loadSeq;
    try {
      const answer = await apiGet<{ offers: RecoveryOffer[] }>('/api/recovery/marks');
      if (seq !== this.loadSeq) return;
      this.set({ offers: Array.isArray(answer.offers) ? answer.offers : [], now: Date.now() });
    } catch (error) {
      // A 401 sends the staff shell to the PIN screen (U5's client); anything else is tried at the next reload.
      console.warn('The open recovery offers could not be loaded:', error);
    }
  }

  handle(message: LiveMessage): void {
    if (message.type === 'stream.reload') {
      void this.load();
      return;
    }
    const result = applyBoardEvent(this.state.offers, message);
    if (result.reload) void this.load();
    else if (result.offers !== this.state.offers) this.set({ offers: result.offers, now: Date.now() });
  }

  isSending(itemId: string, kind: OfferKind): boolean {
    return this.state.sending.includes(`${itemId}:${kind}`);
  }

  /** BR24.1, BR24.2: a lit mark (or one being sent) sends nothing; otherwise the mark goes once, then the toast. */
  async mark(itemId: string, itemName: string, kind: OfferKind): Promise<boolean> {
    if (markedKinds(this.state.offers, itemId).has(kind) || this.state.sending.some((key) => key.startsWith(`${itemId}:`))) return false;
    const key = `${itemId}:${kind}`;
    this.set({ sending: [...this.state.sending, key] });
    try {
      const answer = await apiSend<{ offers: RecoveryOffer[] }>('POST', '/api/recovery/marks', { itemId, kind });
      const created = Array.isArray(answer.offers) ? answer.offers : [];
      let offers = this.state.offers;
      for (const offer of created) offers = [...offers.filter((known) => known.offerId !== offer.offerId), offer];
      this.toastSeq += 1;
      this.set({
        offers: offers.filter((offer) => offer.status === 'open'),
        sending: this.state.sending.filter((sent) => sent !== key),
        toast: { ...markToast(itemName, kind, created), id: this.toastSeq, tone: 'info' },
        now: Date.now(),
      });
      return true;
    } catch (error) {
      const message = error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
      if (!(error instanceof ApiError)) console.error('The mark could not be sent:', error);
      this.toastSeq += 1;
      this.set({
        sending: this.state.sending.filter((sent) => sent !== key),
        toast: { kind, title: `Couldn't mark ${itemName} ${kind}`, body: message, id: this.toastSeq, tone: 'error' },
      });
      return false;
    }
  }

  clearToast(id: number): void {
    if (this.state.toast?.id === id) this.set({ toast: null });
  }
}

/** The kitchen board's one store (the board-top filler starts it; every ticket line reads it). */
export const boardOffers = new BoardOffersStore();

export function useBoardOffers(): BoardOffersState {
  return useSyncExternalStore(
    (listener) => boardOffers.subscribe(listener),
    () => boardOffers.get(),
  );
}
