-- A v1 database as signed off (Table Order v1, Units U1 to U4): v1's tables exactly as v1 creates them, v1's seed,
-- and three visits with orders and lines. The U5 upgrade tests build a database from this file, open it with v2
-- and compare every bill with v1's (BR2.4, AC2.1.3). No PIN or secret is stored here.

CREATE TABLE IF NOT EXISTS app_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;

CREATE TABLE tables (
  id INTEGER PRIMARY KEY CHECK (id BETWEEN 1 AND 10),
  label TEXT NOT NULL
) STRICT;
CREATE TABLE visits (
  id TEXT PRIMARY KEY,
  table_id INTEGER NOT NULL REFERENCES tables(id),
  opened_at TEXT NOT NULL,
  closed_at TEXT
) STRICT;
CREATE UNIQUE INDEX visits_one_open_per_table ON visits(table_id) WHERE closed_at IS NULL;
CREATE TRIGGER visits_closed_at_never_changes
  BEFORE UPDATE OF closed_at ON visits
  WHEN OLD.closed_at IS NOT NULL
  BEGIN SELECT RAISE(ABORT, 'closedAt, once set, never changes'); END;

CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (length(name) <= 40),
  position INTEGER NOT NULL UNIQUE CHECK (position >= 1)
) STRICT;
CREATE TABLE items (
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

CREATE TABLE orders (
  number INTEGER PRIMARY KEY CHECK (number >= 1),
  visit_id TEXT NOT NULL REFERENCES visits(id),
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PREPARING', 'COMPLETED', 'CANCELLED')),
  idempotency_key TEXT NOT NULL UNIQUE CHECK (length(idempotency_key) BETWEEN 16 AND 64),
  placed_at TEXT NOT NULL,
  status_changed_at TEXT NOT NULL
) STRICT;
CREATE INDEX orders_by_visit ON orders(visit_id, number);
CREATE TABLE order_lines (
  id INTEGER PRIMARY KEY,
  order_number INTEGER NOT NULL REFERENCES orders(number),
  menu_item_id TEXT NOT NULL REFERENCES items(id),
  item_name TEXT NOT NULL,
  unit_price_cents INTEGER NOT NULL CHECK (unit_price_cents >= 1),
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
  UNIQUE (order_number, menu_item_id)
) STRICT;

CREATE TABLE events (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  stream_id TEXT NOT NULL,
  type TEXT NOT NULL,
  table_id INTEGER REFERENCES tables(id),
  payload TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX events_by_created_at ON events(created_at);

-- v1's seed (10 tables, 4 categories, 12 dishes) and its AppMeta records.
INSERT INTO tables (id, label) VALUES (1, 'Table 1'), (2, 'Table 2'), (3, 'Table 3'), (4, 'Table 4'), (5, 'Table 5'),
  (6, 'Table 6'), (7, 'Table 7'), (8, 'Table 8'), (9, 'Table 9'), (10, 'Table 10');
INSERT INTO categories (id, name, position) VALUES ('starters', 'Starters', 1), ('mains', 'Mains', 2), ('desserts', 'Desserts', 3), ('drinks', 'Drinks', 4);
INSERT INTO items (id, category_id, name, description, price_cents, image, sold_out, position) VALUES
  ('tomato-bruschetta', 'starters', 'Tomato Bruschetta', 'Grilled bread, ripe tomatoes, basil and olive oil.', 650, '🍅', 0, 1),
  ('crispy-calamari', 'starters', 'Crispy Calamari', 'Lightly fried squid with lemon and garlic mayo.', 800, '🦑', 0, 2),
  ('garden-soup', 'starters', 'Garden Soup', 'Seasonal vegetables, slow-cooked, with warm bread.', 550, '🥣', 0, 3),
  ('margherita-pizza', 'mains', 'Margherita Pizza', 'Tomato, mozzarella and fresh basil on a thin crust.', 1200, '🍕', 0, 1),
  ('chicken-burger', 'mains', 'Chicken Burger', 'Grilled chicken, lettuce and house sauce, with fries.', 1350, '🍔', 0, 2),
  ('mushroom-risotto', 'mains', 'Mushroom Risotto', 'Creamy arborio rice with wild mushrooms and parmesan.', 1400, '🍄', 1, 3),
  ('chocolate-lava-cake', 'desserts', 'Chocolate Lava Cake', 'Warm chocolate cake with a molten centre.', 700, '🍫', 0, 1),
  ('lemon-cheesecake', 'desserts', 'Lemon Cheesecake', 'Baked cheesecake with a zesty lemon top.', 650, '🍰', 0, 2),
  ('vanilla-ice-cream', 'desserts', 'Vanilla Ice Cream', 'Two scoops with a crisp wafer.', 450, '🍨', 0, 3),
  ('fresh-lemonade', 'drinks', 'Fresh Lemonade', 'Squeezed to order, lightly sweet.', 400, '🍋', 0, 1),
  ('iced-coffee', 'drinks', 'Iced Coffee', 'Cold brew over ice, with milk if you like.', 450, '☕', 0, 2),
  ('sparkling-water', 'drinks', 'Sparkling Water', 'Chilled, with a slice of lime.', 300, '💧', 0, 3);
INSERT INTO app_meta (key, value) VALUES
  ('seededTables', '2026-12-05T09:00:00.000Z'),
  ('seededMenu', '2026-12-05T09:00:00.000Z'),
  ('schemaVersion', '1'),
  ('streamId', 'v1-fixture-stream-0001');

-- Visit A: table 3, closed (two Completed orders).
INSERT INTO visits (id, table_id, opened_at, closed_at) VALUES ('visit-a', 3, '2026-12-05T11:00:00.000Z', '2026-12-05T12:30:00.000Z');
INSERT INTO orders (number, visit_id, status, idempotency_key, placed_at, status_changed_at) VALUES
  (1, 'visit-a', 'COMPLETED', 'fixture-key-0000000001', '2026-12-05T11:01:00.000Z', '2026-12-05T11:20:00.000Z'),
  (2, 'visit-a', 'COMPLETED', 'fixture-key-0000000002', '2026-12-05T11:05:00.000Z', '2026-12-05T11:25:00.000Z');
-- Row ids are not in line order on purpose: the copy numbers each order's lines by v1 row id.
INSERT INTO order_lines (id, order_number, menu_item_id, item_name, unit_price_cents, quantity) VALUES
  (2, 1, 'margherita-pizza', 'Margherita Pizza', 1200, 2),
  (1, 1, 'fresh-lemonade', 'Fresh Lemonade', 400, 2),
  (3, 2, 'chocolate-lava-cake', 'Chocolate Lava Cake', 700, 1);

-- Visit B: table 3, open (Completed, Cancelled and Preparing orders). Line 6's price is older than the menu's.
INSERT INTO visits (id, table_id, opened_at, closed_at) VALUES ('visit-b', 3, '2026-12-05T13:00:00.000Z', NULL);
INSERT INTO orders (number, visit_id, status, idempotency_key, placed_at, status_changed_at) VALUES
  (3, 'visit-b', 'COMPLETED', 'fixture-key-0000000003', '2026-12-05T13:01:00.000Z', '2026-12-05T13:30:00.000Z'),
  (4, 'visit-b', 'CANCELLED', 'fixture-key-0000000004', '2026-12-05T13:02:00.000Z', '2026-12-05T13:03:00.000Z'),
  (5, 'visit-b', 'PREPARING', 'fixture-key-0000000005', '2026-12-05T13:10:00.000Z', '2026-12-05T13:12:00.000Z');
INSERT INTO order_lines (id, order_number, menu_item_id, item_name, unit_price_cents, quantity) VALUES
  (4, 3, 'chicken-burger', 'Chicken Burger', 1350, 1),
  (5, 3, 'iced-coffee', 'Iced Coffee', 450, 3),
  (6, 3, 'crispy-calamari', 'Crispy Calamari', 750, 1),
  (7, 4, 'garden-soup', 'Garden Soup', 550, 4),
  (8, 5, 'mushroom-risotto', 'Mushroom Risotto', 1400, 1);

-- Visit C: table 5, open (one Pending order of three lines).
INSERT INTO visits (id, table_id, opened_at, closed_at) VALUES ('visit-c', 5, '2026-12-05T14:00:00.000Z', NULL);
INSERT INTO orders (number, visit_id, status, idempotency_key, placed_at, status_changed_at) VALUES
  (6, 'visit-c', 'PENDING', 'fixture-key-0000000006', '2026-12-05T14:01:00.000Z', '2026-12-05T14:01:00.000Z');
INSERT INTO order_lines (id, order_number, menu_item_id, item_name, unit_price_cents, quantity) VALUES
  (11, 6, 'sparkling-water', 'Sparkling Water', 300, 2),
  (9, 6, 'tomato-bruschetta', 'Tomato Bruschetta', 650, 1),
  (10, 6, 'vanilla-ice-cream', 'Vanilla Ice Cream', 450, 2);

INSERT INTO events (stream_id, type, table_id, payload, created_at) VALUES
  ('v1-fixture-stream-0001', 'order.placed', 5, '{"order":{"number":6}}', '2026-12-05T14:01:00.000Z');
