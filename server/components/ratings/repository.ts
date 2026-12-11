// Ratings storage (U9, new): the dish_ratings table, created by the data step ratings:1, and its reads and writes
// (entities.md DishRating; C14 dataSteps; BR27.3, BR28.1, BR31.1). The step only adds a new table and its index:
// no v1, U5 or U8 table or row is touched.
import type { Tx } from '../../db.ts';

export type Smiley = 'happy' | 'neutral' | 'unhappy';
export const SMILEYS: readonly Smiley[] = ['happy', 'neutral', 'unhappy'];

/** One phone's smiley for one dish of one closed visit (entities: DishRating). */
export interface DishRating {
  visitId: string;
  tableId: number;
  itemId: string;
  phoneId: string;
  rating: Smiley;
  savedAt: string;
  savedDate: string;
}

/** Counts of one dish's ratings on one day (before names and scores are added). */
export interface DishCountRow {
  itemId: string;
  happy: number;
  neutral: number;
  unhappy: number;
}

/**
 * ratings:1 (BR27.3, BR31.1): the one new table, keyed by (visit, dish, phone) so a later tap replaces the rating,
 * with an index on saved_date for today's counts (BR28.1). Idempotent, so re-running it changes nothing.
 */
export function createRatingsTables(tx: Tx): void {
  tx.run(`CREATE TABLE IF NOT EXISTS dish_ratings (
      visit_id TEXT NOT NULL REFERENCES visits(id),
      table_id INTEGER NOT NULL CHECK (table_id >= 1),
      item_id TEXT NOT NULL,
      phone_id TEXT NOT NULL CHECK (length(phone_id) BETWEEN 8 AND 64),
      rating TEXT NOT NULL CHECK (rating IN ('happy', 'neutral', 'unhappy')),
      saved_at TEXT NOT NULL,
      saved_date TEXT NOT NULL,
      PRIMARY KEY (visit_id, item_id, phone_id)
    ) STRICT`);
  tx.run('CREATE INDEX IF NOT EXISTS dish_ratings_by_date ON dish_ratings(saved_date, item_id)');
}

/** BR27.3: saves the rating, or replaces this phone's earlier one for the dish with its new savedAt and savedDate. */
export function saveRating(tx: Tx, rating: DishRating): void {
  tx.run(
    `INSERT INTO dish_ratings (visit_id, table_id, item_id, phone_id, rating, saved_at, saved_date)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (visit_id, item_id, phone_id)
     DO UPDATE SET rating = excluded.rating, saved_at = excluded.saved_at, saved_date = excluded.saved_date`,
    rating.visitId,
    rating.tableId,
    rating.itemId,
    rating.phoneId,
    rating.rating,
    rating.savedAt,
    rating.savedDate,
  );
}

/** This phone's ratings for a visit, by dish id. */
export function phoneRatings(tx: Tx, visitId: string, phoneId: string): Map<string, Smiley> {
  const rows = tx.all<{ item_id: string; rating: Smiley }>(
    'SELECT item_id, rating FROM dish_ratings WHERE visit_id = ? AND phone_id = ?',
    visitId,
    phoneId,
  );
  return new Map(rows.map((row) => [row.item_id, row.rating]));
}

/** How many different phone ids have rated this visit (BR27.3: at most 12). */
export function phoneCount(tx: Tx, visitId: string): number {
  return tx.get<{ n: number }>('SELECT COUNT(DISTINCT phone_id) AS n FROM dish_ratings WHERE visit_id = ?', visitId)?.n ?? 0;
}

/** Has this phone id already rated anything on the visit? */
export function hasRated(tx: Tx, visitId: string, phoneId: string): boolean {
  return !!tx.get('SELECT 1 AS found FROM dish_ratings WHERE visit_id = ? AND phone_id = ? LIMIT 1', visitId, phoneId);
}

/** BR28.1: the counts per dish of the ratings last saved on `date` (YYYY-MM-DD, local). */
export function countsForDate(tx: Tx, date: string): DishCountRow[] {
  return tx
    .all<{ item_id: string; happy: number; neutral: number; unhappy: number }>(
      `SELECT item_id,
              SUM(CASE WHEN rating = 'happy' THEN 1 ELSE 0 END) AS happy,
              SUM(CASE WHEN rating = 'neutral' THEN 1 ELSE 0 END) AS neutral,
              SUM(CASE WHEN rating = 'unhappy' THEN 1 ELSE 0 END) AS unhappy
       FROM dish_ratings WHERE saved_date = ? GROUP BY item_id ORDER BY item_id`,
      date,
    )
    .map((row) => ({ itemId: row.item_id, happy: Number(row.happy), neutral: Number(row.neutral), unhappy: Number(row.unhappy) }));
}

/** Every stored rating of a visit (tests and diagnostics). */
export function visitRatings(tx: Tx, visitId: string): DishRating[] {
  return tx
    .all<{ visit_id: string; table_id: number; item_id: string; phone_id: string; rating: Smiley; saved_at: string; saved_date: string }>(
      'SELECT * FROM dish_ratings WHERE visit_id = ? ORDER BY item_id, phone_id',
      visitId,
    )
    .map((row) => ({
      visitId: row.visit_id,
      tableId: row.table_id,
      itemId: row.item_id,
      phoneId: row.phone_id,
      rating: row.rating,
      savedAt: row.saved_at,
      savedDate: row.saved_date,
    }));
}
