// Menu storage: categories and items (v1), plus v2's dish facts, option groups and choices, and the special
// dishes (C9; BR1.1 to BR1.3 of v1; BR2.3, BR6.2). Only the sold-out mark changes after the data step.
import type { Database, Tx } from '../../db.ts';
import type { ItemFacts, MenuItem, MenuItemV2, OptionGroupView } from '../../context.ts';
import { SEED_CATEGORIES, SEED_ITEMS } from './seed.ts';
import { DISH_FACTS, SPECIAL_DISHES, allergenText, parseAllergens, type DishFact } from './dishFacts.ts';

export interface CategoryWithItems {
  id: string;
  name: string;
  position: number;
  items: MenuItemV2[];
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

interface ItemRowV2 extends ItemRow {
  allergens: string;
  prep_minutes: number;
  is_special: number;
}

/** BR6.2: the running special of a dish, as Specials answers it. */
export type RunningFor = (itemId: string) => { runId: string; endsAt: string; left: number } | null;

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

// ---------------- v2 data step menu:1 (BR2.2, BR2.3) ----------------

function hasColumn(tx: Tx, table: string, column: string): boolean {
  return tx.all<{ name: string }>(`SELECT name FROM pragma_table_info('${table}')`).some((row) => row.name === column);
}

function addGroups(tx: Tx, dish: DishFact): void {
  const existing = tx.get<{ n: number }>('SELECT COUNT(*) AS n FROM option_groups WHERE menu_item_id = ?', dish.itemId);
  if ((existing?.n ?? 0) > 0) return;
  dish.groups.forEach((group, groupIndex) => {
    tx.run(
      'INSERT INTO option_groups (menu_item_id, group_key, name, kind, position) VALUES (?, ?, ?, ?, ?)',
      dish.itemId,
      group.key,
      group.name,
      group.kind,
      groupIndex + 1,
    );
    group.choices.forEach((choice, choiceIndex) => {
      tx.run(
        'INSERT INTO option_choices (menu_item_id, group_key, choice_id, name, price_cents, position) VALUES (?, ?, ?, ?, ?, ?)',
        dish.itemId,
        group.key,
        choice.choiceId,
        choice.name,
        choice.priceCents,
        choiceIndex + 1,
      );
    });
  });
}

/**
 * menu:1 - adds the dish columns with defaults, creates the option tables, fills v1's 12 dishes' facts and
 * options, and adds the three special dishes, hidden. Only adds: no v1 row is deleted or renamed (BR2.2).
 */
export function menuStep1(tx: Tx): void {
  if (!hasColumn(tx, 'items', 'allergens')) tx.run("ALTER TABLE items ADD COLUMN allergens TEXT NOT NULL DEFAULT ''");
  if (!hasColumn(tx, 'items', 'prep_minutes')) {
    tx.run('ALTER TABLE items ADD COLUMN prep_minutes INTEGER NOT NULL DEFAULT 10 CHECK (prep_minutes BETWEEN 1 AND 120)');
  }
  if (!hasColumn(tx, 'items', 'is_special')) {
    tx.run('ALTER TABLE items ADD COLUMN is_special INTEGER NOT NULL DEFAULT 0 CHECK (is_special IN (0, 1))');
  }
  tx.run(`CREATE TABLE IF NOT EXISTS option_groups (
      menu_item_id TEXT NOT NULL REFERENCES items(id),
      group_key TEXT NOT NULL CHECK (group_key IN ('spice', 'size', 'extras')),
      name TEXT NOT NULL,
      kind TEXT NOT NULL CHECK (kind IN ('one', 'several')),
      position INTEGER NOT NULL CHECK (position >= 1),
      PRIMARY KEY (menu_item_id, group_key)
    ) STRICT`);
  tx.run(`CREATE TABLE IF NOT EXISTS option_choices (
      menu_item_id TEXT NOT NULL,
      group_key TEXT NOT NULL,
      choice_id TEXT NOT NULL,
      name TEXT NOT NULL,
      price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
      position INTEGER NOT NULL CHECK (position >= 1),
      PRIMARY KEY (menu_item_id, choice_id),
      FOREIGN KEY (menu_item_id, group_key) REFERENCES option_groups(menu_item_id, group_key)
    ) STRICT`);

  for (const dish of DISH_FACTS) {
    const { changes } = tx.run(
      'UPDATE items SET allergens = ?, prep_minutes = ? WHERE id = ?',
      allergenText(dish.allergens),
      dish.prepMinutes,
      dish.itemId,
    );
    if (changes > 0) addGroups(tx, dish);
  }

  for (const dish of SPECIAL_DISHES) {
    if (tx.get('SELECT id FROM items WHERE id = ?', dish.itemId)) continue;
    const next = tx.get<{ position: number }>(
      'SELECT COALESCE(MAX(position), 0) + 1 AS position FROM items WHERE category_id = ?',
      dish.categoryId,
    )!;
    tx.run(
      `INSERT INTO items (id, category_id, name, description, price_cents, image, sold_out, position, allergens, prep_minutes, is_special)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, 1)`,
      dish.itemId,
      dish.categoryId,
      dish.name,
      dish.description,
      dish.priceCents,
      dish.image,
      next.position,
      allergenText(dish.allergens),
      dish.prepMinutes,
    );
    addGroups(tx, dish);
  }
}

// ---------------- reads ----------------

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
const ITEM_COLUMNS_V2 = `${ITEM_COLUMNS}, allergens, prep_minutes, is_special`;

/** Each dish's option groups with their choices, in menu order (BR3.8). */
export function groupsFor(tx: Tx, itemIds: string[]): Map<string, OptionGroupView[]> {
  const result = new Map<string, OptionGroupView[]>();
  if (itemIds.length === 0) return result;
  const placeholders = itemIds.map(() => '?').join(', ');
  const groups = tx.all<{ menu_item_id: string; group_key: string; name: string; kind: 'one' | 'several' }>(
    `SELECT menu_item_id, group_key, name, kind FROM option_groups WHERE menu_item_id IN (${placeholders}) ORDER BY menu_item_id, position`,
    ...itemIds,
  );
  const choices = tx.all<{ menu_item_id: string; group_key: string; choice_id: string; name: string; price_cents: number }>(
    `SELECT menu_item_id, group_key, choice_id, name, price_cents FROM option_choices
     WHERE menu_item_id IN (${placeholders}) ORDER BY menu_item_id, group_key, position`,
    ...itemIds,
  );
  for (const group of groups) {
    const list = result.get(group.menu_item_id) ?? [];
    list.push({
      optionGroupId: group.group_key,
      name: group.name,
      kind: group.kind,
      choices: choices
        .filter((choice) => choice.menu_item_id === group.menu_item_id && choice.group_key === group.group_key)
        .map((choice) => ({ choiceId: choice.choice_id, name: choice.name, priceCents: choice.price_cents })),
    });
    result.set(group.menu_item_id, list);
  }
  return result;
}

function toItemV2(row: ItemRowV2, groups: Map<string, OptionGroupView[]>, runningFor: RunningFor): MenuItemV2 {
  return {
    ...toItem(row),
    allergens: parseAllergens(row.allergens),
    prepMinutes: row.prep_minutes,
    optionGroups: groups.get(row.id) ?? [],
    isSpecial: row.is_special === 1,
    special: row.is_special === 1 ? runningFor(row.id) : null,
  };
}

/** C9, BR6.2: every dish with its facts; a special dish only while its special runs. */
export function listMenu(tx: Tx, runningFor: RunningFor = () => null): CategoryWithItems[] {
  const categories = tx.all<{ id: string; name: string; position: number }>(
    'SELECT id, name, position FROM categories ORDER BY position',
  );
  const rows = tx.all<ItemRowV2>(
    `SELECT ${ITEM_COLUMNS_V2.split(', ').map((column) => `items.${column}`).join(', ')} FROM items
     JOIN categories ON categories.id = items.category_id
     ORDER BY categories.position, items.position`,
  );
  const groups = groupsFor(
    tx,
    rows.map((row) => row.id),
  );
  const items = rows
    .map((row) => toItemV2(row, groups, runningFor))
    .filter((item) => !item.isSpecial || item.special !== null);
  return categories.map((category) => ({
    ...category,
    items: items.filter((item) => item.categoryId === category.id),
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

/** C9: one dish with its facts, special dishes included (shown or not). */
export function getMenuItemV2(tx: Tx, itemId: string, runningFor: RunningFor = () => null): MenuItemV2 | null {
  const row = tx.get<ItemRowV2>(`SELECT ${ITEM_COLUMNS_V2} FROM items WHERE id = ?`, itemId);
  return row ? toItemV2(row, groupsFor(tx, [itemId]), runningFor) : null;
}

/** C11: the special dishes, in category then position order. */
export function listSpecialDishes(tx: Tx, runningFor: RunningFor = () => null): MenuItemV2[] {
  const rows = tx.all<ItemRowV2>(
    `SELECT ${ITEM_COLUMNS_V2.split(', ').map((column) => `items.${column}`).join(', ')} FROM items
     JOIN categories ON categories.id = items.category_id
     WHERE items.is_special = 1 ORDER BY categories.position, items.position`,
  );
  const groups = groupsFor(
    tx,
    rows.map((row) => row.id),
  );
  return rows.map((row) => toItemV2(row, groups, runningFor));
}

/** C14 getItemFacts (BR8.5): special dishes included; unknown ids are left out. */
export function getItemFacts(tx: Tx, itemIds: string[]): ItemFacts[] {
  if (itemIds.length === 0) return [];
  const unique = [...new Set(itemIds)];
  const placeholders = unique.map(() => '?').join(', ');
  const rows = tx.all<ItemRowV2>(`SELECT ${ITEM_COLUMNS_V2} FROM items WHERE id IN (${placeholders})`, ...unique);
  const groups = groupsFor(tx, unique);
  const byId = new Map(rows.map((row) => [row.id, row]));
  return unique
    .map((id) => byId.get(id))
    .filter((row): row is ItemRowV2 => !!row)
    .map((row) => ({
      itemId: row.id,
      categoryId: row.category_id,
      name: row.name,
      allergens: parseAllergens(row.allergens),
      prepMinutes: row.prep_minutes,
      optionGroups: groups.get(row.id) ?? [],
      priceCents: row.price_cents,
      soldOut: row.sold_out === 1,
      isSpecial: row.is_special === 1,
    }));
}

/** Stores the mark; answers whether it changed. */
export function setSoldOut(tx: Tx, itemId: string, soldOut: boolean): boolean {
  const { changes } = tx.run('UPDATE items SET sold_out = ? WHERE id = ? AND sold_out <> ?', soldOut ? 1 : 0, itemId, soldOut ? 1 : 0);
  return changes > 0;
}
