// Menu's category read for Recovery (U8; C14 addition; BR21.4): the ids of the dishes in a dish's category, in
// menu order, so Recovery never reads Menu's tables itself. Sold-out and special dishes are included; the caller
// filters them with getItemFacts.
import type { Tx } from '../../db.ts';

/** The ids in the category of `itemId`, in menu order (the dish itself included); [] for an unknown dish. */
export function listCategoryItemIds(tx: Tx, itemId: string): string[] {
  const dish = tx.get<{ category_id: string }>('SELECT category_id FROM items WHERE id = ?', itemId);
  if (!dish) return [];
  return tx
    .all<{ id: string }>('SELECT id FROM items WHERE category_id = ? ORDER BY position, id', dish.category_id)
    .map((row) => row.id);
}
