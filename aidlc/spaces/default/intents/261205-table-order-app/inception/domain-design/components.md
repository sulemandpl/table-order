# Components

The logical building blocks of the Table Order app: the code the team writes. SQLite, the browser's local storage and the built screen files are things these components use, not components themselves. How the components are grouped into Units and Bolts is decided at Units Generation. Types, validation detail and full schemas are left to Functional Design.

Inputs: `requirements.md` (`inception/requirements-analysis/`), `stories.md` (`inception/user-stories/`) and the refined mockups (`inception/refined-mockups/`).

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". The brief sets out the two views, the five screens, and the tech: React SPA, Node/Express, SQLite and Server-Sent Events. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Requirements FR1 to FR11 and NFR1 to NFR9, including the review fixes FR2.7, FR3.4, FR10.6, FR10.7 and FR11.3.
- Stories US1.1 to US5.1.
- The mockups' screens, states and seed menu.

## Component Catalogue

```yaml
components:
  - name: Menu
    summary: The menu of categories and items, and whether each item is sold out.
    behaviour: >
      Serves the four categories and twelve items in their seed order, each with name, description,
      price in cents and image (an emoji). Staff mark an item sold out or available again; the mark is
      stored, survives a restart (FR11.3) and is published as an availability change so every open menu
      updates within 2 seconds (FR8.2). Answers "is this item orderable, and at what price" for Ordering.
      Item text is always returned as plain text (NFR5). An unknown item id is refused with a clear message.
    responsibilities:
      - List categories and items (FR1.1, FR1.2)
      - Hold and change each item's sold-out mark (FR1.3, FR8.1, FR11.3)
      - Publish item availability changes (FR8.2)
      - Seed the 4 categories and 12 items once (FR11.2)
    depends_on:
      - component: LiveUpdates
        interaction: publishes an item-availability event when staff change a sold-out mark
        style: event
    dependents:
      - component: Ordering
        interaction: looks up items, current prices and sold-out marks when an order is placed
      - component: DinerApp
        interaction: loads the menu
      - component: StaffApp
        interaction: loads the availability list and changes sold-out marks
      - component: Platform
        interaction: mounts its routes, creates its tables and runs its seed at start-up
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: stores categories, items and sold-out marks
    entities:
      - name: Category
        identifier: id
        attributes: [id, name, position]
      - name: MenuItem
        identifier: id
        attributes: [id, categoryId, name, description, priceCents, image, soldOut, position]

  - name: Tables
    summary: The ten tables and the visit currently open at each one.
    behaviour: >
      Knows the seeded tables (1 to 10) and refuses any other table id, including ids that are not whole
      numbers (FR1.4). A table is free when it has no open visit (FR6.3). The first order at a free table
      opens a visit; closing a visit stamps it closed, so the table's pages start empty (FR10.1, FR10.4).
      Closed visits are kept but shown nowhere. Tables answers "what is this table's current visit, and is
      visit V still open", which a diner's phone asks on every load and reconnect so it can tell that its
      visit was closed even after a long time offline (FR10.6). Tables never looks at orders itself: whether a
      visit may close is decided by Billing.
    responsibilities:
      - Validate table ids (FR1.4)
      - Report each table's open visit, or free (FR6.3)
      - Say whether a given visit is still open (FR10.6, FR10.7)
      - Open a visit on the first order, close it when Billing asks (FR10.1)
      - Seed the 10 tables once (FR11.2)
    depends_on: []
    dependents:
      - component: Ordering
        interaction: validates the table and gets or opens its current visit when an order is placed
      - component: Billing
        interaction: closes the visit inside the close-table transaction
      - component: DinerApp
        interaction: checks the table exists before showing the menu
      - component: StaffApp
        interaction: lists the tables for the board
      - component: Platform
        interaction: mounts its routes, creates its tables and runs its seed at start-up
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: stores tables and visits
    entities:
      - name: Table
        identifier: id
        attributes: [id, label]
      - name: Visit
        identifier: id
        attributes: [id, tableId, openedAt, closedAt]
        references:
          - entity: Table
            owned_by: Tables
            relationship: each Visit is at one Table; a Table has at most one open Visit

  - name: Ordering
    summary: Placing orders and moving them through their statuses.
    behaviour: >
      Places an order from a cart's lines in one transaction: the table must be valid and its visit open
      (or opened now), every item must exist and be orderable, and quantities must be 1 to 20 (FR2.2, NFR5).
      If an item has sold out, nothing is placed and the answer names the item (FR3.3, US1.6). Each placement
      carries the visit the phone last saw (none when it saw the table free). If that visit is no longer open,
      the order is refused as "table closed" and the phone shows the closed-table state (FR10.7). A placement that
      saw the table free opens a new visit, or joins the visit another phone at the same table opened meanwhile. Each placement also carries an idempotency key, a
      random id unique across the whole restaurant (stored with a unique constraint); a repeat of the same key
      always returns the order first created, with its number and current status, whatever has changed since,
      sold-out marks or a close included (FR3.4). The key check, the visit check and the insert run in one
      transaction. Order numbers are unique across tables (FR3.2). An order's table is always its visit's table:
      it is read through the visit and never stored twice. Each order line keeps the item's name and price at the time of
      ordering, so the bill never changes afterwards. Statuses move forward one step only (Pending to
      Preparing to Completed); Completed and Cancelled are final (FR7.1, FR7.2). Every change is a
      compare-and-set on the status the caller saw, so when two staff screens or a staff move and a diner's
      cancel race, the first wins and the other is refused with a message (FR5.2, FR7.3). A diner may cancel
      only a Pending order of their own table (FR5.1, staff-access note). A new order counts as "new" until
      it leaves Pending (FR6.2). Every change is published as an event so screens update within 2 seconds.
    responsibilities:
      - Place orders, with idempotency and the sold-out check (FR3)
      - List a table's orders for the current visit, newest first (FR4.1)
      - Give the board every table's current orders (FR6.1, FR6.2)
      - Cancel a Pending order (FR5)
      - Move an order's status forward, first change wins (FR7)
      - Answer "which orders of this visit are still open" for Billing (FR9.3, FR10.2)
      - Publish order-placed, status-changed and cancelled events (FR4.2, FR6.2)
    depends_on:
      - component: Menu
        interaction: reads items, current prices and sold-out marks when placing an order
        style: sync
      - component: Tables
        interaction: validates the table and gets or opens its current visit
        style: sync
      - component: LiveUpdates
        interaction: publishes order events
        style: event
    dependents:
      - component: Billing
        interaction: reads a visit's orders and their statuses for the bill and the close check
      - component: DinerApp
        interaction: places orders, lists My orders, cancels
      - component: StaffApp
        interaction: loads the board and moves statuses
      - component: Platform
        interaction: mounts its routes and creates its tables at start-up
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: stores orders and order lines
    entities:
      - name: Order
        identifier: number
        attributes: [number, visitId, status, idempotencyKey, placedAt, statusChangedAt]
        references:
          - entity: Visit
            owned_by: Tables
            relationship: each Order belongs to one Visit, and through it to one Table
      - name: OrderLine
        identifier: id
        attributes: [id, orderNumber, menuItemId, itemName, unitPriceCents, quantity]
        references:
          - entity: MenuItem
            owned_by: Menu
            relationship: each OrderLine is for one MenuItem, with its name and price copied at ordering time

  - name: Billing
    summary: The table bill and closing a table.
    behaviour: >
      Builds the bill of a table's current visit from Ordering's orders: each non-cancelled order with
      its lines, quantities, prices and subtotal, then one table total equal to the sum of the subtotals
      (FR9.1, FR9.2). It names every order still Pending or Preparing (FR9.3). Closing runs in one
      write transaction that takes the write lock before it reads: the visit must have at least one order of
      any status, cancelled ones included (FR10.3), and none still open (FR10.2); then it asks Tables to close
      the visit. A visit whose orders were all cancelled can therefore be closed, with a $0.00 bill, which frees
      the table. Because the lock is taken up front, a close and a new order at the same table are settled one
      after the other: an order that lands first makes the close refuse with a message naming it; an order that
      lands after the close carries the closed visit and is refused, and its phone shows the closed-table state
      (FR10.7). The close is published so every open phone at that table resets within 2 seconds (FR10.6).
      Billing stores nothing of its own: the archive is the closed visit with its orders.
    responsibilities:
      - Compute the bill, listed per order, and the table total (FR9)
      - Close a finished table, refusing while orders are open or none exist (FR10.1 to FR10.3, FR10.7)
      - Publish the table-closed event (FR10.6)
    depends_on:
      - component: Ordering
        interaction: reads the visit's orders, lines and statuses
        style: sync
      - component: Tables
        interaction: closes the visit inside the close transaction
        style: sync
      - component: LiveUpdates
        interaction: publishes the table-closed event
        style: event
    dependents:
      - component: StaffApp
        interaction: shows the bill and closes the table
      - component: Platform
        interaction: mounts its routes at start-up
    external_dependencies: []
    entities: []

  - name: LiveUpdates
    summary: The live event stream that keeps every screen current, with catch-up after a dropped connection.
    behaviour: >
      Records each published event with an increasing sequence number and streams it to subscribers:
      staff screens receive every event, a diner's phone only its own table's events and menu changes.
      A screen that reconnects sends the last sequence number it saw and receives what it missed, so it
      catches up within 2 seconds (NFR2, AC2.1.4, AC3.1.4, AC4.3.2); events are kept for one hour for this.
      Each database has a random stream id, created once with the database and sent with every event. If the
      screen's last sequence is older than the oldest event kept, or its stream id differs (the database was
      replaced), it is told to reload its data; a diner's reload always re-checks its visit with Tables, so
      "This table was closed" is never lost (FR10.6). An event is written to the event table inside the same
      transaction as the change it reports, and streamed only after that transaction commits, so a change is
      never committed without its event. Events carry only ids, statuses and plain text, never markup (NFR5).
    responsibilities:
      - Accept events from Menu, Ordering and Billing
      - Stream them to staff and diner screens, filtered by table (NFR1)
      - Replay missed events on reconnect (NFR2)
    depends_on: []
    dependents:
      - component: Menu
        interaction: publishes item-availability events
      - component: Ordering
        interaction: publishes order events
      - component: Billing
        interaction: publishes table-closed events
      - component: DinerApp
        interaction: subscribes to its table's events and menu changes
      - component: StaffApp
        interaction: subscribes to every event
      - component: Platform
        interaction: mounts the stream route and creates its table at start-up
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: keeps the last hour of events for catch-up
    entities:
      - name: LiveEvent
        identifier: sequence
        attributes: [sequence, streamId, type, tableId, payload, createdAt]

  - name: DinerApp
    summary: The diner's screens at /table/:id - Menu, Cart and My orders - with the bottom tab bar.
    behaviour: >
      Renders the three diner screens exactly as the refined mockups show them, at 360 px and up (NFR3, NFR7).
      Keeps each device's cart on that device, per table, together with the visit it was built in, so it
      survives a refresh and is not shared with other phones (FR2.4, FR2.5). On every load and reconnect it asks
      Tables whether that visit is still open; if it was closed, it shows "This table was closed", empties the
      cart, clears its pending key and clears My orders (FR10.6); a cart line whose item has sold out is flagged, left out of the
      total and can only be removed (FR2.7). Generates one idempotency key per cart submission and reuses it on a retry
      (FR3.4); keeps the cart when sending fails (FR3.5). Follows the table's live events: statuses in My orders,
      sold-out marks on the Menu and in the cart, and "This table was closed", which empties the cart and the
      orders list (FR10.6). Shows the reconnecting banner and catches up on reconnect (NFR2).
    responsibilities:
      - Menu screen with category pills and "+ Add" (FR1)
      - Cart screen, kept on the device (FR2)
      - Placing orders with the idempotency key and every error state (FR3)
      - My orders with live status and cancel (FR4, FR5)
      - Resetting when the table is closed (FR10.4, FR10.6)
      - Keyboard access, contrast, status words and 44 px targets (NFR6)
    depends_on:
      - component: Menu
        interaction: loads the menu
        style: sync
      - component: Tables
        interaction: checks the table exists
        style: sync
      - component: Ordering
        interaction: places, lists and cancels orders
        style: sync
      - component: LiveUpdates
        interaction: receives its table's events and menu changes
        style: event
    dependents: []
    external_dependencies:
      - name: Browser local storage
        kind: other
        purpose: keeps the cart and its pending idempotency key on the device, per table
    entities:
      - name: Cart
        identifier: tableId
        attributes: [tableId, visitId, lines, submissionKey]
        references:
          - entity: MenuItem
            owned_by: Menu
            relationship: each cart line is a MenuItem and a quantity from 1 to 20
          - entity: Table
            owned_by: Tables
            relationship: each Cart belongs to one Table on one device

  - name: StaffApp
    summary: The staff screens at /staff - Kitchen board with the Menu availability panel, and Table bill.
    behaviour: >
      Renders the board of 10 table cards at 1024 px and up, with new orders highlighted until they leave Pending,
      one-step status buttons only, and the Menu availability side panel beside the board (FR6 to FR8, NFR3, NFR7).
      Renders the table bill listed per order with the table total, the still-open list, and Close table with
      its confirmation naming the table (FR9, FR10.5). Shows every refusal from the server (a lost race, a
      refused close) as a plain message and then the current state (FR7.3, FR10.7). Follows every live event and
      catches up on reconnect (NFR1, NFR2). Has no login: the staff view is open on the local machine
      (requirements, staff-access note).
    responsibilities:
      - Kitchen board (FR6, FR7)
      - Menu availability panel (FR8)
      - Table bill and Close table (FR9, FR10)
      - Keyboard access, contrast, status words and 44 px targets (NFR6)
    depends_on:
      - component: Menu
        interaction: loads availability and changes sold-out marks
        style: sync
      - component: Tables
        interaction: lists the tables
        style: sync
      - component: Ordering
        interaction: loads the board and moves statuses
        style: sync
      - component: Billing
        interaction: loads the bill and closes the table
        style: sync
      - component: LiveUpdates
        interaction: receives every event
        style: event
    dependents: []
    external_dependencies: []
    entities: []

  - name: Platform
    summary: Start-up, configuration, storage set-up and serving the screens.
    behaviour: >
      Starts everything with one command at http://localhost:3000 (FR11.1). Reads every port and the database
      file from environment variables: PORT (default 3000), E2E_PORT for browser tests, DB_FILE (project rules).
      Opens the one SQLite connection and gives every server component the same transaction helper: a write
      operation starts an immediate (write-locked) transaction in the component the request reaches, and that
      transaction is handed down to every component it calls and to LiveUpdates, so the whole change and its
      event commit or roll back together. Creates the storage and asks each server component to create its tables and run its seed exactly once,
      recorded so a restart never duplicates or re-applies the seed (FR11.2, FR11.3). Serves the built screens
      for /table/:id, /table/:id/cart, /table/:id/orders, /staff and /staff/tables/:id with
      res.sendFile('index.html', { root: distDir }), so it works from any folder, including dot-folders (project
      rules). Turns every refused or failed request into a JSON error with a plain message, and logs server
      errors (NFR5, construction guardrails). Secrets: none are needed; nothing is hard-coded.
    responsibilities:
      - One-command start and configuration from the environment (FR11.1)
      - Storage creation and run-once seeding (FR11.2, FR11.3)
      - Serving the screens and mounting every component's routes
      - Shared error responses and logging (NFR5)
    depends_on:
      - component: Menu
        interaction: mounts its routes, creates its tables, runs its seed
        style: sync
      - component: Tables
        interaction: mounts its routes, creates its tables, runs its seed
        style: sync
      - component: Ordering
        interaction: mounts its routes, creates its tables
        style: sync
      - component: Billing
        interaction: mounts its routes
        style: sync
      - component: LiveUpdates
        interaction: mounts the stream route, creates its table
        style: sync
    dependents: []
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: the database file, created on first start
      - name: Built screen files (dist)
        kind: other
        purpose: the React build of DinerApp and StaffApp served to the browser
    entities:
      - name: AppMeta
        identifier: key
        attributes: [key, value]
```

## Component Diagram

```mermaid
graph LR
  Platform -->|mounts, sets up, seeds| Menu
  Platform -->|mounts, sets up, seeds| Tables
  Platform -->|mounts, sets up| Ordering
  Platform -->|mounts| Billing
  Platform -->|mounts, sets up| LiveUpdates
  Menu -.->|availability events| LiveUpdates
  Ordering -->|items, prices, sold out| Menu
  Ordering -->|table, current visit| Tables
  Ordering -.->|order events| LiveUpdates
  Billing -->|visit orders and statuses| Ordering
  Billing -->|close visit| Tables
  Billing -.->|table-closed event| LiveUpdates
  DinerApp -->|menu| Menu
  DinerApp -->|table check| Tables
  DinerApp -->|place, list, cancel| Ordering
  DinerApp -.->|table events| LiveUpdates
  StaffApp -->|availability| Menu
  StaffApp -->|tables| Tables
  StaffApp -->|board, move status| Ordering
  StaffApp -->|bill, close| Billing
  StaffApp -.->|all events| LiveUpdates
```

Text version: Platform starts and mounts the five server components. Ordering uses Menu and Tables. Billing uses Ordering and Tables. Menu, Ordering and Billing publish to LiveUpdates (dotted lines are events). DinerApp uses Menu, Tables, Ordering and LiveUpdates. StaffApp uses all five server components. There are no cycles.

## Component Summary

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| Menu | Categories, items, sold-out marks | LiveUpdates | Ordering, DinerApp, StaffApp, Platform | Category, MenuItem |
| Tables | The 10 tables and their open visit | — | Ordering, Billing, DinerApp, StaffApp, Platform | Table, Visit |
| Ordering | Placing orders and moving statuses | Menu, Tables, LiveUpdates | Billing, DinerApp, StaffApp, Platform | Order, OrderLine |
| Billing | The bill and closing a table | Ordering, Tables, LiveUpdates | StaffApp, Platform | — |
| LiveUpdates | Live events with catch-up | — | Menu, Ordering, Billing, DinerApp, StaffApp, Platform | LiveEvent |
| DinerApp | Menu, Cart and My orders screens | Menu, Tables, Ordering, LiveUpdates | — | Cart (on the device) |
| StaffApp | Kitchen board, availability panel, Table bill | Menu, Tables, Ordering, Billing, LiveUpdates | — | — |
| Platform | Start-up, config, storage, serving | Menu, Tables, Ordering, Billing, LiveUpdates | — | AppMeta |

## Entity Ownership

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| Category | Menu | id | id, name, position | — |
| MenuItem | Menu | id | id, categoryId, name, description, priceCents, image, soldOut, position | — |
| Table | Tables | id | id, label | — |
| Visit | Tables | id | id, tableId, openedAt, closedAt | Table |
| Order | Ordering | number | number, visitId, status, idempotencyKey, placedAt, statusChangedAt | Visit (Tables); its table comes from the visit |
| OrderLine | Ordering | id | id, orderNumber, menuItemId, itemName, unitPriceCents, quantity | MenuItem (Menu), copied name and price |
| LiveEvent | LiveUpdates | sequence | sequence, streamId, type, tableId, payload, createdAt | — |
| Cart | DinerApp | tableId (per device) | tableId, visitId, lines, submissionKey | MenuItem (Menu), Table and Visit (Tables) |
| AppMeta | Platform | key | key, value | — |

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| Menu | SQLite (DB_FILE) | database | Categories, items, sold-out marks |
| Tables | SQLite (DB_FILE) | database | Tables and visits |
| Ordering | SQLite (DB_FILE) | database | Orders and order lines |
| LiveUpdates | SQLite (DB_FILE) | database | The last hour of events |
| DinerApp | Browser local storage | other | The cart and its pending key, per device and table |
| Platform | SQLite (DB_FILE) | database | Creates the database file |
| Platform | Built screen files (dist) | other | Serves the React build |

All server components share one SQLite file, but each writes only its own tables. Another component's data is read only through that component.

## Transactions and Events

- Every write (placing an order, cancelling, moving a status, marking sold out, closing a table) runs in one SQLite transaction started with an immediate write lock, before anything is read.
- The transaction is opened by the component the request reaches. It is handed down to every component that component calls, so a check and the write it guards can never see different data. This applies to the close check, the visit check on placement and the idempotency-key check.
- The change's LiveEvent row is written in that same transaction. The stream sends it only after the commit. If the transaction rolls back, there is no event; if it commits, the event is there for live screens and for catch-up.

## Walking Skeleton and Later Bolts

This is how the components fall into the team's four Units. Units Generation makes it final. Units 2 to 4 use only what the skeleton provides, never each other.

| Component | Unit 1 walking skeleton | Unit 2 diner screens | Unit 3 kitchen board | Unit 4 bill and close |
|---|---|---|---|---|
| Platform | All of it | — | — | — |
| Menu | All of it: menu, sold-out marks, seed | — | — | — |
| Tables | All of it: tables, visits, "is visit open", seed | — | — | — |
| Ordering | All of it: place (with key and visit check), list, cancel, status moves, board query | — | — | — |
| LiveUpdates | All of it: events, stream, catch-up | — | — | — |
| Billing | — | — | — | All of it |
| DinerApp | App shell, routes, bottom tab bar, the cart store (with its visit), live-event client, and the reset on "This table was closed" (FR10.6) | Menu, Cart and My orders screens | — | — |
| StaffApp | App shell, routes and live-event client | — | Kitchen board and Menu availability panel | Table bill and Close table |

- The whole order API, including cancel and status moves, is in the skeleton. So the diner screens (Unit 2) and the kitchen board (Unit 3) never need each other.
- StaffApp is split along its screens: the board goes to Unit 3, the bill to Unit 4.
- Billing is the only server component outside the skeleton, because only the bill and close use it.

## How the Requirements Land

| Requirement | Component(s) |
|---|---|
| FR1 Menu | Menu, DinerApp (Tables for FR1.4) |
| FR2 Cart | DinerApp (Ordering checks quantities) |
| FR3 Place an order | Ordering, DinerApp |
| FR4 My orders | Ordering, DinerApp, LiveUpdates |
| FR5 Cancel | Ordering, DinerApp |
| FR6 Kitchen board | Ordering, Tables, StaffApp, LiveUpdates |
| FR7 Change status | Ordering, StaffApp |
| FR8 Sold out | Menu, StaffApp, LiveUpdates |
| FR9 Bill | Billing, StaffApp |
| FR10 Close table | Billing, Tables, StaffApp, DinerApp, LiveUpdates |
| FR11 Start and seed | Platform, Menu, Tables |
| NFR1, NFR2 Live within 2 s, reconnection | LiveUpdates, DinerApp, StaffApp |
| NFR3 Responsive | DinerApp, StaffApp |
| NFR4 Data kept across restarts | Platform and every component with SQLite data |
| NFR5 Input safety | Every server component checks its own inputs; Platform shapes the errors |
| NFR6, NFR7 Accessibility, design match | DinerApp, StaffApp |
| NFR8 Verification command | Platform (test set-up), all components |
| NFR9 Screens in 1 s | DinerApp, StaffApp, Platform |

## Rationale

| Component | Why it is a separate building block |
|---|---|
| Menu | Its own data and its own change: staff change availability while orders are being placed; the seed and sold-out rules live in one place. |
| Tables | Visits have their own lifecycle (open on first order, close at the end) that ordering and billing both lean on; keeping it apart means neither owns the other's rules. |
| Ordering | The heart of the rules: placing, idempotency, sold-out at placement, forward-only statuses, first change wins. It changes most often. |
| Billing | A different concern for a different moment (end of the visit). It owns the close rules and the close-versus-order race, and can be built after ordering without touching it. |
| LiveUpdates | One way of telling every screen what changed, with catch-up. Every other component publishes without knowing who listens. |
| DinerApp | A different user (the diner), device (phone) and screens; owns the on-device cart. |
| StaffApp | A different user (staff), device (tablet or laptop) and screens. |
| Platform | Start-up, configuration and serving change for technical reasons, not business ones. |

### Component-boundary options

The split has more than one viable shape. The team chooses at the gate; ADR-001 in `decisions.md` records the choice.

- **Option A: eight components** (above).
  - Pros: each rule lives in one place; there are no dependency cycles; after the walking skeleton the diner screens, the kitchen board and the bill can be built in parallel.
  - Cons: more calls between components.
  - Reversibility: high, because merging components later is easy.
- **Option B: merge Tables and Billing into Ordering.**
  - Pros: fewer calls.
  - Cons: one large component, and the bill and close can't be built in parallel with ordering.
  - Reversibility: medium, because splitting later means untangling the close rules from ordering.
- **Option C: one "Restaurant" server component, plus Platform and the two screen components.**
  - Pros: the simplest wiring.
  - Cons: every rule is in one place, and nothing can be built in parallel except the screens.
  - Reversibility: low.
- **Recommendation: Option A.** The rules change for different reasons (ordering during service, closing at the end of a visit), and the team's plan builds the diner screens, the kitchen board and the bill in parallel after the skeleton.

**Alternatives Rejected:** Option B and Option C, for the reasons above (see ADR-001).

## Assumptions & Open Questions

- `image` holds the emoji.
- Live updates keep one hour of events for catching up.
- Types and validation detail are left to Functional Design.
- A visit opens with the table's first order, so a table with no open visit is free.
- Cancelled orders count as orders when closing: a table whose orders were all cancelled can be closed with a $0.00 bill.
- Order numbers are one running sequence for the whole restaurant, shown as "#15".
