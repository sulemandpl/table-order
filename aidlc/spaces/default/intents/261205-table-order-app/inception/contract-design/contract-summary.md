# Contract Summary

The contracts between the four Units of the Table Order app, so the walking skeleton (U1) can be built first and the diner screens (U2), the kitchen board (U3) and the bill and close (U4) can then be built against it without waiting for each other.

Inputs:
- `unit-of-work.md` and `unit-of-work-dependency.md` (`inception/units-generation/`): the Units and every edge between them.
- `components.md` (`inception/domain-design/`): the entities and their owners.
- `requirements.md` (`inception/requirements-analysis/`): the rules and limits each contract carries.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". The brief names a React SPA, a Node/Express server, SQLite and Server-Sent Events, and says the app runs locally only. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- This stage asks no questions (`contract-design-questions.md`). The brief and the earlier answers settle every point.
- Edges from the edge block: U2, U3 and U4 each use U1. U4's edges to U2 and U3 are build order only, so they need no contract.
- Rules from FR1 to FR11 and NFR1 to NFR9, and from ADR-002 to ADR-006 in `decisions.md`.

## Contracts

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---|---|---|---|
| C1 | U1 `u1-walking-skeleton` (Menu) | U2 Menu and Cart; U3 availability panel | HTTP JSON (REST), sync | U1 |
| C2 | U1 `u1-walking-skeleton` (Tables) | U1 diner shell, U2, U3 board, U4 bill screen | HTTP JSON (REST), sync | U1 |
| C3 | U1 `u1-walking-skeleton` (Ordering) | U2 Cart and My orders; U3 board | HTTP JSON (REST), sync | U1 |
| C4 | U1 `u1-walking-skeleton` (LiveUpdates) | U1 shells, U2, U3, U4 | Server-Sent Events, async, with catch-up | U1 (event list); U4 owns the `table.closed` payload |
| C5 | U1 `u1-walking-skeleton` (Platform, Tables, Ordering, LiveUpdates) | U4 Billing | In-process server modules, one shared write transaction | U1 |
| C6 | U1 `u1-walking-skeleton` (DinerApp and StaffApp shells) | U2, U3, U4 screens | Shared React modules (screen slots, cart store, live client) | U1 |
| C7 | U4 `u4-bill-and-close` (Billing) | U4 Table bill screen; U1 diner shell via C4 | HTTP JSON (REST), sync | U4 |

There is no public or external API. Only the app's own screens call the server, on the local machine (brief; requirements, Constraints).

Every HTTP contract shares the conventions below.

## Shared Conventions

- **Base path:** every server route is under `/api`. The screen routes (`/table/:id`, `/table/:id/cart`, `/table/:id/orders`, `/staff`, `/staff/tables/:id`) serve `index.html` (Platform).
- **Money:** whole cents as integers (`priceCents`, `subtotalCents`, `totalCents`). Screens show them as USD, for example "$12.00".
- **Ids:** table ids are whole numbers from 1 to 10. Order numbers are one running whole number for the whole restaurant. Visit ids and idempotency keys are strings.
- **Statuses:** `PENDING`, `PREPARING`, `COMPLETED`, `CANCELLED`. Screens show them as the words Pending, Preparing, Completed and Cancelled.
- **Text:** every name and description is plain text. Screens render it as text, never as markup (NFR5).
- **Times:** ISO 8601 strings in UTC.
- **Validation:** a path id that is not a whole number (an order number, a table id) answers `VALIDATION_FAILED` (400) for orders, and `TABLE_NOT_FOUND` (404) for tables, as FR1.4 asks. A missing or wrongly typed body field (for example `visitId`) answers `VALIDATION_FAILED`. A malformed JSON body answers `VALIDATION_FAILED`. An unknown `/api` route or method answers 404 with code `NOT_FOUND`.
- **Error shape:** every refused or failed request answers with this body and a matching HTTP status:

```yaml
# shared-schema: ErrorBody
ErrorBody:
  type: object
  required: [error]
  properties:
    error:
      type: object
      required: [code, message]
      properties:
        code:
          type: string
          enum:
            - VALIDATION_FAILED      # 400: a malformed id, quantity, body or status step
            - TABLE_NOT_FOUND        # 404: a table id outside 1 to 10, or not a whole number (FR1.4)
            - ITEM_NOT_FOUND         # 404: an unknown menu item id
            - ORDER_NOT_FOUND        # 404: an unknown order, or an order of another table
            - ITEM_SOLD_OUT          # 409: one or more cart items sold out (FR3.3)
            - TABLE_CLOSED           # 409: the visit the phone saw is closed (FR10.7)
            - STATUS_CONFLICT        # 409: the order no longer has the status the caller saw (FR5.2, FR7.3)
            - ORDERS_STILL_OPEN      # 409: a close while an order is Pending or Preparing (FR10.2, FR10.7)
            - NO_ORDERS              # 409: a close of a table with no orders (FR10.3)
            - NOT_FOUND              # 404: an unknown /api route or method
            - INTERNAL_ERROR         # 500: anything unexpected, logged on the server
        message:
          type: string
          description: A plain sentence the screen can show as it is.
        details:
          type: object
          description: Extra data for some codes, listed with each operation.
```

## C1. Menu API

**Provider:** U1 (Menu). **Consumers:** U2 (Menu screen, the Cart's sold-out lines), U3 (Menu availability panel).

```yaml
openapi: 3.0.3
info:
  title: Table Order - Menu API (C1)
  version: 1.0.0
paths:
  /api/menu:
    get:
      summary: The 4 categories with their items, in seed order (FR1.1, FR1.2)
      responses:
        '200':
          description: The whole menu
          content:
            application/json:
              schema:
                type: object
                required: [categories]
                properties:
                  categories:
                    type: array
                    items: { $ref: '#/components/schemas/Category' }
  /api/menu/items/{itemId}/availability:
    put:
      summary: Staff mark an item sold out, or available again (FR8.1)
      parameters:
        - { name: itemId, in: path, required: true, schema: { type: string } }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [soldOut]
              properties:
                soldOut: { type: boolean }
      responses:
        '200':
          description: The item with its new mark. An item.availability_changed event is published in the same transaction (C4).
          content:
            application/json:
              schema: { $ref: '#/components/schemas/MenuItem' }
        '400': { description: VALIDATION_FAILED }
        '404': { description: ITEM_NOT_FOUND }
components:
  schemas:
    Category:
      type: object
      required: [id, name, position, items]
      properties:
        id: { type: string, example: starters }
        name: { type: string, example: Starters }
        position: { type: integer }
        items:
          type: array
          items: { $ref: '#/components/schemas/MenuItem' }
    MenuItem:
      type: object
      required: [id, categoryId, name, description, priceCents, image, soldOut, position]
      properties:
        id: { type: string, example: margherita-pizza }
        categoryId: { type: string }
        name: { type: string }
        description: { type: string }
        priceCents: { type: integer, minimum: 0, example: 1200 }
        image: { type: string, description: An emoji, example: "🍕" }
        soldOut: { type: boolean }
        position: { type: integer }
```

Setting a mark to the value it already has succeeds, and publishes no event.

## C2. Tables API

**Provider:** U1 (Tables). **Consumers:** the U1 diner shell (the "Table not found" check and the visit check on every load and reconnect), U2, U3 (the board's table list) and U4 (the bill screen's header).

```yaml
openapi: 3.0.3
info:
  title: Table Order - Tables API (C2)
  version: 1.0.0
paths:
  /api/tables:
    get:
      summary: The 10 tables, each with its open visit or none
      responses:
        '200':
          description: All tables, by id
          content:
            application/json:
              schema:
                type: object
                required: [tables]
                properties:
                  tables:
                    type: array
                    items: { $ref: '#/components/schemas/Table' }
  /api/tables/{tableId}:
    get:
      summary: One table; refuses an unknown or malformed id (FR1.4)
      parameters:
        - { name: tableId, in: path, required: true, schema: { type: string } }
      responses:
        '200':
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Table' }
        '404': { description: TABLE_NOT_FOUND }
  /api/tables/{tableId}/visits/{visitId}:
    get:
      summary: Is this visit still open? Asked by the diner shell on every load and reconnect (FR10.6)
      parameters:
        - { name: tableId, in: path, required: true, schema: { type: string } }
        - { name: visitId, in: path, required: true, schema: { type: string } }
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                required: [visitId, open, currentVisitId]
                properties:
                  visitId: { type: string }
                  open: { type: boolean }
                  currentVisitId: { type: string, nullable: true, description: The table's open visit now, or null when free }
        '404': { description: TABLE_NOT_FOUND only. A closed visit, or a visit id that never existed at this table, answers 200 with open false }
components:
  schemas:
    Table:
      type: object
      required: [id, label, currentVisitId]
      properties:
        id: { type: integer, minimum: 1, maximum: 10 }
        label: { type: string, example: Table 5 }
        currentVisitId: { type: string, nullable: true, description: null means the table is free (FR6.3) }
```

## C3. Order API

**Provider:** U1 (Ordering). **Consumers:** U2 (Cart: place; My orders: list and cancel), U3 (board and status moves).

```yaml
openapi: 3.0.3
info:
  title: Table Order - Order API (C3)
  version: 1.0.0
paths:
  /api/tables/{tableId}/orders:
    post:
      summary: Place the whole cart as one order (FR3), retry-safe by its key (FR3.4)
      parameters:
        - { name: tableId, in: path, required: true, schema: { type: string } }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [visitId, idempotencyKey, lines]
              properties:
                visitId:
                  type: string
                  nullable: true
                  description: The visit the phone last saw; null when it saw the table free (ADR-002)
                idempotencyKey:
                  type: string
                  minLength: 16
                  maxLength: 64
                  description: A random id per cart submission, unique across the restaurant; reused on a retry
                lines:
                  type: array
                  minItems: 1
                  maxItems: 12
                  items:
                    type: object
                    required: [itemId, quantity]
                    properties:
                      itemId: { type: string }
                      quantity: { type: integer, minimum: 1, maximum: 20 }
      responses:
        '201':
          description: The new order. An order.placed event is published in the same transaction.
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Order' }
        '200':
          description: A repeat of a key already used; the order first created, with its current status, whatever has changed since
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Order' }
        '400': { description: VALIDATION_FAILED (an empty cart, a quantity outside 1 to 20, the same item twice, a bad key) }
        '404': { description: TABLE_NOT_FOUND or ITEM_NOT_FOUND }
        '409':
          description: >
            ITEM_SOLD_OUT with details.soldOutItems [{itemId, name}]: nothing is placed (FR3.3).
            TABLE_CLOSED with details.currentVisitId: the visit the phone saw is closed, nothing is placed (FR10.7).
    get:
      summary: The table's orders for its current visit, newest first (FR4.1)
      parameters:
        - { name: tableId, in: path, required: true, schema: { type: string } }
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                required: [visitId, orders]
                properties:
                  visitId: { type: string, nullable: true }
                  orders:
                    type: array
                    items: { $ref: '#/components/schemas/Order' }
        '404': { description: TABLE_NOT_FOUND }
  /api/tables/{tableId}/orders/{number}/cancel:
    post:
      summary: The diner cancels a Pending order of their own table (FR5)
      parameters:
        - { name: tableId, in: path, required: true, schema: { type: string } }
        - { name: number, in: path, required: true, schema: { type: integer } }
      responses:
        '200':
          description: The order, now CANCELLED. An order.cancelled event is published.
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Order' }
        '400': { description: VALIDATION_FAILED for an order number that is not a whole number }
        '404': { description: TABLE_NOT_FOUND, or ORDER_NOT_FOUND (also for an order of another table) }
        '409': { description: STATUS_CONFLICT with details.currentStatus, when the order is no longer Pending (FR5.2) }
  /api/board:
    get:
      summary: Every table with its current visit's orders, for the kitchen board (FR6)
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                required: [tables]
                properties:
                  tables:
                    type: array
                    items:
                      type: object
                      required: [tableId, label, visitId, orders]
                      properties:
                        tableId: { type: integer }
                        label: { type: string }
                        visitId: { type: string, nullable: true, description: null shows the table as Free }
                        orders:
                          type: array
                          description: Oldest first, cancelled ones included
                          items: { $ref: '#/components/schemas/Order' }
  /api/orders/{number}/status:
    post:
      summary: Staff move an order one step forward; the first change wins (FR7, ADR-006)
      parameters:
        - { name: number, in: path, required: true, schema: { type: integer } }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [from, to]
              properties:
                from: { type: string, enum: [PENDING, PREPARING] }
                to: { type: string, enum: [PREPARING, COMPLETED] }
      responses:
        '200':
          description: The order with its new status. An order.status_changed event is published.
          content:
            application/json:
              schema: { $ref: '#/components/schemas/Order' }
        '400': { description: VALIDATION_FAILED for a skipped or backward step (FR7.2), a bad body, or an order number that is not a whole number }
        '404': { description: ORDER_NOT_FOUND }
        '409': { description: STATUS_CONFLICT with details.currentStatus, when another change came first (FR7.3) }
components:
  schemas:
    Order:
      type: object
      required: [number, tableId, visitId, status, isNew, placedAt, statusChangedAt, lines, subtotalCents]
      properties:
        number: { type: integer, example: 15 }
        tableId: { type: integer, description: Read through the visit, never stored twice }
        visitId: { type: string }
        status: { type: string, enum: [PENDING, PREPARING, COMPLETED, CANCELLED] }
        isNew: { type: boolean, description: True while PENDING (FR6.2) }
        placedAt: { type: string, format: date-time }
        statusChangedAt: { type: string, format: date-time }
        subtotalCents: { type: integer }
        lines:
          type: array
          items:
            type: object
            required: [itemId, itemName, unitPriceCents, quantity, lineTotalCents]
            properties:
              itemId: { type: string }
              itemName: { type: string, description: Copied at ordering (ADR-005) }
              unitPriceCents: { type: integer, description: Copied at ordering (ADR-005) }
              quantity: { type: integer, minimum: 1, maximum: 20 }
              lineTotalCents: { type: integer }
```

Rules the provider keeps, whatever the screens send (NFR5):
- The key check, the visit check, the sold-out check and the insert run in one write-locked transaction (ADR-002).
- A placement with `visitId: null` opens a visit, or joins the visit another phone at that table opened just before.
- A placement whose `visitId` is not the table's open visit gets `TABLE_CLOSED`.
- Prices are always re-read from Menu, never taken from the request (ADR-004).
- A key already stored replays its first order only when the request's table matches that order's table. A key reused at another table is refused as `VALIDATION_FAILED`. The replay does not compare the cart lines: the first order wins (FR3.4). U1's tests pin both cases.

## C4. Live Events

**Provider:** U1 (LiveUpdates holds the stream; Menu and Ordering publish). U4 (Billing) publishes `table.closed` through C5. **Consumers:** the U1 diner and staff shells, U2, U3, U4.

```yaml
asyncapi: 2.6.0
info:
  title: Table Order - Live Events (C4)
  version: 1.0.0
  description: >
    Server-Sent Events over GET /api/events. Each message's SSE id is its sequence number and its SSE
    event name is its type. Staff screens connect with ?scope=staff and receive every event. A diner's
    phone connects with ?tableId=<id> and receives its table's events and every item.availability_changed.
    On reconnect the client sends Last-Event-ID (or ?after=<sequence>) and ?streamId=<id>. The server
    replays what was missed, or sends stream.reload when it can't. The server sends a ": ping" comment
    every 15 seconds. Each event is written in its change's transaction and sent only after the commit
    (ADR-003). Events are kept for one hour.
channels:
  /api/events:
    subscribe:
      message:
        oneOf:
          - $ref: '#/components/messages/StreamHello'
          - $ref: '#/components/messages/StreamReload'
          - $ref: '#/components/messages/OrderPlaced'
          - $ref: '#/components/messages/OrderStatusChanged'
          - $ref: '#/components/messages/OrderCancelled'
          - $ref: '#/components/messages/ItemAvailabilityChanged'
          - $ref: '#/components/messages/TableClosed'
components:
  schemas:
    Envelope:
      type: object
      required: [sequence, streamId, type, tableId, at, data]
      properties:
        sequence: { type: integer, description: Increasing; also the SSE id }
        streamId: { type: string, description: Random per database (ADR-003) }
        type: { type: string }
        tableId: { type: integer, nullable: true, description: null for menu events }
        at: { type: string, format: date-time }
        data: { type: object }
  messages:
    StreamHello:
      name: stream.hello
      summary: Sent first on every connection; not stored, no sequence
      payload:
        type: object
        required: [streamId, lastSequence]
        properties:
          streamId: { type: string }
          lastSequence: { type: integer }
    StreamReload:
      name: stream.reload
      summary: The client's sequence is older than the oldest event kept, or its streamId differs. The client reloads its data over HTTP; a diner phone re-checks its visit (C2) first.
      payload:
        type: object
        required: [reason]
        properties:
          reason: { type: string, enum: [too-old, stream-changed] }
    OrderPlaced:
      name: order.placed
      payload:
        allOf:
          - $ref: '#/components/schemas/Envelope'
          - type: object
            properties:
              data:
                type: object
                required: [order]
                properties:
                  order: { description: The Order of C3 }
    OrderStatusChanged:
      name: order.status_changed
      payload:
        allOf:
          - $ref: '#/components/schemas/Envelope'
          - type: object
            properties:
              data:
                type: object
                required: [number, from, to, statusChangedAt]
                properties:
                  number: { type: integer }
                  from: { type: string, enum: [PENDING, PREPARING] }
                  to: { type: string, enum: [PREPARING, COMPLETED] }
                  statusChangedAt: { type: string, format: date-time }
    OrderCancelled:
      name: order.cancelled
      payload:
        allOf:
          - $ref: '#/components/schemas/Envelope'
          - type: object
            properties:
              data:
                type: object
                required: [number, statusChangedAt]
                properties:
                  number: { type: integer }
                  statusChangedAt: { type: string, format: date-time }
    ItemAvailabilityChanged:
      name: item.availability_changed
      payload:
        allOf:
          - $ref: '#/components/schemas/Envelope'
          - type: object
            properties:
              data:
                type: object
                required: [itemId, soldOut]
                properties:
                  itemId: { type: string }
                  soldOut: { type: boolean }
    TableClosed:
      name: table.closed
      summary: Published by U4 Billing; the U1 diner shell resets every open phone at the table (FR10.6)
      payload:
        allOf:
          - $ref: '#/components/schemas/Envelope'
          - type: object
            properties:
              data:
                type: object
                required: [visitId, closedAt]
                properties:
                  visitId: { type: string }
                  closedAt: { type: string, format: date-time }
```

Rules every client keeps:
- Apply events idempotently: skip any event whose sequence is not above the last one applied.
- Show the reconnecting banner while the connection is down, and reconnect by itself (NFR2).
- After `stream.reload`, reload over HTTP. A diner phone re-checks its visit through C2 first.

## C5. Server Module Contract (U1 to U4)

**Provider:** U1. **Consumer:** U4 (Billing). This is how a server component plugs in, so U4 adds only its own new folder and changes no U1 file.

```yaml
# shared-schema: server component modules (TypeScript, in-process)
ServerComponentModule:
  location: server/components/<name>/index.ts
  discovery: >
    At start-up Platform mounts every folder under server/components that has an index.ts, in name order.
    A missing folder (Billing before U4) is simply not mounted.
  exports:
    default:
      name: string                                   # for example "billing"
      createTables: (db) => void                     # optional; idempotent (CREATE TABLE IF NOT EXISTS)
      seed: (tx) => void                             # optional; run once, recorded in AppMeta (FR11.2, FR11.3)
      router: (ctx: ServerContext) => express.Router # mounted under /api
ServerContext:
  db: the one SQLite connection
  config: { port: number, dbFile: string }           # from PORT and DB_FILE
  withWriteTransaction: "<T>(fn: (tx) => T) => T"    # BEGIN IMMEDIATE; commits, or rolls back on throw; events stream after commit
  withReadTransaction: "<T>(fn: (tx) => T) => T"
  services:
    tables:
      getTable: (tx, tableId) => Table | null
      getCurrentVisitId: (tx, tableId) => string | null
      getOrOpenVisit: (tx, tableId) => string            # used by Ordering when a placement saw the table free
      isVisitOpen: (tx, tableId, visitId) => boolean
    menu:
      getItems: (tx, itemIds) => MenuItem[]             # used by Ordering to check sold-out marks and copy names and prices
      closeVisit: (tx, visitId) => { closedAt: string }   # only Billing calls it, inside its write transaction; throws AppError TABLE_CLOSED (409) if the visit is already closed
    ordering:
      listVisitOrders: (tx, visitId) => Order[]      # oldest first, cancelled ones included; the Order of C3
    liveUpdates:
      publish: (tx, { type, tableId, data }) => void # writes the event row in tx; streamed after commit
  errors:
    AppError: "new AppError(code, message, httpStatus, details?)"  # Platform turns it into ErrorBody
```

Rules:
- A component writes only its own tables. It reads another component's data only through `ctx.services`.
- A service call that takes `tx` never opens its own transaction.

## C6. Screen Shell Contract (U1 to U2, U3 and U4)

**Provider:** U1 (DinerApp and StaffApp shells). **Consumers:** U2, U3, U4. Each screen has its own file, which U1 creates as a placeholder. A later Unit replaces only its own screen's files, so Bolts 2 and 3 never edit the same lines.

```yaml
# shared-schema: React shell slots and shared client modules
ScreenSlots:
  - { route: "/table/:tableId", file: client/src/screens/diner/MenuScreen.tsx, owner: U2 }
  - { route: "/table/:tableId/cart", file: client/src/screens/diner/CartScreen.tsx, owner: U2 }
  - { route: "/table/:tableId/orders", file: client/src/screens/diner/MyOrdersScreen.tsx, owner: U2 }
  - { route: "/staff", file: client/src/screens/staff/KitchenBoardScreen.tsx, owner: U3 }
  - { route: "/staff/tables/:tableId", file: client/src/screens/staff/TableBillScreen.tsx, owner: U4 }
  contract: >
    Each file default-exports a React component with props { tableId?: number }. The shell renders it
    inside the header and (for diner routes) above the bottom tab bar, and only after the table check
    passed. U1's placeholder shows the screen's heading only.
SharedClientModules:
  client/src/api/client.ts:
    owner: U1
    exports: "apiGet<T>(path), apiSend<T>(method, path, body) - throw ApiError { status, code, message, details }"
  client/src/live/useLiveEvents.ts:
    owner: U1
    exports: "useLiveEvents({ scope: 'staff' } | { tableId }, onEvent) -> { connected: boolean, ready: boolean }"
    rules: >
      The hook keeps the last sequence and streamId, reconnects by itself, and skips any event whose
      sequence is not above the last one applied, so consumers never see a duplicate. It passes
      stream.reload to onEvent as { type: 'stream.reload', reason }; each screen then reloads its own data.
      On a first connection it also passes { type: 'stream.reload', reason: 'first-connect' } right after
      stream.hello, so every screen loads its data only once the stream is open and loses nothing in between.
      The diner shell also re-checks the visit (C2) on stream.reload. stream.hello is handled inside the hook.
  client/src/cart/cartStore.ts:
    owner: U1
    storageKey: "table-order:cart:<tableId>"   # browser local storage, per device and table (ADR-004)
    state: "{ tableId, visitId: string|null, lines: [{ itemId, quantity }], submissionKey: string|null }"
    exports: "useCart(tableId) -> { lines, count, add, setQuantity, remove, beginSubmission, finishSubmission, clear }"
    rules: quantity 1 to 20; beginSubmission reuses submissionKey until finishSubmission or clear (FR3.4)
  client/src/shell/DinerShell.tsx:
    owner: U1
    provides: table check, bottom tab bar with cart count, reconnecting banner, "This table was closed" reset (FR10.6)
  client/src/shell/StaffShell.tsx:
    owner: U1
    provides: staff header with "● Live", reconnecting state
  client/src/styles/tokens.css:
    owner: U1
    provides: the refined mockups' design tokens (shared.css); no Unit after U1 edits it
  screen styles:
    rule: each screen keeps its styles in its own file beside it, for example client/src/screens/diner/MenuScreen.css, owned by that screen's Unit
  test/helpers/server.ts:
    owner: U1
    exports: "startTestServer({ port, dbFile }) -> { baseUrl, stop }; resetDb(dbFile)"
    rule: later Units use it as it is and keep their own fixtures in their own test folders (test/<unit>/, e2e/<unit>/)
```

## C7. Billing API (U4)

**Provider:** U4 (Billing). **Consumers:** the U4 Table bill screen. The U1 diner shell reacts to the `table.closed` event (C4), not to this API.

```yaml
openapi: 3.0.3
info:
  title: Table Order - Billing API (C7)
  version: 1.0.0
paths:
  /api/tables/{tableId}/bill:
    get:
      summary: The current visit's bill, listed per order, with the table total (FR9)
      parameters:
        - { name: tableId, in: path, required: true, schema: { type: string } }
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                required: [tableId, visitId, orders, totalCents, openOrders, orderCount, canClose]
                properties:
                  tableId: { type: integer }
                  visitId: { type: string, nullable: true, description: null when the table is free }
                  orders:
                    type: array
                    description: Non-cancelled orders, oldest first, with lines and subtotalCents (FR9.1, FR9.2)
                    items: { description: The Order of C3 }
                  totalCents: { type: integer, description: Sum of the orders' subtotals }
                  openOrders:
                    type: array
                    description: Numbers of orders still Pending or Preparing (FR9.3)
                    items: { type: integer }
                  orderCount: { type: integer, description: All orders of the visit, cancelled ones included (FR10.3) }
                  canClose: { type: boolean, description: orderCount > 0 and openOrders is empty }
        '404': { description: TABLE_NOT_FOUND }
  /api/tables/{tableId}/close:
    post:
      summary: Close the finished table; one write-locked transaction with its event (FR10, ADR-002)
      parameters:
        - { name: tableId, in: path, required: true, schema: { type: string } }
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [visitId]
              properties:
                visitId: { type: string, description: The visit the bill screen showed }
      responses:
        '200':
          description: Closed. A table.closed event is published in the same transaction.
          content:
            application/json:
              schema:
                type: object
                required: [tableId, visitId, closedAt]
                properties:
                  tableId: { type: integer }
                  visitId: { type: string }
                  closedAt: { type: string, format: date-time }
        '400': { description: VALIDATION_FAILED for a missing or non-string visitId }
        '404': { description: TABLE_NOT_FOUND }
        '409':
          description: >
            Checked in this order, and the first that applies answers: TABLE_CLOSED when visitId is no longer
            the open visit; then ORDERS_STILL_OPEN; then NO_ORDERS.
            ORDERS_STILL_OPEN with details.openOrders (an order that arrived first is named, FR10.7).
            NO_ORDERS (FR10.3).
```

## Contract Ownership Rules

- **U1 owns C1 to C6.** It builds them in Bolt 1, with tests, before any other Unit starts. U4 owns C7 and the `table.closed` payload in C4.
- **Changes are additive only.** A provider may add an optional field, a new endpoint or a new event type. Consumers ignore fields and event types they don't know.
- **Breaking changes** (renaming or removing a field, changing a meaning or a status code) are not made during this build. If one is unavoidable, the team agrees it at the next Unit sign-off, and every consumer Unit changes in the same Bolt.
- **The provider's tests pin the contract.** U1's integration tests call every C1 to C4 operation and check each error code listed. U4's tests do the same for C7.
- **Retry safety:** only placement retries automatically, with its key. Cancel, status moves, sold-out marks and close are never retried by themselves: a refusal is shown, then the current state is reloaded.
- **Timeouts:** the client waits 10 seconds for any HTTP call, then shows the operation's "not placed" or "try again" state. The live stream retries 1 second after a drop and every 1 second after that, with no growing wait, because the app runs on the local machine. Missed events are replayed the moment the connection opens, so a screen is current within 2 seconds of the network coming back (NFR2).

## Open Questions

| Contract | Question | Blocks |
|---|---|---|
| — | None. Every point is settled by the brief, the earlier answers or the conventions above. | — |

## Assumptions & Open Questions

The AI chose the recommended option for each point below. The team accepts the list at the gate, or turns an item back into a question.
- Server and client code is TypeScript, as the team's `mockup-match.spec.ts` file name suggests. [assumption]
- Menu item ids and category ids are readable slugs, such as `margherita-pizza`. [assumption]
- A cart sends each item once; the same item twice in one request is refused as `VALIDATION_FAILED`. [assumption]
- The server sends a stream heartbeat every 15 seconds, and clients time out an HTTP call after 10 seconds. [assumption]
- The bill lists orders oldest first, and My orders newest first (FR4.1). [assumption]
