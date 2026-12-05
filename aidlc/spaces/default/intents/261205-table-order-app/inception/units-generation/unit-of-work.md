# Units of Work

The Table Order app is split into four Units, by feature, around a walking skeleton, as the team's project rules require. The building blocks are the eight components in `components.md` (`inception/domain-design/`), and the decisions are in `decisions.md`. Requirements come from `requirements.md` and stories from `stories.md`.

The app is deployed as one: one Node/Express server that also serves the built React screens, started with `npm install && npm start` (FR11.1). The Units are slices of work within that one app, not separately deployed services.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The decomposition plan was approved as written: four Units, U2 to U4 each depending only on U1, and U4 built after U2 and U3. [Q1]

## Units

`kind` follows the main part of each Unit: U1 is mostly server code, and U4's main part is Billing on the server, with one staff screen on top.

| Unit ID | Directory | Kind | Deployment | Size | Builds |
|---|---|---|---|---|---|
| U1 | `u1-walking-skeleton` | service | Embedded in the one app; it is the app's base | L | All server components except Billing, the storage and seed data, the live event stream, and the diner and staff screen shells |
| U2 | `u2-diner-screens` | ui | Embedded (the diner screens of the one app) | M | Menu, Cart and My orders screens |
| U3 | `u3-kitchen-board` | ui | Embedded (the staff board of the one app) | M | Kitchen board and Menu availability panel |
| U4 | `u4-bill-and-close` | service | Embedded (Billing plus its staff screen) | M | Billing on the server, the Table bill screen and Close table |

## U1 `u1-walking-skeleton`: the walking skeleton

**Description:** U1 is the smallest working, integrated slice of the app. It carries everything the other Units share: the data model, the order API, the live event stream, and the app shell with its navigation.

**Owns**

| Component | Scope in U1 |
|---|---|
| Platform | Everything: one-command start; mounting every server component's routes found in the components folder at start-up, so U4 adds Billing as its own new module without changing any U1 file; config from `PORT`, `E2E_PORT` and `DB_FILE`; storage; run-once seed; serving the screens with `res.sendFile('index.html', { root: distDir })`; JSON errors and logging; the shared transaction helper |
| Menu | Everything: categories, items, sold-out marks, the seed of 12 items in 4 categories |
| Tables | Everything: 10 tables, visits, "is visit V open" |
| Ordering | Everything: place an order (with idempotency key and visit check), list a table's orders, the board query, cancel, and forward-only, first-wins status moves |
| LiveUpdates | Everything: events written in the change's transaction, the stream filtered by table, catch-up by sequence and stream id |
| DinerApp (shell) | Routes `/table/:id`, `/table/:id/cart` and `/table/:id/orders`; "Table not found"; the bottom tab bar with the cart count; the cart store kept on the device with its visit and pending key; the live-event client with the reconnecting banner; the reset to "This table was closed" (FR10.6) |
| StaffApp (shell) | Routes `/staff` and `/staff/tables/:id`, the staff header with "● Live", the live-event client |

**Delivers**
- The whole order API and event stream, used by every later Unit.
- The shells, which give every screen its frame.
- An end-to-end path:
  1. Start the app.
  2. Place an order through the API.
  3. See it arrive on the event stream.
  4. Move it to Preparing.
  5. See the diner stream receive the change.
  6. Load both shells.

**Implementation notes**
- Each screen (Menu, Cart, My orders, Kitchen board, Table bill) has its own placeholder module and route entry in U1. U2, U3 and U4 replace only their own screen's files, so Bolts 2 and 3 never edit the same lines.
- The "This table was closed" reset is tested in U1 with a test-only close of the visit through Tables. The real close path is proved in U4.
- The visible end-to-end slice is left to U2 and U3 by design. U1's browser tests check the staff shell's "● Live" mark and the diner shell's tab bar.
- The U1 mockup-match covers the parts U1 owns:
  - the bottom tab bar;
  - the headers;
  - "Table not found";
  - "This table was closed";
  - the reconnecting banner.
  Screen bodies are left out and listed.
- Browser tests use `E2E_PORT` and their own `DB_FILE`.
- U1 installs Playwright with Chromium.

## U2 `u2-diner-screens`: the diner's screens

**Description:** the three diner screens, matching `menu.html`, `cart.html` and `my-orders.html` in every mockup state.

**Owns**
- **DinerApp screens:**
  - Menu: sticky category pills with smooth scroll, item cards, "+ Add", "✓ N in cart", the 20 limit, sold out live, "View cart".
  - Cart: stepper, sold-out line, Remove, live total, Place order with "Placing…", the not-placed and sold-out-on-placing messages, Order placed.
  - My orders: live statuses, cancel while Pending, cancel refused, no orders yet.

**Uses from U1:** the menu, order and table APIs, the cart store, the live-event client and the shell.

**Implementation notes**
- Diner screens must work at 360 px with no sideways scrolling.
- Touch targets are 44 px.
- All motion stops when the device asks for reduced motion.

## U3 `u3-kitchen-board`: the kitchen board

**Description:** the staff Kitchen board and its Menu availability panel, matching `kitchen-board.html`.

**Owns**
- **StaffApp board:**
  - 10 table cards, with Free tables;
  - new orders highlighted until they leave Pending;
  - "Start preparing →" and "Mark completed ✓" with "Moving…";
  - the toast "Order #n was already moved";
  - the count chips;
  - the reconnecting state;
  - the Menu availability side panel beside the board, with "Saving…" switches.

**Uses from U1:** the board query, the status-move and sold-out APIs, the live-event client and the staff shell.

**Implementation notes**
- Four cards per row at 1024 px, with no sideways scrolling.
- The "Open bill" link points to `/staff/tables/:id`, which U4 fills.

## U4 `u4-bill-and-close`: the bill and close table

**Description:** the Billing component and the Table bill screen, matching `table-bill.html`.

**Owns**
- **Billing (server):**
  - the bill listed per order, with one table total;
  - the still-open list;
  - the close, run in one write-locked transaction with its event;
  - a close is refused while an order is open, when the table has no orders, or when an order arrived first.
- **StaffApp bill screen:**
  - the order cards with subtotals;
  - the summary card;
  - Close table, with its confirmation naming the table, "Closing…" and the refused message.

**Uses from U1:**
- Ordering's visit orders.
- Tables' visit close.
- LiveUpdates, which carries the table-closed event; the diner reset already lives in U1.
- The staff shell.

**Implementation notes**
- A table whose orders were all cancelled can be closed, with a $0.00 bill.
- The closed table shows as Free on the board through the live event U3 already handles, with no U3 change.
- U4's own tests check only the table-closed event, the bill screen and the diner reset in U1. The board's Free state is checked in the combined run after the merge.
- Billing's routes are a new module in the components folder, which Platform mounts at start-up with no change to U1's files.

## Assumptions & Open Questions

- Sizes are relative: L is about one and a half times M. The team's timeboxes come at Delivery Planning.
- Each Unit's browser tests live in `e2e/<unit>/`, including `mockup-match.spec.ts`.
