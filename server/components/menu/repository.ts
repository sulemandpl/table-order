// Menu storage: categories and items. Only the sold-out mark ever changes (BR1.1, BR1.2).
import type { Database, Tx } from '../../db.ts';
import type { MenuItem } from '../../context.ts';
import { SEED_CATEGORIES, SEED_ITEMS } from './seed.ts';

export interface CategoryWithItems {
  id: string;
  name: string;
  position: number;
  items: MenuItem[];
}

interface ItemRow {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price_cents: number;
  image: string;
  sold_out: number;
  position: number;
}

export function createMenuTables(db: Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL CHECK (length(name) <= 40),
      position INTEGER NOT NULL UNIQUE CHECK (position >= 1)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      category_id TEXT NOT NULL REFERENCES categories(id),
      name TEXT NOT NULL CHECK (length(name) <= 60),
      description TEXT NOT NULL CHECK (length(description) <= 200),
      price_cents INTEGER NOT NULL CHECK (price_cents >= 1),
      image TEXT NOT NULL,
      sold_out INTEGER NOT NULL DEFAULT 0 CHECK (sold_out IN (0, 1)),
      position INTEGER NOT NULL CHECK (position >= 1),
      UNIQUE (category_id, position)
    ) STRICT;
  `);
}

export function seedMenu(tx: Tx): void {
  for (const category of SEED_CATEGORIES) {
    tx.run('INSERT INTO categories (id, name, position) VALUES (?, ?, ?)', category.id, category.name, category.position);
  }
  for (const item of SEED_ITEMS) {
    tx.run(
      'INSERT INTO items (id, category_id, name, description, price_cents, image, sold_out, position) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
      item.id,
      item.categoryId,
      item.name,
      item.description,
      item.priceCents,
      item.image,
      item.position,
    );
  }
}

function toItem(row: ItemRow): MenuItem {
  return {
    id: row.id,
    categoryId: row.category_id,
    name: row.name,
    description: row.description,
    priceCents: row.price_cents,
    image: row.image,
    soldOut: row.sold_out === 1,
    position: row.position,
  };
}

const ITEM_COLUMNS = 'id, category_id, name, description, price_cents, image, sold_out, position';

export function listMenu(tx: Tx): CategoryWithItems[] {
  const categories = tx.all<{ id: string; name: string; position: number }>(
    'SELECT id, name, position FROM categories ORDER BY position',
  );
  const items = tx.all<ItemRow>(
    `SELECT items.${ITEM_COLUMNS.split(', ').join(', items.')} FROM items
     JOIN categories ON categories.id = items.category_id
     ORDER BY categories.position, items.position`,
  );
  return categories.map((category) => ({
    ...category,
    items: items.filter((item) => item.category_id === category.id).map(toItem),
  }));
}

export function getItem(tx: Tx, itemId: string): MenuItem | null {
  const row = tx.get<ItemRow>(`SELECT ${ITEM_COLUMNS} FROM items WHERE id = ?`, itemId);
  return row ? toItem(row) : null;
}

export function getItems(tx: Tx, itemIds: string[]): MenuItem[] {
  if (itemIds.length === 0) return [];
  const placeholders = itemIds.map(() => '?').join(', ');
  return tx.all<ItemRow>(`SELECT ${ITEM_COLUMNS} FROM items WHERE id IN (${placeholders})`, ...itemIds).map(toItem);
}

/** Stores the mark; answers whether it changed. */
export function setSoldOut(tx: Tx, itemId: string, soldOut: boolean): boolean {
  const { changes } = tx.run('UPDATE items SET sold_out = ? WHERE id = ? AND sold_out <> ?', soldOut ? 1 : 0, itemId, soldOut ? 1 : 0);
  return changes > 0;
}
