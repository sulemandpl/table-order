// U8 test fixtures: orders placed through Ordering's service (never written to the database directly), offers
// stored through Recovery's repository, and the Recovery service of a test app.
import type { CreatedApp } from '../../server/app.ts';
import type { Order, ServerContext } from '../../server/context.ts';
import { insertOffer, type Alternative, type NewOffer, type OfferKind } from '../../server/components/recovery/repository.ts';
import type { RecoveryService } from '../../server/components/recovery/service.ts';
import { placeV2, type V2Line } from '../u5-foundation/fixtures.ts';

export { appErrorOf, eventTypes, placeV2, storedEvents, useFreshApp } from '../u5-foundation/fixtures.ts';
export type { V2Line };

export const recoveryOf = (created: CreatedApp | ServerContext): RecoveryService => {
  const ctx = 'ctx' in created ? created.ctx : created;
  return ctx.services.recovery as unknown as RecoveryService;
};

let offerCounter = 0;

/** Stores an open offer for the first line of `order` (or the line given), as markDish would. */
export function storeOffer(
  ctx: ServerContext,
  order: Order,
  overrides: Partial<NewOffer> & { lineIndex?: number; kind?: OfferKind; alternatives?: Alternative[] } = {},
): string {
  offerCounter += 1;
  const line = order.lines[overrides.lineIndex ?? 0];
  const markedAt = overrides.markedAt ?? new Date(Date.now() + offerCounter).toISOString();
  const offer: NewOffer = {
    offerId: `offer-${process.pid}-${offerCounter}`,
    tableId: order.tableId,
    visitId: order.visitId,
    number: order.number,
    lineId: line.lineId,
    itemId: line.itemId,
    itemName: line.itemName,
    quantity: line.quantity,
    kind: 'unavailable',
    alternatives: [],
    categoryId: 'mains',
    options: line.options.map((option) => option.choiceName),
    unitPriceCents: line.unitPriceCents,
    expiresAt: new Date(Date.parse(markedAt) + 5 * 60_000).toISOString(),
    ...overrides,
    markedAt,
  };
  ctx.withWriteTransaction((tx) => insertOffer(tx, offer));
  return offer.offerId;
}

/** A diner order on a table, joining its open visit when it has one. */
export function placeOn(ctx: ServerContext, tableId: number, lines: V2Line[]): Order {
  const visitId = ctx.withReadTransaction((tx) => ctx.services.tables.getCurrentVisitId(tx, tableId));
  return placeV2(ctx, tableId, lines, visitId);
}

/** Moves an order forward through Ordering's own route rules (Pending -> Preparing -> Completed). */
export function orderStatus(ctx: ServerContext, number: number): string {
  return ctx.withReadTransaction((tx) => tx.get<{ status: string }>('SELECT status FROM orders WHERE number = ?', number)!.status);
}
