// Ratings rules (U9; W1, W2; BR27.1 to BR27.3, BR28.1, BR28.2): the dishes a phone can rate on a closed visit,
// saving or replacing a rating, and today's counts with the best and worst. Tables, Billing and Menu are read only
// through their services (C14); every function that takes a Tx runs inside the caller's transaction.
import type { ItemFacts, ServerContext, Tx } from '../../context.ts';
import { AppError, validationFailed } from '../../errors.ts';
import { isPlainObject } from '../../validation.ts';
import type { VisitBill } from '../billing/visitBill.ts';
import { localDate, now, today } from '../sales-report/localDay.ts';
import { rank, type DishCounts, type DishScore } from './ranking.ts';
import { SMILEYS, countsForDate, hasRated, phoneCount, phoneRatings, saveRating, type Smiley } from './repository.ts';

/** BR27.3: a visit takes ratings from at most 12 different phone ids. */
export const MAX_PHONES_PER_VISIT = 12;
const PHONE_ID = /^[A-Za-z0-9_-]{8,64}$/;

/** entities: DishToRate. */
export interface DishToRate {
  itemId: string;
  name: string;
  rating: Smiley | null;
}

/** C17 GET /api/ratings/today. */
export interface TodayRatings {
  date: string;
  dishes: DishScore[];
  best: DishScore[];
  worst: DishScore[];
  enoughRatings: boolean;
}

/** The read answers Ratings uses: Tables' and Billing's are U9's own C14 additions. */
interface Reads {
  isVisitOpen(tx: Tx, tableId: number, visitId: string): boolean;
  isLatestVisit(tx: Tx, tableId: number, visitId: string): boolean;
  getVisitBill(tx: Tx, visitId: string): VisitBill;
  getItemFacts(tx: Tx, itemIds: string[]): ItemFacts[];
}

export function ratingNotAllowed(message: string, details?: Record<string, unknown>): AppError {
  return new AppError('RATING_NOT_ALLOWED', message, 409, details);
}

/** BR27.3: phoneId is 8 to 64 characters from [A-Za-z0-9_-]. */
export function readPhoneId(raw: unknown): string {
  if (typeof raw !== 'string' || !PHONE_ID.test(raw)) {
    throw validationFailed('phoneId must be 8 to 64 letters, digits, "-" or "_".', { field: 'phoneId', min: 8, max: 64 });
  }
  return raw;
}

/** BR27.3: { phoneId, rating } with rating happy, neutral or unhappy. */
export function readRatingBody(body: unknown): { phoneId: string; rating: Smiley } {
  if (!isPlainObject(body)) throw validationFailed('The rating must be a JSON object with phoneId and rating.');
  const phoneId = readPhoneId(body.phoneId);
  if (typeof body.rating !== 'string' || !(SMILEYS as readonly string[]).includes(body.rating)) {
    throw validationFailed('rating must be happy, neutral or unhappy.', { field: 'rating', allowed: [...SMILEYS] });
  }
  return { phoneId, rating: body.rating as Smiley };
}

export function createRatingsService(ctx: ServerContext) {
  const reads = (): Reads => {
    const tables = ctx.services.tables as unknown as Pick<Reads, 'isVisitOpen' | 'isLatestVisit'>;
    const billing = ctx.services.billing as unknown as Pick<Reads, 'getVisitBill'>;
    return {
      isVisitOpen: (tx, tableId, visitId) => tables.isVisitOpen(tx, tableId, visitId),
      isLatestVisit: (tx, tableId, visitId) => tables.isLatestVisit(tx, tableId, visitId),
      getVisitBill: (tx, visitId) => billing.getVisitBill(tx, visitId),
      getItemFacts: (tx, itemIds) => ctx.services.menu.getItemFacts(tx, itemIds),
    };
  };

  /** BR27.1: only the table's latest visit, closed, from that table. */
  function checkAllowed(tx: Tx, tableId: number, visitId: string): void {
    const r = reads();
    if (!r.isLatestVisit(tx, tableId, visitId)) {
      throw ratingNotAllowed('Rating has ended for this visit: the table has moved on.');
    }
    if (r.isVisitOpen(tx, tableId, visitId)) {
      throw ratingNotAllowed('Dishes can be rated once the table is closed.');
    }
  }

  /** BR27.2: one row per dish on the bill (active and changed lines of orders not cancelled), in bill order. */
  function dishesOf(tx: Tx, visitId: string): Array<{ itemId: string; name: string }> {
    const r = reads();
    const firstNames = new Map<string, string>();
    for (const line of r.getVisitBill(tx, visitId).lines) {
      if (!firstNames.has(line.itemId)) firstNames.set(line.itemId, line.itemName);
    }
    const menuNames = new Map(r.getItemFacts(tx, [...firstNames.keys()]).map((fact) => [fact.itemId, fact.name]));
    return [...firstNames].map(([itemId, itemName]) => ({ itemId, name: menuNames.get(itemId) ?? itemName }));
  }

  /** C17 GET: the dishes to rate on this closed visit, with this phone's ratings. */
  function listForPhone(tx: Tx, tableId: number, visitId: string, rawPhoneId: unknown): { dishes: DishToRate[] } {
    checkAllowed(tx, tableId, visitId);
    const phoneId = readPhoneId(rawPhoneId);
    const mine = phoneRatings(tx, visitId, phoneId);
    return { dishes: dishesOf(tx, visitId).map((dish) => ({ ...dish, rating: mine.get(dish.itemId) ?? null })) };
  }

  /** C17 PUT (BR27.3): rate a dish of the visit, or replace this phone's earlier rating; publishes ratings.saved. */
  function rate(tx: Tx, tableId: number, visitId: string, itemId: string, body: unknown): { itemId: string; rating: Smiley; savedAt: string; date: string } {
    checkAllowed(tx, tableId, visitId);
    const { phoneId, rating } = readRatingBody(body);
    if (!dishesOf(tx, visitId).some((dish) => dish.itemId === itemId)) {
      throw ratingNotAllowed("This dish wasn't on your table's bill.", { itemId });
    }
    // Safe without a lock: this runs inside SQLite's write transaction, which lets one writer in at a time.
    if (!hasRated(tx, visitId, phoneId) && phoneCount(tx, visitId) >= MAX_PHONES_PER_VISIT) {
      throw ratingNotAllowed('This visit has already been rated from as many phones as it takes.', { reason: 'too-many-phones' });
    }
    const savedAt = now();
    const date = localDate(savedAt);
    saveRating(tx, { visitId, tableId, itemId, phoneId, rating, savedAt: savedAt.toISOString(), savedDate: date });
    ctx.services.liveUpdates.publish(tx, { type: 'ratings.saved', tableId: null, data: { itemId, date }, staffOnly: true });
    return { itemId, rating, savedAt: savedAt.toISOString(), date };
  }

  /** C17 GET /api/ratings/today (BR28.1, BR28.2). */
  function todayRatings(tx: Tx): TodayRatings {
    const date = today();
    const rows = countsForDate(tx, date);
    const names = new Map(reads().getItemFacts(tx, rows.map((row) => row.itemId)).map((fact) => [fact.itemId, fact.name]));
    const counts: DishCounts[] = rows.map((row) => ({ ...row, name: names.get(row.itemId) ?? row.itemId }));
    return { date, ...rank(counts) };
  }

  return { listForPhone, rate, today: todayRatings };
}

export type RatingsService = ReturnType<typeof createRatingsService>;
