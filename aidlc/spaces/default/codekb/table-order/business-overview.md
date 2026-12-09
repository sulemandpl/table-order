# Business Overview: Table Order

## Purpose

Table Order lets diners in a restaurant order from their own table on their phone, and lets staff run the kitchen from a live board. The package describes itself as: "Table Order: diners order from their table, staff run the kitchen board and close the table" (`package.json`). The version in this repository is v1, signed off at commit `d4f7dda` ("Table Order v1, signed off"); v2 builds on it.

## Users

| User | Where | What they do |
|---|---|---|
| Diner | `/table/<1-10>` on a phone | Browses the menu, builds a cart, places orders, follows and cancels their orders |
| Kitchen and floor staff | `/staff` | Sees every table's orders live, moves orders forward, marks dishes sold out |
| Floor staff closing a table | `/staff/tables/<id>` | Sees the table's bill and closes the table when every order is finished |

There are no accounts, logins or roles: anyone who opens a page can use it.

## Business domain and key concepts

- **Table**: exactly 10 tables, "Table 1" to "Table 10", seeded once (`server/components/tables/index.ts`).
- **Visit**: one sitting at a table. The first order at a free table opens a visit; later orders join it; closing the table stamps `closedAt` once and frees the table. At most one open visit per table.
- **Menu**: 4 categories (Starters, Mains, Desserts, Drinks) and 12 dishes with a name, description, price in US cents and an emoji image (`server/components/menu/seed.ts`). The only thing that changes on the menu is the sold-out mark.
- **Order**: placed from a cart, numbered from 1 across the whole restaurant, with 1 to 12 lines, each a different dish with a quantity from 1 to 20. Names and prices are copied from the menu when the order is placed. An order moves Pending → Preparing → Completed; a diner can cancel it only while Pending.
- **Bill**: worked out on demand from the open visit's orders, never stored; cancelled orders are left off.
- **Live updates**: every change (order placed, status changed, order cancelled, item sold out or back, table closed) is pushed to open screens within the same moment, and a screen that loses its connection catches up from where it stopped.

## Key business transactions

1. **Place an order** (diner): cart on the device → `POST /api/tables/:tableId/orders` with an idempotency key, so a retry never places twice. Refused when a dish is sold out (every sold-out dish is named), when the table was closed since the phone saw it, or when the input is invalid.
2. **Follow and cancel** (diner): My orders lists the visit's orders newest first with live status; Cancel works only while Pending; the first change wins.
3. **Run the kitchen** (staff): the board shows all 10 tables with their open visit's tickets; "Start preparing" and "Mark completed" move one step forward; a ticket shows "New" while Pending and how long ago it was placed.
4. **Mark a dish sold out** (staff): a panel on the board switches a dish's availability; every open Menu and Cart updates at once.
5. **Close the table** (staff): the bill screen shows the orders and total; Close table is allowed only when every order is Completed or Cancelled; phones at the table are reset with "This table was closed".

## Business rules worth knowing before v2

- Orders are immutable once placed except for their status: there is no way to change a line, its price or its quantity.
- One dish appears at most once per order (quantity covers repeats).
- Prices are whole US cents; totals are sums of `unit price × quantity`.
- Every status change keeps only its latest time (`statusChangedAt`); the time an order was placed (`placedAt`) is kept for ever.
- Closed visits and their orders stay in the database (nothing is deleted), so past visits can be read later; live events are kept for one hour only.
- The cart lives only on the diner's device (`localStorage`, one cart per table).

## What v2 changes (from the approved scope)

v2 adds 10 features (Staff PIN, Notifications, Past visits and sales, Make it yours dish options, Chef's special drop, Allergy shield, Smart Order Recovery, Call the waiter / Ask for the bill, Kitchen ticket timers, Rate your meal) and a design system for the diner screens. Only the v1 behaviours listed as C1 to C7 in the scope document change; database changes may only add tables or columns. Where each change touches v1 code, and its risk, is in `architecture.md` ("Where v2 changes v1") and `code-quality-assessment.md` ("Risks for v2").
