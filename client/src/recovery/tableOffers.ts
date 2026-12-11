// TableOffersView (U8; entities.md; BR22.2, BR25.1 to BR25.4; W3, W4): one phone's offers for its table's open
// visit. They are read on open and on every stream.reload, followed through recovery.offered and recovery.settled,
// and queued soonest first; each phone shows the first 3 alternatives safe for its own allergies. The rules are
// plain functions (tested without a browser); TableOffersStore holds one table's state for the sheet, the fold bar
// and My orders, which share it.
import { ApiError, apiGet, apiSend, formatUsd } from '../api/client.ts';
import { allergenName } from '../allergies/allergyStore.ts';
import type { LiveMessage } from '../live/liveClient.ts';

export type OfferKind = 'unavailable' | 'delayed';
export type OfferStatus = 'open' | 'swapped' | 'removed' | 'kept' | 'closed';
export type SettledBy = 'diner' | 'timeout' | 'order-finished';
export type Choice = 'swap' | 'remove' | 'wait';

export interface Alternative {
  itemId: string;
  name: string;
  prepMinutes: number;
  unitPriceCents: number;
  allergens: string[];
  carriedChoiceIds: string[];
  options?: string[];
  image?: string;
}

/** C16 RecoveryOffer (with U8's additive fields, optional so an offer without them still reads). */
export interface RecoveryOffer {
  offerId: string;
  tableId: number;
  visitId?: string;
  number: number;
  lineId: string;
  itemId: string;
  itemName: string;
  quantity?: number;
  kind: OfferKind;
  markedAt: string;
  expiresAt: string;
  alternatives: Alternative[];
  status: OfferStatus;
  settledBy?: SettledBy | null;
  chosenItemId?: string | null;
  categoryId?: string;
  options?: string[];
  unitPriceCents?: number;
}

export const SHOWN_ALTERNATIVES = 3;

const isOffer = (value: unknown): value is RecoveryOffer =>
  typeof value === 'object' && value !== null && typeof (value as RecoveryOffer).offerId === 'string' && typeof (value as RecoveryOffer).expiresAt === 'string';

/** Adds the offer, or replaces the one with its id (an upgrade from delayed to unavailable keeps its id). */
export function upsertOffer(offers: readonly RecoveryOffer[], offer: RecoveryOffer): RecoveryOffer[] {
  const index = offers.findIndex((known) => known.offerId === offer.offerId);
  if (index < 0) return [...offers, offer];
  const next = [...offers];
  next[index] = offer;
  return next;
}

export interface OfferEventResult {
  offers: RecoveryOffer[];
  /** The event named an offer this list does not hold, so the list is read again. */
  reload: boolean;
  /** The offer an event settled, with what was chosen. */
  settled: RecoveryOffer | null;
}

/** BR25.1: applies recovery.offered and recovery.settled of this table; other events change nothing. */
export function applyOfferEvent(offers: RecoveryOffer[], message: LiveMessage, tableId: number): OfferEventResult {
  const unchanged = { offers, reload: false, settled: null };
  if (!('sequence' in message) || message.tableId !== tableId) return unchanged;
  if (message.type === 'recovery.offered') {
    const offer = message.data.offer;
    if (!isOffer(offer)) return { ...unchanged, reload: true };
    return { offers: upsertOffer(offers, offer), reload: false, settled: null };
  }
  if (message.type === 'recovery.settled') {
    const { offerId, outcome, by, chosenItemId } = message.data as { offerId?: unknown; outcome?: unknown; by?: unknown; chosenItemId?: unknown };
    const known = offers.find((offer) => offer.offerId === offerId);
    if (!known || typeof outcome !== 'string') return { ...unchanged, reload: true };
    const settled: RecoveryOffer = {
      ...known,
      status: outcome as OfferStatus,
      settledBy: typeof by === 'string' ? (by as SettledBy) : known.settledBy ?? null,
      chosenItemId: typeof chosenItemId === 'string' ? chosenItemId : known.chosenItemId ?? null,
    };
    return { offers: upsertOffer(offers, settled), reload: false, settled };
  }
  return unchanged;
}

/** BR25.1, [Q2]: the open offers, the one that ends soonest first. */
export function openQueue(offers: readonly RecoveryOffer[]): RecoveryOffer[] {
  return offers
    .filter((offer) => offer.status === 'open')
    .sort((a, b) => Date.parse(a.expiresAt) - Date.parse(b.expiresAt) || a.markedAt.localeCompare(b.markedAt) || a.offerId.localeCompare(b.offerId));
}

/** BR22.2: the alternatives in order, without any holding one of this phone's allergens or dropped here, first 3. */
export function shownAlternatives(offer: RecoveryOffer, allergens: readonly string[], dropped: readonly string[] = []): Alternative[] {
  const unsafe = new Set(allergens);
  const gone = new Set(dropped);
  return offer.alternatives
    .filter((alternative) => !gone.has(alternative.itemId) && !alternative.allergens.some((code) => unsafe.has(code)))
    .slice(0, SHOWN_ALTERNATIVES);
}

/** [Q2]: "1 of 2" when more than one offer is open, else null. */
export function positionText(index: number, total: number): string | null {
  return total > 1 ? `${index + 1} of ${total}` : null;
}

const SINGULAR: Record<string, string> = { starters: 'starter', mains: 'main', desserts: 'dessert', drinks: 'drink' };

/** AC6.2.4: the sheet's words when no alternative fits. */
export function noneFitText(categoryId: string | undefined): string {
  const name = (categoryId && SINGULAR[categoryId]) ?? 'dish';
  return `No other ${name} is as quick and costs the same or less.`;
}

/** "Dishes with milk or peanuts are left out, as you asked.", or null with no allergies set. */
export function filteredNote(allergens: readonly string[]): string | null {
  if (allergens.length === 0) return null;
  const names = allergens.map((code) => allergenName(code).toLowerCase());
  const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} or ${names[names.length - 1]}`;
  return `Dishes with ${list} are left out, as you asked.`;
}

export function headingText(offer: Pick<RecoveryOffer, 'kind' | 'number'>): string {
  return offer.kind === 'unavailable' ? `A dish in order #${offer.number} is off` : `A dish in order #${offer.number} is running late`;
}

export function subText(kind: OfferKind): string {
  return kind === 'unavailable' ? 'Choose what we do instead.' : 'Choose what we do.';
}

export function reasonText(kind: OfferKind): string {
  return kind === 'unavailable' ? 'Unavailable: the kitchen has run out' : 'Delayed: it will take longer than usual';
}

/** BR25.1: what happens when nobody chooses in time. */
export function ifNobodyText(kind: OfferKind): string {
  return kind === 'unavailable'
    ? "If nobody chooses in time, the dish is removed and you won't pay for it."
    : 'If nobody chooses in time, the dish stays on your order.';
}

/** "Mushroom Risotto · Medium". */
export function dishText(name: string, options: readonly string[] | undefined): string {
  return [name, ...(options ?? [])].join(' · ');
}

/** "Ready in about 15 min · $13.50, $0.50 less" (or "the same price"). */
export function alternativeNote(alternative: Alternative, lineUnitPriceCents: number | undefined): string {
  const price = formatUsd(alternative.unitPriceCents);
  if (typeof lineUnitPriceCents !== 'number') return `Ready in about ${alternative.prepMinutes} min · ${price}`;
  const saving = lineUnitPriceCents - alternative.unitPriceCents;
  return `Ready in about ${alternative.prepMinutes} min · ${price}, ${saving > 0 ? `${formatUsd(saving)} less` : 'the same price'}`;
}

/** BR25.2: the fold bar's words: the one dish, or "<k> dishes to choose". */
export function foldBarText(queue: readonly RecoveryOffer[]): string {
  if (queue.length > 1) return `${queue.length} dishes to choose`;
  const [offer] = queue;
  if (!offer) return '';
  return offer.kind === 'unavailable' ? `${offer.itemName} is unavailable: choose what to do` : `${offer.itemName} is running late: choose what to do`;
}

export const ALREADY_CHOSE = 'Someone at your table already chose';

/** BR25.3, AC6.5.4: what a settled offer became, for the "already chose" notice. */
export function settledText(offer: RecoveryOffer): string {
  const dish = dishText(offer.itemName, offer.options);
  const chosen = offer.alternatives.find((alternative) => alternative.itemId === offer.chosenItemId);
  switch (offer.status) {
    case 'swapped':
      return `${offer.itemName} was swapped for ${chosen ? dishText(chosen.name, chosen.options) : 'another dish'}. Your order is up to date.`;
    case 'removed':
      return offer.settledBy === 'timeout'
        ? `Time ran out, so ${offer.itemName} was removed. You won't pay for it.`
        : `${offer.itemName} was removed from your order. Your order is up to date.`;
    case 'kept':
      return offer.settledBy === 'timeout' ? `Time ran out, so ${dish} stays on your order.` : `${dish} stays on your order. Your order is up to date.`;
    case 'closed':
      return `Order #${offer.number} was already finished, so nothing changed.`;
    default:
      return 'Your order is up to date.';
  }
}

export interface Notice {
  offerId: string;
  title: string;
  text: string;
  tone: 'info' | 'error';
}

export interface TableOffersState {
  tableId: number;
  visitId: string | null;
  offers: RecoveryOffer[];
  folded: boolean;
  /** The offer the sheet shows when the diner picked one from My orders. */
  focusId: string | null;
  /** The answer in flight: which button spins. */
  sending: { offerId: string; choice: Choice; itemId: string | null } | null;
  /** Per offer, alternatives refused as sold out or dearer, dropped from this sheet (BR25.3). */
  dropped: Record<string, string[]>;
  notice: Notice | null;
  /** The newest offer to announce assertively once (BR25.1). */
  announce: string | null;
}

export function initialState(tableId: number): TableOffersState {
  return { tableId, visitId: null, offers: [], folded: false, focusId: null, sending: null, dropped: {}, notice: null, announce: null };
}

/** The offer the sheet shows: the one picked from My orders while open, otherwise the soonest. */
export function currentOffer(state: Pick<TableOffersState, 'offers' | 'focusId'>): RecoveryOffer | null {
  const queue = openQueue(state.offers);
  return queue.find((offer) => offer.offerId === state.focusId) ?? queue[0] ?? null;
}

type Listener = () => void;

/** One table's offers on this phone, shared by the sheet, the fold bar and My orders. */
export class TableOffersStore {
  private state: TableOffersState;
  private readonly listeners = new Set<Listener>();
  private loadSeq = 0;

  constructor(tableId: number) {
    this.state = initialState(tableId);
  }

  get(): TableOffersState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private set(next: Partial<TableOffersState>): void {
    this.state = { ...this.state, ...next };
    this.listeners.forEach((listener) => {
      try {
        listener();
      } catch (error) {
        console.error('A recovery offer listener failed:', error);
      }
    });
  }

  /** The visit this phone is in; a new visit reads its offers, none clears them. */
  setVisit(visitId: string | null): void {
    if (visitId === this.state.visitId) return;
    this.set({ visitId, offers: [], focusId: null, sending: null, dropped: {}, notice: null, announce: null, folded: false });
    if (visitId) void this.load();
  }

  /** BR23.5: every offer of the open visit; a closed table answers TABLE_CLOSED, which clears them. */
  async load(): Promise<void> {
    const { tableId, visitId } = this.state;
    if (!visitId) return;
    const seq = ++this.loadSeq;
    try {
      const answer = await apiGet<{ offers: RecoveryOffer[] }>(`/api/tables/${tableId}/offers?visitId=${encodeURIComponent(visitId)}`);
      if (seq !== this.loadSeq || visitId !== this.state.visitId) return;
      const before = new Set(openQueue(this.state.offers).map((offer) => offer.offerId));
      const offers = Array.isArray(answer.offers) ? answer.offers.filter(isOffer) : [];
      const fresh = openQueue(offers).find((offer) => !before.has(offer.offerId));
      this.set({ offers, announce: fresh ? headingText(fresh) : this.state.announce });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'TABLE_CLOSED') {
        if (seq === this.loadSeq) this.set({ offers: [] });
        return;
      }
      // The next stream.reload reads them again.
      console.warn('The recovery offers could not be loaded:', error);
    }
  }

  /** The shell's live stream: reloads, offers and settlements for this table. */
  handle(message: LiveMessage): void {
    if (message.type === 'stream.reload') {
      void this.load();
      return;
    }
    if (message.type === 'table.closed') {
      this.set({ offers: [], focusId: null, sending: null, notice: null });
      return;
    }
    const result = applyOfferEvent(this.state.offers, message, this.state.tableId);
    if (result.reload) {
      void this.load();
      return;
    }
    if (result.offers === this.state.offers) return;
    const next: Partial<TableOffersState> = { offers: result.offers };
    if (message.type === 'recovery.offered') {
      const offer = (message as unknown as { data: { offer: RecoveryOffer } }).data.offer;
      next.announce = headingText(offer);
      // A new offer arriving unfolds nothing the diner folded; the bar shows it.
    }
    const settled = result.settled;
    if (settled) {
      // Another phone answered the offer this sheet showed: say what was chosen (AC6.5.4).
      const shown = currentOffer(this.state);
      const mine = this.state.sending?.offerId === settled.offerId;
      if (!mine && shown?.offerId === settled.offerId && settled.settledBy === 'diner' && !this.state.folded) {
        next.notice = { offerId: settled.offerId, title: ALREADY_CHOSE, text: settledText(settled), tone: 'info' };
      }
      if (this.state.focusId === settled.offerId) next.focusId = null;
    }
    this.set(next);
  }

  fold(): void {
    this.set({ folded: true });
  }

  /** Opens the sheet, on one offer when given (My orders' "Choose by"). */
  open(offerId: string | null = null): void {
    this.set({ folded: false, focusId: offerId });
  }

  dismissNotice(): void {
    this.set({ notice: null });
  }

  clearAnnouncement(): void {
    if (this.state.announce !== null) this.set({ announce: null });
  }

  /** BR25.3: sent once; every choice is disabled until it returns. */
  async answer(offer: RecoveryOffer, choice: Choice, itemId: string | null = null): Promise<void> {
    if (this.state.sending) return;
    const { tableId, visitId } = this.state;
    if (!visitId) return;
    this.set({ sending: { offerId: offer.offerId, choice, itemId }, notice: null });
    try {
      const settled = await apiSend<RecoveryOffer>('POST', `/api/offers/${encodeURIComponent(offer.offerId)}/answer`, {
        tableId,
        visitId,
        choice,
        ...(itemId ? { itemId } : {}),
      });
      this.set({ sending: null, offers: isOffer(settled) ? upsertOffer(this.state.offers, settled) : this.state.offers, focusId: null });
    } catch (error) {
      const failure = error instanceof ApiError ? error : null;
      const details = failure?.details ?? {};
      if (failure?.code === 'OFFER_SETTLED' && isOffer(details.offer)) {
        const settled = details.offer;
        this.set({
          sending: null,
          focusId: null,
          offers: upsertOffer(this.state.offers, settled),
          notice: { offerId: settled.offerId, title: ALREADY_CHOSE, text: settledText(settled), tone: 'info' },
        });
        return;
      }
      const refused = failure && itemId && (failure.code === 'ITEM_SOLD_OUT' || (failure.code === 'VALIDATION_FAILED' && details.reason === 'dearer'));
      const dropped = refused ? { ...this.state.dropped, [offer.offerId]: [...(this.state.dropped[offer.offerId] ?? []), itemId] } : this.state.dropped;
      if (!failure) console.error('The answer could not be sent:', error);
      this.set({
        sending: null,
        dropped,
        notice: { offerId: offer.offerId, title: "That didn't work", text: failure?.message ?? 'Something went wrong. Please try again.', tone: 'error' },
      });
    }
  }
}

const stores = new Map<number, TableOffersStore>();

/** The one store per table on this page (the sheet, the fold bar and My orders share it). */
export function tableOffersStore(tableId: number): TableOffersStore {
  let store = stores.get(tableId);
  if (!store) {
    store = new TableOffersStore(tableId);
    stores.set(tableId, store);
  }
  return store;
}
