// Recovery storage (U8, new): the recovery_offers table, created by the data step recovery:1, and its reads and
// writes (entities.md RecoveryOffer; C14 dataSteps; BR21.1, BR21.2, BR23.1 to BR23.5, BR26.1).
// The step only adds a new table and its indexes: no v1 or U5 table or row is touched.
import type { Tx } from '../../db.ts';

export type OfferKind = 'unavailable' | 'delayed';
export type OfferStatus = 'open' | 'swapped' | 'removed' | 'kept' | 'closed';
export type SettledBy = 'diner' | 'timeout' | 'order-finished';

export const OFFER_KINDS: readonly OfferKind[] = ['unavailable', 'delayed'];

/** One alternative, worked out once at the mark (BR22.1; C16 RecoveryOffer.alternatives). */
export interface Alternative {
  itemId: string;
  name: string;
  prepMinutes: number;
  unitPriceCents: number;
  allergens: string[];
  carriedChoiceIds: string[];
  /** Additive to C16: the choice names the swapped line would get (carried and defaults), for "Chicken Burger · Medium". */
  options: string[];
  /** Additive to C16: the dish's picture (the menu's emoji). */
  image: string;
}

/** C16 RecoveryOffer, as every route and event sends it. */
export interface RecoveryOffer {
  offerId: string;
  tableId: number;
  visitId: string;
  number: number;
  lineId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  kind: OfferKind;
  markedAt: string;
  expiresAt: string;
  alternatives: Alternative[];
  status: OfferStatus;
  settledBy: SettledBy | null;
  settledAt: string | null;
  chosenItemId: string | null;
  /** Additive to C16: the marked dish's category, for "No other main is as quick…". */
  categoryId: string;
  /** Additive to C16: the line's chosen option names, for "Mushroom Risotto · Medium". */
  options: string[];
  /** Additive to C16: the line's unit price, for "$0.50 less". */
  unitPriceCents: number;
}

export interface OfferRow {
  offer_id: string;
  table_id: number;
  visit_id: string;
  order_number: number;
  line_id: string;
  item_id: string;
  item_name: string;
  quantity: number;
  kind: OfferKind;
  status: OfferStatus;
  settled_by: SettledBy | null;
  settled_at: string | null;
  chosen_item_id: string | null;
  alternatives: string;
  category_id: string;
  line_options: string;
  unit_price_cents: number;
  marked_at: string;
  expires_at: string;
}

/**
 * recovery:1 (BR21.1, BR26.1): the one new table, with an index for the settle check (status, expires_at), one
 * for the diner read (table_id, visit_id), and a partial unique index so a line has at most one open offer.
 * Idempotent, so re-running it changes nothing.
 */
export function recoveryStep1(tx: Tx): void {
  tx.run(`CREATE TABLE IF NOT EXISTS recovery_offers (
      offer_id TEXT PRIMARY KEY,
      table_id INTEGER NOT NULL CHECK (table_id BETWEEN 1 AND 10),
      visit_id TEXT NOT NULL REFERENCES visits(id),
      order_number INTEGER NOT NULL REFERENCES orders(number),
      line_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      item_name TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity >= 1),
      kind TEXT NOT NULL CHECK (kind IN ('unavailable', 'delayed')),
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'swapped', 'removed', 'kept', 'closed')),
      settled_by TEXT CHECK (settled_by IS NULL OR settled_by IN ('diner', 'timeout', 'order-finished')),
      settled_at TEXT,
      chosen_item_id TEXT,
      alternatives TEXT NOT NULL DEFAULT '[]',
      category_id TEXT NOT NULL DEFAULT '',
      line_options TEXT NOT NULL DEFAULT '[]',
      unit_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (unit_price_cents >= 0),
      marked_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      CHECK ((status = 'open') = (settled_by IS NULL AND settled_at IS NULL))
    ) STRICT`);
  tx.run('CREATE INDEX IF NOT EXISTS recovery_offers_due ON recovery_offers(status, expires_at)');
  tx.run('CREATE INDEX IF NOT EXISTS recovery_offers_by_visit ON recovery_offers(table_id, visit_id)');
  tx.run("CREATE UNIQUE INDEX IF NOT EXISTS recovery_offers_one_open ON recovery_offers(line_id) WHERE status = 'open'");
}

const COLUMNS = `offer_id, table_id, visit_id, order_number, line_id, item_id, item_name, quantity, kind, status, settled_by,
  settled_at, chosen_item_id, alternatives, category_id, line_options, unit_price_cents, marked_at, expires_at`;

function parseList<T>(text: string, offerId: string, field: string): T[] {
  try {
    const value: unknown = JSON.parse(text);
    if (Array.isArray(value)) return value as T[];
  } catch (error) {
    console.error(`Recovery offer ${offerId} has unreadable ${field}:`, error instanceof Error ? error.message : error);
    return [];
  }
  console.error(`Recovery offer ${offerId} has ${field} that is not a list.`);
  return [];
}

export function toOffer(row: OfferRow): RecoveryOffer {
  return {
    offerId: row.offer_id,
    tableId: row.table_id,
    visitId: row.visit_id,
    number: row.order_number,
    lineId: row.line_id,
    itemId: row.item_id,
    itemName: row.item_name,
    quantity: row.quantity,
    kind: row.kind,
    markedAt: row.marked_at,
    expiresAt: row.expires_at,
    alternatives: parseList<Alternative>(row.alternatives, row.offer_id, 'alternatives'),
    status: row.status,
    settledBy: row.settled_by,
    settledAt: row.settled_at,
    chosenItemId: row.chosen_item_id,
    categoryId: row.category_id,
    options: parseList<string>(row.line_options, row.offer_id, 'line options'),
    unitPriceCents: row.unit_price_cents,
  };
}

export interface NewOffer {
  offerId: string;
  tableId: number;
  visitId: string;
  number: number;
  lineId: string;
  itemId: string;
  itemName: string;
  quantity: number;
  kind: OfferKind;
  alternatives: Alternative[];
  categoryId: string;
  options: string[];
  unitPriceCents: number;
  markedAt: string;
  expiresAt: string;
}

export function insertOffer(tx: Tx, offer: NewOffer): void {
  tx.run(
    `INSERT INTO recovery_offers (offer_id, table_id, visit_id, order_number, line_id, item_id, item_name, quantity, kind,
       status, alternatives, category_id, line_options, unit_price_cents, marked_at, expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, ?)`,
    offer.offerId,
    offer.tableId,
    offer.visitId,
    offer.number,
    offer.lineId,
    offer.itemId,
    offer.itemName,
    offer.quantity,
    offer.kind,
    JSON.stringify(offer.alternatives),
    offer.categoryId,
    JSON.stringify(offer.options),
    offer.unitPriceCents,
    offer.markedAt,
    offer.expiresAt,
  );
}

export function getOfferRow(tx: Tx, offerId: string): OfferRow | undefined {
  return tx.get<OfferRow>(`SELECT ${COLUMNS} FROM recovery_offers WHERE offer_id = ?`, offerId);
}

export function getOffer(tx: Tx, offerId: string): RecoveryOffer | null {
  const row = getOfferRow(tx, offerId);
  return row ? toOffer(row) : null;
}

/** The open offer of a line, if any (at most one, by the partial unique index). */
export function openOfferForLine(tx: Tx, lineId: string): RecoveryOffer | null {
  const row = tx.get<OfferRow>(`SELECT ${COLUMNS} FROM recovery_offers WHERE line_id = ? AND status = 'open'`, lineId);
  return row ? toOffer(row) : null;
}

/** BR23.5: every offer of a table's visit, open or settled, by markedAt. */
export function listVisitOffers(tx: Tx, tableId: number, visitId: string): RecoveryOffer[] {
  return tx
    .all<OfferRow>(`SELECT ${COLUMNS} FROM recovery_offers WHERE table_id = ? AND visit_id = ? ORDER BY marked_at, offer_id`, tableId, visitId)
    .map(toOffer);
}

/** BR24.3: every open offer, soonest first (the kitchen board's list). */
export function listOpenOffers(tx: Tx): RecoveryOffer[] {
  return tx.all<OfferRow>(`SELECT ${COLUMNS} FROM recovery_offers WHERE status = 'open' ORDER BY expires_at, offer_id`).map(toOffer);
}

/** BR23.4: the open offers of one order. */
export function listOpenOffersForOrder(tx: Tx, number: number): RecoveryOffer[] {
  return tx
    .all<OfferRow>(`SELECT ${COLUMNS} FROM recovery_offers WHERE order_number = ? AND status = 'open' ORDER BY expires_at, offer_id`, number)
    .map(toOffer);
}

/** BR23.3: the ids of the open offers whose 5 minutes have passed at `nowIso`, soonest first. */
export function listOverdueOfferIds(tx: Tx, nowIso: string): string[] {
  return tx
    .all<{ offer_id: string }>(
      "SELECT offer_id FROM recovery_offers WHERE status = 'open' AND expires_at <= ? ORDER BY expires_at, offer_id",
      nowIso,
    )
    .map((row) => row.offer_id);
}

/**
 * BR23.1 to BR23.4: settles an offer only while it is still open (the state guard), so the first answer, the
 * timeout or the order finishing wins and nothing settles twice. Answers whether it settled.
 */
export function settleOffer(
  tx: Tx,
  offerId: string,
  settlement: { status: Exclude<OfferStatus, 'open'>; by: SettledBy; at: string; chosenItemId?: string | null },
): boolean {
  const { changes } = tx.run(
    "UPDATE recovery_offers SET status = ?, settled_by = ?, settled_at = ?, chosen_item_id = ? WHERE offer_id = ? AND status = 'open'",
    settlement.status,
    settlement.by,
    settlement.at,
    settlement.chosenItemId ?? null,
    offerId,
  );
  return changes > 0;
}

/**
 * BR21.1: an open delayed offer becomes an unavailable one in place: same offerId, kind unavailable, markedAt
 * now, a fresh 5 minutes and alternatives worked out again. Answers whether it changed (only an open delayed one).
 */
export function upgradeToUnavailable(
  tx: Tx,
  offerId: string,
  change: { markedAt: string; expiresAt: string; alternatives: Alternative[] },
): boolean {
  const { changes } = tx.run(
    `UPDATE recovery_offers SET kind = 'unavailable', marked_at = ?, expires_at = ?, alternatives = ?
     WHERE offer_id = ? AND status = 'open' AND kind = 'delayed'`,
    change.markedAt,
    change.expiresAt,
    JSON.stringify(change.alternatives),
    offerId,
  );
  return changes > 0;
}
