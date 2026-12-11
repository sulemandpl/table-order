// Recovery rules (U8; W1 to W4; BR21.1 to BR23.6): marking a dish, the diner's answer, the order-finished
// listener and the timeout. Every order change goes through Ordering's swapLine and removeLine (ADR-011); Menu is
// read only through its services (C14). Every function that takes a Tx runs inside the caller's transaction.
import { randomUUID } from 'node:crypto';
import type { ItemFacts, Order, OrderLineView, ServerContext, StatusChange, Tx } from '../../context.ts';
import { AppError, validationFailed } from '../../errors.ts';
import { TABLE_COUNT, isPlainObject } from '../../validation.ts';
import { pickAlternatives } from './alternatives.ts';
import { RecoveryClock } from './clock.ts';
import {
  OFFER_KINDS,
  getOffer,
  insertOffer,
  listOpenOffers,
  listOpenOffersForOrder,
  listOverdueOfferIds,
  listVisitOffers,
  openOfferForLine,
  settleOffer,
  upgradeToUnavailable,
  type Alternative,
  type OfferKind,
  type OfferStatus,
  type RecoveryOffer,
  type SettledBy,
} from './repository.ts';

export type Choice = 'swap' | 'remove' | 'wait';
export const CHOICES: readonly Choice[] = ['swap', 'remove', 'wait'];

/** The Menu services Recovery reads (C14), including U8's own category read. */
interface MenuReads {
  getItemFacts(tx: Tx, itemIds: string[]): ItemFacts[];
  priceWithChoices(tx: Tx, itemId: string, choiceIds: string[] | undefined, options?: { fillMissing?: boolean }): {
    unitPriceCents: number;
    options: Array<{ choiceId: string; groupName: string; choiceName: string; priceCents: number }>;
  };
  setSoldOut(tx: Tx, itemId: string, soldOut: boolean): void;
  getMenuItem(tx: Tx, itemId: string): { image: string } | null;
  listCategoryItemIds(tx: Tx, itemId: string): string[];
}

/** An answer that met a finished order: settled closed in the transaction, answered 409 after it commits. */
export type AnswerResult = { kind: 'settled'; offer: RecoveryOffer } | { kind: 'order-finished'; offer: RecoveryOffer };

export interface RecoveryService {
  clock: RecoveryClock;
  markDish(tx: Tx, body: unknown): { offers: RecoveryOffer[] };
  answer(tx: Tx, offerId: string, body: unknown): AnswerResult;
  listOpen(tx: Tx): RecoveryOffer[];
  listForVisit(tx: Tx, tableId: number, visitId: string): RecoveryOffer[];
  onOrderStatus(tx: Tx, change: StatusChange): void;
  /** BR23.3: settles one overdue offer; throws Ordering's error when the order finished or the line went. */
  timeout(tx: Tx, offerId: string): RecoveryOffer | null;
  /** BR23.3: closes an offer as order-finished (fresh transaction after a STATUS_CONFLICT or LINE_NOT_FOUND). */
  closeFinished(tx: Tx, offerId: string): RecoveryOffer | null;
  overdueIds(tx: Tx): string[];
}

/** Ordering's answers that mean the order finished or the line went (BR23.2, BR23.3): never retried. */
export const FINISHED_CODES = new Set(['STATUS_CONFLICT', 'LINE_NOT_FOUND', 'ORDER_NOT_FOUND']);

export function isOrderFinishedError(error: unknown): error is AppError {
  return error instanceof AppError && FINISHED_CODES.has(error.code);
}

function offerNotFound(): AppError {
  return new AppError('NOT_FOUND', 'We couldn\'t find this offer for your table.', 404);
}

export function offerSettled(offer: RecoveryOffer): AppError {
  return new AppError('OFFER_SETTLED', 'Someone at your table already chose.', 409, { offer });
}

/** C16: { itemId, kind } with kind unavailable or delayed. */
export function readMark(body: unknown): { itemId: string; kind: OfferKind } {
  if (!isPlainObject(body)) throw validationFailed('The mark must be a JSON object.');
  const { itemId, kind } = body;
  if (typeof itemId !== 'string' || itemId === '' || itemId.length > 64) {
    throw validationFailed('itemId must be a dish id.', { field: 'itemId' });
  }
  if (typeof kind !== 'string' || !(OFFER_KINDS as readonly string[]).includes(kind)) {
    throw validationFailed('kind must be unavailable or delayed.', { field: 'kind', allowed: OFFER_KINDS });
  }
  return { itemId, kind: kind as OfferKind };
}

/** C16: { tableId, visitId, choice, itemId? }; itemId is required for a swap. */
export function readAnswer(body: unknown): { tableId: number; visitId: string; choice: Choice; itemId: string | null } {
  if (!isPlainObject(body)) throw validationFailed('The answer must be a JSON object.');
  const { tableId, visitId, choice, itemId } = body;
  if (typeof tableId !== 'number' || !Number.isInteger(tableId) || tableId < 1 || tableId > TABLE_COUNT) {
    throw validationFailed(`tableId must be a whole number from 1 to ${TABLE_COUNT}.`, { field: 'tableId', min: 1, max: TABLE_COUNT });
  }
  if (typeof visitId !== 'string' || visitId === '' || visitId.length > 64) {
    throw validationFailed('visitId must be the visit id.', { field: 'visitId' });
  }
  if (typeof choice !== 'string' || !(CHOICES as readonly string[]).includes(choice)) {
    throw validationFailed('choice must be swap, remove or wait.', { field: 'choice', allowed: CHOICES });
  }
  if (itemId !== undefined && itemId !== null && (typeof itemId !== 'string' || itemId.length > 64)) {
    throw validationFailed('itemId must be a dish id.', { field: 'itemId' });
  }
  if (choice === 'swap' && (typeof itemId !== 'string' || itemId === '')) {
    throw validationFailed('A swap needs the itemId of one of the offered dishes.', { field: 'itemId' });
  }
  return { tableId, visitId, choice: choice as Choice, itemId: typeof itemId === 'string' && itemId !== '' ? itemId : null };
}

export function createRecoveryService(ctx: ServerContext): RecoveryService {
  const clock = new RecoveryClock(ctx.config.enableTestHooks);
  const menu = () => ctx.services.menu as unknown as MenuReads;
  const ordering = () => ctx.services.ordering;
  const publish = (tx: Tx, type: 'recovery.offered' | 'recovery.settled', tableId: number, data: Record<string, unknown>) =>
    ctx.services.liveUpdates.publish(tx, { type, tableId, data });

  /** BR22.1: the alternatives for one line, worked out once at the mark. */
  function alternativesFor(tx: Tx, marked: ItemFacts, line: OrderLineView): Alternative[] {
    const ids = menu().listCategoryItemIds(tx, marked.itemId);
    const candidates = menu().getItemFacts(tx, ids);
    return pickAlternatives({
      marked,
      line: { unitPriceCents: line.unitPriceCents, options: line.options },
      candidates,
      price: (itemId, choiceIds) => menu().priceWithChoices(tx, itemId, choiceIds, { fillMissing: true }),
      imageOf: (itemId) => menu().getMenuItem(tx, itemId)?.image ?? '',
    });
  }

  function publishSettled(tx: Tx, offer: RecoveryOffer): void {
    // C13 { offerId, outcome, by }, plus chosenItemId (additive) so another phone can say what was chosen.
    publish(tx, 'recovery.settled', offer.tableId, {
      offerId: offer.offerId,
      outcome: offer.status,
      by: offer.settledBy,
      chosenItemId: offer.chosenItemId,
    });
  }

  /** Settles and publishes once; answers the settled offer, or null when it was no longer open. */
  function settle(
    tx: Tx,
    offerId: string,
    status: Exclude<OfferStatus, 'open'>,
    by: SettledBy,
    chosenItemId: string | null = null,
  ): RecoveryOffer | null {
    if (!settleOffer(tx, offerId, { status, by, at: clock.nowIso(), chosenItemId })) return null;
    const offer = getOffer(tx, offerId)!;
    publishSettled(tx, offer);
    return offer;
  }

  /** BR21.1 to BR21.3: one write transaction (the caller's). */
  function markDish(tx: Tx, body: unknown): { offers: RecoveryOffer[] } {
    const { itemId, kind } = readMark(body);
    const marked = menu().getItemFacts(tx, [itemId])[0];
    if (!marked) throw new AppError('ITEM_NOT_FOUND', 'This menu item does not exist.', 404, { itemIds: [itemId] });
    if (kind === 'unavailable') menu().setSoldOut(tx, itemId, true);

    const nowMs = clock.nowMs();
    const markedAt = new Date(nowMs).toISOString();
    const expiresAt = clock.expiryFor(nowMs);
    const offers: RecoveryOffer[] = [];
    const orders: Order[] = ordering().listOpenOrdersWithItem(tx, itemId);
    for (const order of orders) {
      // BR23.5: only the table's open visit can answer, so an order left on a closed visit gets no offer.
      if (!ctx.services.tables.isVisitOpen(tx, order.tableId, order.visitId)) continue;
      for (const line of order.lines) {
        if (line.itemId !== itemId || line.state === 'removed') continue;
        const existing = openOfferForLine(tx, line.lineId);
        if (existing) {
          // A repeat changes nothing, except delayed then unavailable, which upgrades the offer in place.
          if (existing.kind === 'delayed' && kind === 'unavailable') {
            upgradeToUnavailable(tx, existing.offerId, { markedAt, expiresAt, alternatives: alternativesFor(tx, marked, line) });
            const upgraded = getOffer(tx, existing.offerId)!;
            publish(tx, 'recovery.offered', upgraded.tableId, { offer: upgraded });
            offers.push(upgraded);
          }
          continue;
        }
        const offerId = randomUUID();
        insertOffer(tx, {
          offerId,
          tableId: order.tableId,
          visitId: order.visitId,
          number: order.number,
          lineId: line.lineId,
          itemId,
          itemName: line.itemName,
          quantity: line.quantity,
          kind,
          alternatives: alternativesFor(tx, marked, line),
          categoryId: marked.categoryId,
          options: line.options.map((option) => option.choiceName),
          unitPriceCents: line.unitPriceCents,
          markedAt,
          expiresAt,
        });
        const offer = getOffer(tx, offerId)!;
        publish(tx, 'recovery.offered', offer.tableId, { offer });
        offers.push(offer);
      }
    }
    return { offers };
  }

  /** BR23.1, BR23.2: one write transaction; the first answer wins. */
  function answer(tx: Tx, offerId: string, body: unknown): AnswerResult {
    const given = readAnswer(body);
    const offer = getOffer(tx, offerId);
    if (!offer || offer.tableId !== given.tableId || offer.visitId !== given.visitId) throw offerNotFound();
    if (!ctx.services.tables.isVisitOpen(tx, given.tableId, given.visitId)) throw offerNotFound();
    if (offer.status !== 'open') throw offerSettled(offer);
    if (given.choice === 'wait' && offer.kind === 'unavailable') {
      throw validationFailed('An unavailable dish cannot be waited for: swap it or remove it.', { field: 'choice' });
    }
    let chosen: Alternative | null = null;
    if (given.choice === 'swap') {
      chosen = offer.alternatives.find((alternative) => alternative.itemId === given.itemId) ?? null;
      if (!chosen) throw validationFailed('That dish is not one of the offered alternatives.', { field: 'itemId' });
    }

    // Settled first, then the order changes, so the status listener never closes this offer (BR23.2).
    const status: Exclude<OfferStatus, 'open'> = given.choice === 'swap' ? 'swapped' : given.choice === 'remove' ? 'removed' : 'kept';
    settleOffer(tx, offerId, { status, by: 'diner', at: clock.nowIso(), chosenItemId: chosen?.itemId ?? null });
    try {
      if (chosen) {
        ordering().swapLine(tx, offer.number, offer.lineId, { itemId: chosen.itemId, choiceIds: chosen.carriedChoiceIds });
      } else if (given.choice === 'remove') {
        ordering().removeLine(tx, offer.number, offer.lineId, offer.kind === 'unavailable' ? 'unavailable' : 'diner');
      }
    } catch (error) {
      if (!isOrderFinishedError(error)) throw error; // ITEM_SOLD_OUT, dearer and the rest roll the whole answer back
      tx.run(
        "UPDATE recovery_offers SET status = 'closed', settled_by = 'order-finished', chosen_item_id = NULL WHERE offer_id = ?",
        offerId,
      );
      const closed = getOffer(tx, offerId)!;
      publishSettled(tx, closed);
      return { kind: 'order-finished', offer: closed };
    }
    const settled = getOffer(tx, offerId)!;
    publishSettled(tx, settled);
    return { kind: 'settled', offer: settled };
  }

  /** BR23.4: an order Completed or Cancelled closes its offers that are still open. */
  function onOrderStatus(tx: Tx, change: StatusChange): void {
    if (change.to !== 'COMPLETED' && change.to !== 'CANCELLED') return;
    for (const offer of listOpenOffersForOrder(tx, change.number)) settle(tx, offer.offerId, 'closed', 'order-finished');
  }

  /** BR23.3: unavailable is removed (reason unavailable); delayed is kept. Ordering's refusal propagates. */
  function timeout(tx: Tx, offerId: string): RecoveryOffer | null {
    const offer = getOffer(tx, offerId);
    if (!offer || offer.status !== 'open' || Date.parse(offer.expiresAt) > clock.nowMs()) return null;
    if (offer.kind === 'delayed') return settle(tx, offerId, 'kept', 'timeout');
    settleOffer(tx, offerId, { status: 'removed', by: 'timeout', at: clock.nowIso() });
    ordering().removeLine(tx, offer.number, offer.lineId, 'unavailable');
    const settled = getOffer(tx, offerId)!;
    publishSettled(tx, settled);
    return settled;
  }

  return {
    clock,
    markDish,
    answer,
    listOpen: (tx) => listOpenOffers(tx),
    listForVisit: (tx, tableId, visitId) => listVisitOffers(tx, tableId, visitId),
    onOrderStatus,
    timeout,
    closeFinished: (tx, offerId) => settle(tx, offerId, 'closed', 'order-finished'),
    overdueIds: (tx) => listOverdueOfferIds(tx, clock.nowIso()),
  };
}
