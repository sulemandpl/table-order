# Architecture: Table Order (v1)

## Architecture Analysis

### System Overview

One Node.js process serves everything: a JSON API under `/api`, a Server-Sent Events stream at `/api/events`, and the built React single-page app from `dist/`. Data lives in one SQLite file opened with Node's built-in `node:sqlite` (`DatabaseSync`, WAL mode, foreign keys on). The browser keeps the cart in `localStorage`. There is no external service, no cache, no queue and no authentication.

### Architectural Style

A **modular monolith with a plugin-style component contract**. Evidence:

- `server/app.ts` `loadComponents()` mounts every folder under `server/components/` that has an `index.ts`, in name order (billing, live-updates, menu, ordering, tables).
- Each component default-exports a `ServerComponentModule` (`server/context.ts`): `name`, optional `createTables(db)`, `seed(tx)`, `services(ctx)` and `router(ctx)`.
- Start-up runs in passes: every `createTables`, then `schemaVersion`, then each `seed` once (recorded as `seeded<Name>` in `app_meta`), then the stream id; then every `services` (so routers can call any service), then every `router` under `/api`.
- Components talk to each other only through `ctx.services.<camelName>` and always inside the caller's transaction (`Tx`); a service that receives a `Tx` never opens its own.

The client is a classic SPA: `App.tsx` routes to two shells (`DinerShell`, `StaffShell`) that each own one live stream and pass it to the screen inside through `ShellContext`. Screen rules live in framework-free `*.ts` files (`*View.ts`, `boardState.ts`, `moves.ts`, `placeOrder.ts`) so Vitest tests them without a browser.

### Component Relationships

```mermaid
flowchart LR
  subgraph Browser
    Diner["DinerShell + Menu, Cart, My orders"]
    Staff["StaffShell + Kitchen board, Table bill"]
    Cart["cartStore - localStorage"]
    Api["api/client.ts - fetch, 10 s timeout"]
    Live["liveClient.ts - EventSource"]
  end
  subgraph Server["Node process - server/"]
    Platform["app.ts platform: loader, errors, screen routes"]
    Tables["tables component"]
    Menu["menu component"]
    Ordering["ordering component"]
    Billing["billing component"]
    LiveUpd["live-updates component: events table, StreamHub"]
    Hooks["testHooks.ts - only when ENABLE_TEST_HOOKS=1"]
    DB[("SQLite file - DB_FILE")]
  end
  Diner --> Cart
  Diner --> Api
  Staff --> Api
  Diner --> Live
  Staff --> Live
  Api --> Platform
  Live --> LiveUpd
  Platform --> Tables
  Platform --> Menu
  Platform --> Ordering
  Platform --> Billing
  Platform --> Hooks
  Ordering --> Tables
  Ordering --> Menu
  Ordering --> LiveUpd
  Menu --> LiveUpd
  Menu --> Tables
  Billing --> Tables
  Billing --> Ordering
  Billing --> LiveUpd
  Hooks --> Tables
  Hooks --> LiveUpd
  Tables --> DB
  Menu --> DB
  Ordering --> DB
  LiveUpd --> DB
```

<!-- Text fallback: In the browser, the diner shell and screens use the cart store (localStorage), the API client and the live client; the staff shell and screens use the API client and the live client. The API client calls the server platform, which mounts the tables, menu, ordering and billing components and, only with ENABLE_TEST_HOOKS=1, the test hooks. The live client connects to the live-updates component. Ordering calls tables, menu and live-updates; menu calls live-updates and tables; billing calls tables, ordering and live-updates; the test hooks call tables and live-updates. Tables, menu, ordering and live-updates read and write the one SQLite file. -->

### Data Model

```mermaid
flowchart TB
  app_meta["app_meta: key PK, value - streamId, schemaVersion, seededMenu, seededTables"]
  tables["tables: id PK CHECK 1..10, label"]
  visits["visits: id PK uuid, table_id FK, opened_at, closed_at - one open per table, closed_at set once"]
  categories["categories: id PK, name, position UNIQUE"]
  items["items: id PK, category_id FK, name, description, price_cents, image, sold_out 0/1, position"]
  orders["orders: number PK, visit_id FK, status CHECK 4 values, idempotency_key UNIQUE, placed_at, status_changed_at"]
  order_lines["order_lines: id PK, order_number FK, menu_item_id FK, item_name, unit_price_cents, quantity 1..20, UNIQUE order_number + menu_item_id"]
  events["events: sequence PK AUTOINCREMENT, stream_id, type, table_id FK nullable, payload JSON, created_at - kept 1 hour"]
  tables --> visits
  visits --> orders
  orders --> order_lines
  items --> order_lines
  categories --> items
  tables --> events
```

<!-- Text fallback: app_meta holds key/value settings (streamId, schemaVersion, seededMenu, seededTables). tables (id 1 to 10) have visits; a visit has orders; an order has order_lines; each order line points to a menu item; items belong to categories; events optionally point to a table. Constraints: one open visit per table (partial unique index), closed_at never changes once set (trigger), order status is one of 4 values, one line per dish per order, quantity 1 to 20. -->

All tables except `events` are `STRICT`. Indexes: `visits_one_open_per_table` (partial unique on `table_id WHERE closed_at IS NULL`), `orders_by_visit (visit_id, number)`, `events_by_created_at`. Trigger `visits_closed_at_never_changes`.

### Data Flow

- **Writes** go through `ctx.withWriteTransaction` (`BEGIN IMMEDIATE`, write lock first). Inside it, a component validates, writes, and calls `liveUpdates.publish(tx, event)`, which inserts the event row in the same transaction and registers an `afterCommit` broadcast. If anything throws, the transaction rolls back and no event is sent.
- **Reads** use `ctx.withReadTransaction` (`BEGIN`). Only one transaction can be open at a time on the single connection; nested ones throw.
- **Live delivery**: after commit, `StreamHub.broadcast` writes the event to every matching subscriber (staff see all; a table sees its own events and those with `tableId: null`). A connecting client sends `after` (or `Last-Event-ID`) and `streamId`; the hub replays newer events, or answers `stream.reload` when the stream id changed or the events were pruned. Events older than one hour are pruned every minute; a keep-alive comment goes out every 15 s.
- **Client state**: screens load with `GET`, then apply live events with pure reducers (`applyOrderEvent`, `applyEvent`, `applyAvailability`); an event naming something the screen does not hold triggers a reload. Reload answers are merged with events heard meanwhile (`ReloadGuard` in `ordersView.ts`), and an order's status never moves backwards on screen.
- **Errors**: every refusal is an `AppError` turned into `{ error: { code, message, details? } }` (`server/errors.ts`); the client turns it into `ApiError` (status 0 for timeout or network).

### Key Design Decisions

| Decision | Evidence | Implication |
|---|---|---|
| Component folders loaded by convention | `server/app.ts:29-52` | A v2 feature can be added as a new folder with its own tables, seed and routes without editing the platform |
| One SQLite connection, explicit transactions, events written in the same transaction | `server/db.ts`, `live-updates/index.ts:55-58` | Consistent and simple; all writes are serialised; long work inside a transaction blocks everyone |
| SSE with replay by sequence and a per-database stream id | `live-updates/hub.ts` | Reconnects lose nothing within an hour; a new database forces a reload |
| Names and prices copied into `order_lines` | `ordering/service.ts:117-127` | Bills never change when the menu does; a swapped or optioned line must also store its own copied price |
| Idempotency key per submission | `ordering/service.ts:71-79`, `cartStore.ts:153-170` | Retries are safe; the cart stays locked while a send is unsettled |
| Compare-and-set status moves | `ordering/repository.ts:88-97` | First change wins; conflicts answer `STATUS_CONFLICT` with the current status |
| Screen routes served with `sendFile('index.html', { root })` | `server/app.ts:130-137` | Works in dot-folder worktrees (project rule) |
| Ports and DB file from the environment | `server/config.ts`, `playwright.config.ts` | Parallel Bolts never share a port or database |
| Test hooks only with `ENABLE_TEST_HOOKS=1` and loopback | `server/server.ts:15-18`, `server/testHooks.ts` | Browser tests can close tables and drop streams |

### Security posture

No authentication, authorisation, rate limiting or CSRF protection. Inputs are validated at the boundary (`server/validation.ts`, per-route body readers), JSON bodies are capped at 100 kB, `x-powered-by` is off, and server text is rendered as text in React (no `dangerouslySetInnerHTML`). Without test hooks the server listens on `0.0.0.0`, so every staff action is reachable from any device on the network. This is the gap v2's Staff PIN closes.

### Improvement Opportunities

- A small migration step (versioned `ALTER TABLE ... ADD COLUMN` and new-table creation keyed by `schemaVersion`) before v2 adds columns.
- A shared types module for `Order`, `OrderLine` and `OrderStatus` used by server and client.
- An auth middleware on the staff routes and stream.
- A status history (one row per status change) instead of only the last time.

## Where v2 changes v1

| v2 change (scope) | v1 code it touches | What has to change | Risk |
|---|---|---|---|
| C1 New look for Menu, Cart, My orders | `client/src/styles/tokens.css` (U1, "no later Unit edits it"), `client/src/shell/shell.css`, `client/src/screens/diner/*.css`, `parts/*.tsx`, `DinerShell.tsx` | New tokens and components; the shell's tab bar and header restyled | Medium: tokens are shared with the staff screens, which must keep v1's look; u1 and u2 mockup-match specs and class/text-based browser assertions go out of date |
| C2 Same dish more than once, options change price | `order_lines UNIQUE (order_number, menu_item_id)` (`ordering/repository.ts:41`), `readLines` duplicate refusal (`ordering/service.ts:52`), `MAX_LINES = 12` "different items", `cartStore.ts` lines keyed by `itemId`, React keys `line.itemId` (`OrderTicket.tsx:52`, `orderParts.tsx:61`, `CartScreen.tsx:189`), `focusAfterRemoval` by item id | A line identity of its own (cart line id, order line id); options stored per line with their price; the constraint removed | High: SQLite cannot drop a UNIQUE constraint; this needs a table rebuild (copy into a new `order_lines`), which goes beyond "add tables or columns only", or a new line table alongside the old one. A decision for Requirements/Domain Design |
| C3 Allergy marks and Cart warning | `menuView.ts`, `menuParts.tsx`, `cartView.ts`, `items` table | Allergen data per dish (new table or columns), diner allergies on the device | Low: additive; seed for existing dishes will not rerun (`seededMenu` already set) |
| C4 Swap a dish on a placed order | Orders are immutable except status: no update route, no `order.updated` event, `toOrders`, `buildBill`, `boardState.upsertOrder`, `ordersView.upsertOrder` | New write path that replaces a line and recomputes the subtotal; a new event type; clients must apply it | High: touches the billing total, the kitchen ticket and My orders at once; the client drops unknown event names (`LIVE_EVENT_TYPES`) |
| C5 PIN on the staff view | `StaffShell.tsx`, staff routes in ordering, menu, billing; `GET /api/events?scope=staff` | Auth check on 5 staff routes and the staff stream; PIN screen | Medium: `EventSource` cannot send headers (needs a cookie or query token); v1 staff browser tests and helpers call staff routes with no PIN and must log in |
| C6 Ticket timers, call pulse | `OrderTicket.tsx` (shows `timeAgo(placedAt)` only while open), `KitchenBoardScreen.tsx` `TICK_MS = 30_000`, `TableCard.tsx` | Age thresholds for amber/red; a table "call" state and its event | Low to medium: only the last status time is stored, so time-in-Preparing is lost once Completed; a 30 s tick limits timer precision |
| C7 Ready banner, new-order alert, chef's special, rating prompt (additions) | `DinerShell.tsx` / `MyOrdersScreen.tsx` (order.status_changed), `KitchenBoardScreen.tsx` (order.placed announce), `MenuScreen.tsx`, the closed-table notice in `DinerShell.tsx` | Additive UI on existing events; new events for specials | Low, if each addition keeps v1's elements and test ids |
| F3 Past visits and sales | `visits`, `orders`, `order_lines` (all kept) | Read-only reports | Low: data exists; order-to-Completed time is `status_changed_at - placed_at` for Completed orders; events are not history (pruned after 1 h) |

## Interaction Diagrams

### Place an order

```mermaid
sequenceDiagram
  participant Phone as Diner Cart screen
  participant Store as cartStore
  participant API as POST /api/tables/:id/orders
  participant Ord as ordering service
  participant Menu as menu service
  participant Tab as tables service
  participant LU as liveUpdates
  participant Hub as StreamHub
  Phone->>Store: beginSubmission - key kept until settled
  Phone->>API: visitId, idempotencyKey, lines
  API->>Ord: withWriteTransaction placeOrder
  Ord->>Ord: key already used? replay first order, 200
  Ord->>Menu: getItems - unknown or sold out refused
  Ord->>Tab: getOrOpenVisit or isVisitOpen - TABLE_CLOSED if closed
  Ord->>Ord: nextOrderNumber, insert order and lines with copied names and prices
  Ord->>LU: publish order.placed - event row in same transaction
  API-->>Phone: 201 Order
  LU->>Hub: afterCommit broadcast
  Hub-->>Phone: order.placed to table stream
  Hub-->>Staff: order.placed to staff stream
  Phone->>Store: finishSubmission - cart emptied, visit kept
```

<!-- Text fallback: The Cart screen asks the cart store for a submission key and posts the visit id, key and lines. The ordering service, in one write transaction, replays an already-used key, checks the items with the menu service (unknown or sold out are refused), checks or opens the visit with the tables service (a closed visit is refused), inserts the order and its lines with copied names and prices, and publishes order.placed in the same transaction. The API answers 201; after commit the stream hub sends order.placed to the table's stream and the staff stream; the cart store empties the cart and keeps the visit. -->

### Move an order on the kitchen board

```mermaid
sequenceDiagram
  participant Board as Kitchen board
  participant API as POST /api/orders/:number/status
  participant Ord as ordering service
  participant LU as liveUpdates
  participant Hub as StreamHub
  participant Phone as Diner My orders
  Board->>API: from PENDING, to PREPARING
  API->>Ord: withWriteTransaction moveOrder
  Ord->>Ord: one step forward only, else VALIDATION_FAILED
  Ord->>Ord: compareAndSetStatus - STATUS_CONFLICT if already moved
  Ord->>LU: publish order.status_changed
  API-->>Board: Order - advanceOrderStatus, never backwards
  Hub-->>Board: order.status_changed - no change, already applied
  Hub-->>Phone: order.status_changed - chip and progress update
```

<!-- Text fallback: The board posts from and to. The ordering service allows only Pending to Preparing or Preparing to Completed, changes the status with compare-and-set (a conflict answers STATUS_CONFLICT with the current status) and publishes order.status_changed. The board applies the answer without ever moving an order backwards; the stream then delivers the same change to the board (no effect) and to the diner's My orders screen. -->

### Close a table

```mermaid
sequenceDiagram
  participant Bill as Table bill screen
  participant API as /api/tables/:id
  participant Bil as billing service
  participant Tab as tables service
  participant Ord as ordering service
  participant LU as liveUpdates
  participant Phone as Diner shell
  Bill->>API: GET bill
  API->>Bil: getBill - read transaction
  Bil->>Ord: listVisitOrders
  API-->>Bill: orders, total, openOrders, canClose
  Bill->>API: POST close with visitId
  API->>Bil: closeTable - write transaction
  Bil->>Tab: getCurrentVisitId - TABLE_CLOSED if different
  Bil->>Ord: listVisitOrders - ORDERS_STILL_OPEN or NO_ORDERS
  Bil->>Tab: closeVisit - closedAt set once
  Bil->>LU: publish table.closed
  API-->>Bill: tableId, visitId, closedAt
  LU-->>Phone: table.closed - cart reset, This table was closed
```

<!-- Text fallback: The bill screen loads the bill (billing reads the visit's orders through the ordering service). Close posts the visit id the screen showed; billing, in one write transaction, refuses a visit that is no longer current, refuses while any order is open or when there are no orders, closes the visit and publishes table.closed. Phones at the table receive table.closed and reset their cart with the "This table was closed" notice. -->

### Reconnect and catch up

```mermaid
sequenceDiagram
  participant C as liveClient
  participant H as StreamHub
  participant DB as events table
  C->>H: GET /api/events?tableId=5&after=41&streamId=S
  H->>H: register subscriber, holding live events
  H-->>C: stream.hello streamId, lastSequence
  H->>DB: events after 41 for table 5 or null table
  alt stream id changed or events pruned
    H-->>C: stream.reload - screen loads again
  else
    H-->>C: replayed events in order
  end
  H-->>C: held live events above the last replayed
```

<!-- Text fallback: The live client reconnects with its last sequence and stream id. The hub registers it, holding live events, sends stream.hello, then either stream.reload (stream id changed or the events were pruned) or the missed events for that table in order, then any live events held meanwhile. The client applies each sequence once. -->
