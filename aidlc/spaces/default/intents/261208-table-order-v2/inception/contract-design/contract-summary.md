# Contract Summary: Table Order v2

The contracts v2's Units build against. v1's contracts C1 to C7 (`aidlc/spaces/default/intents/261205-table-order-app/inception/contract-design/contract-summary.md`, never edited) stay in force; this file extends them and adds C8 to C18. Where v2 changes a v1 operation, the change is restated here.

## Sources

- Initial description: "Build Table Order v2 from ideas/table-order-v2/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The team's answers in `contract-design-questions.md`: extend v1's contracts, new ones from C8 [Q1]; a slot registry for mount points [Q2]; new specific error codes [Q3]; `lineId` and options as choice ids priced on the server [Q4]; no blind retries [Q5]; a `staff.signed_out` event [Q6]; each contract pinned by its provider Unit's tests [Q7].
- The approved Units (`inception/units-generation/unit-of-work.md`, `unit-of-work-dependency.md`), the component catalogue and decisions (`inception/domain-design/`, ADR-007 to ADR-018), and the requirements FR1 to FR13, NFR1 to NFR9.

## Contracts

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---|---|---|---|
| C8 | U5 `u5-foundation` (StaffAccess) | U5 PIN screen and staff shell; every staff route and the staff stream | HTTP JSON (REST), sync, with a cookie | U5 |
| C9 | U5 `u5-foundation` (Menu) | U5 diner screens; U6 allergy marks and special card; U8 alternatives | HTTP JSON (REST), sync; extends v1's C1 | U5 |
| C10 | U5 `u5-foundation` (Ordering, Billing) | U5 Cart, My orders, kitchen board, table bill; U8; U9 | HTTP JSON (REST), sync; extends v1's C3 and C7 | U5 |
| C11 | U5 `u5-foundation` (Specials) | U6 special card and Specials screen | HTTP JSON (REST), sync | U5 |
| C12 | U5 `u5-foundation` (Calls) | U5 🛎 sheet; U7 call chips | HTTP JSON (REST), sync | U5 |
| C13 | U5 `u5-foundation` (LiveUpdates holds the stream and the event list) | every diner and staff screen, U5 to U9 | Server-Sent Events, async, with catch-up; extends v1's C4 | U5 for the list and the envelope; each publisher for its payloads |
| C14 | U5 `u5-foundation` (Platform and every changed component) | U8 Recovery; U9 Ratings and SalesReport | In-process server services in the caller's transaction; extends v1's C5 | U5; U9 adds and owns the Tables and Billing read answers it needs |
| C15 | U5 `u5-foundation` (DinerApp and StaffApp) | U6, U7, U8, U9 screens | Shared React modules and the slot registry; extends v1's C6 | U5 |
| C16 | U8 `u8-order-recovery` (Recovery) | U8 kitchen marks and diner offer | HTTP JSON (REST), sync | U8 |
| C17 | U9 `u9-ratings-and-sales` (Ratings) | U9 rating smileys and Ratings screen | HTTP JSON (REST), sync | U9 |
| C18 | U9 `u9-ratings-and-sales` (SalesReport) | U9 Sales screens | HTTP JSON (REST), sync | U9 |

There is no public or external API. Only the app's own screens call the server, on the restaurant's network (NFR9).

## Shared Conventions

Every v1 convention stays: base path `/api`, money in whole cents, plain-text names, ISO 8601 times in UTC, the `ErrorBody` shape, `VALIDATION_FAILED` for malformed input, `NOT_FOUND` for unknown routes. v2 adds:

- **Staff routes:** every route marked `staff: true` below, and v1's staff routes (C1 availability, C3 board and status, C7 bill and close, C4 `?scope=staff`), answer `SIGN_IN_REQUIRED` (401) with no data and no change without a valid sign-in cookie (FR1.2). Diner routes stay open (FR1.6).
- **Ids:** `lineId`, `optionGroupId`, `choiceId`, `runId`, `offerId`, `callId` and `phoneId` are strings. Item ids stay strings as in v1.
- **Allergens:** one of the 14 codes `celery, gluten, crustaceans, eggs, fish, lupin, milk, molluscs, mustard, tree-nuts, peanuts, sesame, soya, sulphites`; screens show their names.
- **Local days:** a `date` is `YYYY-MM-DD` in the restaurant's local time (NFR7).
- **Repeats:** every write that a repeated tap could send twice is safe to repeat: placing an order keeps v1's submission key; a call, a Done, a rating, an offer answer and a launch each answer with the current state when already applied, or with their own conflict code (NFR8).
- **Failures:** the server never retries. Screens retry only placing an order, with the same submission key; any other failed call shows the `message` and leaves the screen as it was [Q5].
- **Unknown fields:** consumers ignore fields they do not know, so additive changes are safe.

```yaml
# shared-schema: ErrorBody codes added by v2 (v1's codes all stay)
ErrorCodeV2:
  type: string
  enum:
    - SIGN_IN_REQUIRED          # 401: a staff route or the staff stream without a valid sign-in (FR1.2)
    - WRONG_PIN                 # 401: the PIN does not match; details.triesLeft (FR1.5)
    - TOO_MANY_TRIES            # 429: 5 wrong PINs in a row; details.waitSeconds (FR1.5)
    - OPTIONS_INVALID           # 400: a choice not in the dish's groups, or a one-choice group without exactly one (FR5.1)
    - SPECIAL_NOT_RUNNING       # 409: an order or end for a special that is not running; details.itemId (FR7.3, FR7.4)
    - NOT_ENOUGH_PORTIONS       # 409: an order asking for more than is left; details.itemId, details.left (FR7.3)
    - SPECIAL_ALREADY_RUNNING   # 409: a launch while one runs; details.running.name (FR7.5)
    - OFFER_SETTLED             # 409: an answer to a settled offer; details.offer shows what was chosen (FR8.7)
    - CALL_ALREADY_OPEN         # 409: a call of that type is already open at the table; details.call; the screen shows "Staff are on the way" (FR9.2)
    - RATING_NOT_ALLOWED        # 409: a dish not on the table's latest closed visit, or a new visit has opened (FR11.4)
    - LINE_NOT_FOUND            # 404: a line id not on the order
```

A field outside its range answers `VALIDATION_FAILED` with `details.field` and the range, naming the field (NFR2).

## C8. Staff Access API

**Provider:** U5 (StaffAccess). **Consumers:** the U5 PIN screen and staff shell. The cookie is `staff_session`: random, HTTP-only, `SameSite=Strict`, `Path=/`, max age 12 hours; the server keeps only its hash (ADR-009).

```yaml
openapi: 3.0.3
info:
  title: Table Order v2 - Staff Access API (C8)
  version: 2.0.0
paths:
  /api/staff/session:
    get:
      summary: Is this browser signed in? Never answers 401, so the PIN screen can ask.
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                required: [signedIn]
                properties:
                  signedIn: { type: boolean }
                  expiresAt: { type: string, format: date-time, nullable: true }
    post:
      summary: Sign in with the PIN (FR1.2, FR1.4, FR1.5)
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [pin]
              properties:
                pin: { type: string, pattern: '^[0-9]{4,6}$' }
      responses:
        '200': { description: 'Signed in; Set-Cookie staff_session. Body { signedIn: true, expiresAt }' }
        '400': { description: VALIDATION_FAILED (not 4 to 6 digits) }
        '401': { description: 'WRONG_PIN, details { triesLeft }' }
        '429': { description: 'TOO_MANY_TRIES, details { waitSeconds }; the PIN is not checked' }
    delete:
      summary: Sign out; ends the sign-in at once and closes this browser's staff streams with staff.signed_out (FR1.4)
      responses:
        '204': { description: Signed out (also when already signed out) }
```

Rules:
- The PIN is compared in constant time and never logged or echoed.
- **Start-up (FR1.3):** StaffAccess reads `STAFF_PIN` when Platform starts it, before the server listens: unset makes a random 6-digit PIN printed once; a value that is not 4 to 6 digits stops start-up with a message naming `STAFF_PIN`.
- **Wrong tries (FR1.5):** counted per connection address (the socket's own address, trusting no forwarded header; `npm start` serves the screens from Express itself, so there is no proxy in front). Wrong tries in a row are counted; the 5th starts a 30-second wait, and `waitSeconds` is the whole seconds left of it, rounded up. When the wait ends the count starts again at 0; a correct PIN also resets it.
- **Signing in again** while signed in ends the old sign-in and sets a new cookie.

## C9. Menu API (v2 additions to C1)

**Provider:** U5 (Menu). **Consumers:** U5 Menu, Cart and options sheet; U6 allergy marks and special card; U8 (through C14).

- `GET /api/menu` keeps its shape. Each item gains the fields below. Special dishes are left out unless their special is running; a running special appears in its category with `special` set.
- `PUT /api/menu/items/{itemId}/availability` (v1's sold-out mark) becomes `staff: true`.

```yaml
# shared-schema: MenuItem fields added by v2 (C1's MenuItem keeps every v1 field)
MenuItemV2:
  allergens: { type: array, items: { $ref: '#/AllergenCode' }, description: Sorted by code; may be empty (FR4.1) }
  prepMinutes: { type: integer, minimum: 1, maximum: 120 }
  optionGroups:
    type: array
    items:
      type: object
      required: [optionGroupId, name, kind, choices]
      properties:
        optionGroupId: { type: string }
        name: { type: string }                       # e.g. "Spice level"
        kind: { type: string, enum: [one, several] } # one: exactly one chosen, the first by default
        choices:
          type: array
          items:
            type: object
            required: [choiceId, name, priceCents]
            properties:
              choiceId: { type: string }
              name: { type: string }
              priceCents: { type: integer, minimum: 0 }
  special:
    nullable: true
    type: object
    required: [runId, endsAt, left]
    properties:
      runId: { type: string }
      endsAt: { type: string, format: date-time }
      left: { type: integer, minimum: 0 }
```

## C10. Order and Bill API (v2 changes to C3 and C7)

**Provider:** U5 (Ordering, Billing). **Consumers:** U5 Cart, My orders, kitchen board and table bill; U8 and U9 read orders through C14.

- `POST /api/tables/{tableId}/orders` keeps its path, submission key and `visitId`. Each line now sends `{ itemId, quantity, choiceIds }`; `choiceIds` may be absent for a dish with no groups. The server checks the choices, prices each line as (dish + choices) × quantity, copies names and prices, and takes special portions in the same transaction. New refusals: `OPTIONS_INVALID`, `SPECIAL_NOT_RUNNING`, `NOT_ENOUGH_PORTIONS`. v1's 1 to 12 lines and 1 to 20 quantity stay (FR5.5).
- Every `Order` the server sends (C3 responses, `/api/board`, C7 bill, `order.placed`) has lines in the shape below. A v1 client that ignores the new fields still sees the same `itemId`, `name`, `quantity`, `priceCents` and `lineTotalCents`.
- `GET /api/board`, `POST /api/orders/{number}/status`, `GET /api/tables/{tableId}/bill` and `POST /api/tables/{tableId}/close` become `staff: true`. Their bodies keep v1's shape with the line fields below; removed lines are left out of every total.

```yaml
# shared-schema: OrderLine as sent by v2
OrderLine:
  type: object
  required: [lineId, itemId, name, quantity, unitPriceCents, priceCents, lineTotalCents, options, state]
  properties:
    lineId: { type: string, description: Stable per line; v1 lines get one when copied (FR5.6) }
    itemId: { type: string }
    name: { type: string }
    quantity: { type: integer, minimum: 1, maximum: 20 }
    unitPriceCents: { type: integer, description: Dish price plus chosen options }
    priceCents: { type: integer, description: Same as v1 - the dish price copied at ordering }
    lineTotalCents: { type: integer, description: unitPriceCents x quantity; 0 for a removed line }
    options:
      type: array
      items:
        type: object
        required: [groupName, choiceName, priceCents]
        properties:
          groupName: { type: string }
          choiceName: { type: string }
          priceCents: { type: integer }
    state: { type: string, enum: [active, changed, removed], description: changed is the new line a swap added; removed is a line taken off }
    removedReason: { type: string, enum: [unavailable, diner, swapped], nullable: true }
    replacedBy: { type: string, nullable: true, description: For a line removed by a swap, the lineId of the new line }
```

Line rules:
- **A swap** keeps the old line, marked `removed` with `removedReason: swapped` and `replacedBy`, and adds a new line with its own `lineId` and `state: changed`, the old quantity, carried options and copied prices. The kitchen ticket shows the new line with "Changed"; My orders and the bill show only active and changed lines.
- **A removal** marks the line `removed` with its reason; it is kept for the record and shows on My orders as "Removed: unavailable" when the reason is `unavailable`.
- **Totals** (order, bill, takings in C18) count only active and changed lines; cancelled orders count nothing, as in v1.
- **Special portions:** when a line of the running special's dish is taken off (a diner cancel, a removal or a swap away) while that same special run is still running, its quantity goes back to `left`. Lines of an ended run return nothing.

## C11. Specials API

**Provider:** U5 (Specials). **Consumers:** U6 special card (diner) and Specials screen (staff).

```yaml
openapi: 3.0.3
info:
  title: Table Order v2 - Specials API (C11)
  version: 2.0.0
paths:
  /api/specials:
    get:
      summary: The special dishes that come with the app, and the running special if any (staff, FR7.1)
      x-staff: true
      responses:
        '200':
          content:
            application/json:
              schema:
                type: object
                required: [dishes, running]
                properties:
                  dishes: { type: array, items: { description: MenuItem with the C9 fields } }
                  running: { $ref: '#/components/schemas/SpecialRun', nullable: true }
  /api/specials/run:
    post:
      summary: Launch a special (staff, FR7.1, FR7.5)
      x-staff: true
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [itemId, minutes, portions]
              properties:
                itemId: { type: string }
                minutes: { type: integer, minimum: 5, maximum: 120 }
                portions: { type: integer, minimum: 1, maximum: 99 }
      responses:
        '201': { description: 'The SpecialRun; publishes special.launched' }
        '400': { description: VALIDATION_FAILED with the range }
        '404': { description: ITEM_NOT_FOUND (not a special dish) }
        '409': { description: SPECIAL_ALREADY_RUNNING }
    delete:
      summary: End the running special now (staff)
      x-staff: true
      responses:
        '200': { description: 'The ended SpecialRun; publishes special.ended with reason "staff"' }
        '409': { description: SPECIAL_NOT_RUNNING }
components:
  schemas:
    SpecialRun:
      type: object
      required: [runId, itemId, name, startedAt, endsAt, portions, left]
      properties:
        runId: { type: string }
        itemId: { type: string }
        name: { type: string }
        startedAt: { type: string, format: date-time }
        endsAt: { type: string, format: date-time }
        portions: { type: integer }
        left: { type: integer }
```

Diners see the running special through `GET /api/menu` (C9) and the `special.*` events; there is no diner route here. A check on the server ends a special within 1 second of `endsAt`, and an order that takes the last portion ends it in the same transaction (FR7.4).

## C12. Calls API

**Provider:** U5 (Calls). **Consumers:** U5 🛎 sheet (diner); U7 call chips (staff).

```yaml
openapi: 3.0.3
info:
  title: Table Order v2 - Calls API (C12)
  version: 2.0.0
paths:
  /api/tables/{tableId}/calls:
    get:
      summary: The table's open calls for its open visit (diner)
      responses:
        '200': { description: '{ calls: TableCall[] }' }
        '404': { description: TABLE_NOT_FOUND }
    post:
      summary: Call the waiter or ask for the bill (diner, FR9.1, FR9.2)
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [type, visitId]
              properties:
                type: { type: string, enum: [waiter, bill] }
                visitId: { type: string }
      responses:
        '201': { description: 'The new TableCall; publishes call.opened' }
        '409': { description: 'CALL_ALREADY_OPEN with details.call (nothing changes; the screen shows "Staff are on the way"), or TABLE_CLOSED' }
  /api/calls:
    get:
      summary: Every open call, for the kitchen board (staff)
      x-staff: true
      responses:
        '200': { description: '{ calls: TableCall[] }' }
  /api/calls/{callId}/done:
    post:
      summary: Done (staff, FR9.2)
      x-staff: true
      responses:
        '200': { description: 'The call, now done; publishes call.done. Repeating it answers 200 with the same call' }
        '404': { description: NOT_FOUND (no such call) }
components:
  schemas:
    TableCall:
      type: object
      required: [callId, tableId, visitId, type, openedAt, doneAt]
      properties:
        callId: { type: string }
        tableId: { type: integer }
        visitId: { type: string }
        type: { type: string, enum: [waiter, bill] }
        openedAt: { type: string, format: date-time }
        doneAt: { type: string, format: date-time, nullable: true }
```

Closing the table (C7) ends every open call in the same transaction and publishes `call.done` for each with `reason: "closed"` (FR9.3).

## C13. Live Events (v2 additions to C4)

**Provider:** U5 (LiveUpdates holds the stream and registers every name below in the live client's list). Each publisher owns its payload. Every event keeps C4's envelope, catch-up and one-hour keep.

```yaml
asyncapi: 2.6.0
info:
  title: Table Order v2 - Live Events added (C13)
  version: 2.0.0
  description: >
    Same stream and envelope as C4. ?scope=staff now needs the staff_session cookie (else 401
    SIGN_IN_REQUIRED before the stream opens). Each open staff stream re-checks its sign-in at every
    15-second keep-alive; when the sign-in has ended or expired it sends staff.signed_out and closes.
    Diner streams receive their table's events plus every special.* event; staff streams receive all.
channels:
  /api/events:
    subscribe:
      message:
        oneOf:
          - { name: special.launched, publisher: U5 Specials, tableId: null, data: '{ run: SpecialRun, item: MenuItem }' }
          - { name: special.portions_changed, publisher: U5 Specials, tableId: null, data: '{ runId, left }' }
          - { name: special.ended, publisher: U5 Specials, tableId: null, data: '{ runId, itemId, reason: sold-out | time-up | staff }' }
          - { name: order.line_swapped, publisher: U5 Ordering, data: '{ number, oldLineId, line: OrderLine, totalCents }' }
          - { name: order.line_removed, publisher: U5 Ordering, data: '{ number, lineId, reason: unavailable | diner, totalCents, orderStatus }' }
          - { name: call.opened, publisher: U5 Calls, data: '{ call: TableCall }' }
          - { name: call.done, publisher: U5 Calls, data: '{ callId, type, doneAt, reason: staff | closed }' }
          - { name: staff.signed_out, publisher: U5 StaffAccess, tableId: null, data: '{}', note: Sent only on the staff stream being closed; not stored }
          - { name: recovery.offered, publisher: U8 Recovery, data: '{ offer: RecoveryOffer }' }
          - { name: recovery.settled, publisher: U8 Recovery, data: '{ offerId, outcome: swapped | removed | kept | closed, by: diner | timeout | order-finished }' }
          - { name: ratings.saved, publisher: U9 Ratings, tableId: null, data: '{ itemId, date }', note: Staff stream only }
```

`order.placed` and `order.status_changed` keep v1's payloads with the C10 line shape. An order cancelled because its last line was removed publishes `order.line_removed` with `orderStatus: CANCELLED`, then v1's `order.cancelled`. U8 and U9 register no names: U5 already registers theirs, so a screen built before them drops nothing.

## C14. Server Module Contract (v2 additions to C5)

**Provider:** U5. **Consumers:** U8 (Recovery), U9 (Ratings, SalesReport). Every C5 rule stays: a component writes only its own tables and reads others only through `ctx.services`, inside the caller's transaction.

```yaml
# shared-schema: server component modules, v2 additions
ServerComponentModuleV2:
  dataSteps:                                         # optional; replaces seed for v2 changes
    type: array
    items: { id: "<component>:<n>", run: "(tx) => void" }
    rules: >
      Platform runs steps component by component in this order: tables, menu, specials, ordering,
      then every other component in name order; within a component, by n. Each step's id is recorded
      in AppMeta under "step:<id>" and never runs twice. Steps only add tables, columns with defaults
      and rows. A failing step stops start-up and rolls back.
  staffRouter: "(ctx) => express.Router"             # optional; mounted under /api behind the staff check
ServerContextV2:
  services:
    staffAccess:
      requireStaff: express middleware               # 401 SIGN_IN_REQUIRED; used by v1 components for their staff routes
    menu:
      getItemFacts: (tx, itemIds) => "{ itemId, categoryId, allergens, prepMinutes, optionGroups, priceCents, soldOut, isSpecial }[]"
      priceWithChoices: (tx, itemId, choiceIds) => "{ unitPriceCents, options } | throws OPTIONS_INVALID"
      setSoldOut: (tx, itemId, soldOut) => void       # publishes item.availability_changed, as v1's route does
    specials:
      takePortions: (tx, itemId, quantity) => void   # throws SPECIAL_NOT_RUNNING or NOT_ENOUGH_PORTIONS
    ordering:
      listOpenOrdersWithItem: (tx, itemId) => Order[] # Pending or Preparing, holding an active line of itemId
      swapLine: (tx, number, lineId, { itemId, choiceIds }) => Order    # C10 swap rule; publishes order.line_swapped
      removeLine: (tx, number, lineId, reason) => Order                 # last line cancels the order; publishes order.line_removed
      # swapLine and removeLine throw AppError: ORDER_NOT_FOUND; LINE_NOT_FOUND (also for a line already removed);
      # STATUS_CONFLICT (order Completed or Cancelled); ITEM_SOLD_OUT (swap to a sold-out dish);
      # VALIDATION_FAILED with details.reason "dearer" (the new line would cost more, FR8.8)
      onStatusChange: "(listener: (tx, { number, tableId, from, to }) => void) => void"  # every change, cancels included
      listVisitOrders: (tx, visitId) => Order[]      # v1's, now with C10 lines
    calls:
      endForVisit: (tx, visitId) => void             # Billing calls it when closing
    tables:                                          # added and owned by U9
      listClosedVisits: (tx, fromIso, toIso) => "{ visitId, tableId, openedAt, closedAt }[]"
      isLatestVisit: (tx, tableId, visitId) => boolean
    billing:                                         # added and owned by U9
      getVisitBill: (tx, visitId) => "{ lines, totalCents }"  # open or closed visit, same rules
```

Rules:
- `swapLine` and `removeLine` are the only ways to change a placed order's lines (ADR-011).
- `onStatusChange` listeners run inside the change's transaction; a listener that throws rolls the change back.
- **U9's additions:** U9 adds `listClosedVisits` in a new file `server/components/tables/closedVisits.ts` and `getVisitBill` in a new file `server/components/billing/visitBill.ts`, and one line each to the service lists in `server/components/tables/index.ts` and `server/components/billing/index.ts`. It touches no other file of U5 or v1. (`isLatestVisit` is in the same new Tables file.)

## C15. Screen Contract (v2 additions to C6)

**Provider:** U5 (DinerApp, StaffApp). **Consumers:** U6, U7, U8, U9 screens.

```yaml
# shared-schema: slot registry and shared client modules, v2
Slot:
  component: "client/src/slots/Slot.tsx - <Slot name='...' {...props} />"
  discovery: >
    Each file under client/src/slots/<slot-name>/ default-exports a React component taking the slot's
    props. Vite finds them at build time (import.meta.glob); they render in file-name order, so each
    Unit names its files <nn>-<unit>-<what>.tsx. An empty slot renders nothing. Several fillers in one
    slot render one after another; in app-overlay they stack with the newest on top, each closable on
    its own. cart-add-notice is a gate: each filler exports check(lines, ctx) returning a notice or
    null; the Cart shows the first notice found and adds or places only after onConfirm, or at once
    when every check returns null. The "My orders card" mount point named in Units Generation is the
    my-orders-line slot, filled once per line of each card.
  slots:
    - { name: menu-top, where: Menu, above the category pills, props: "{ tableId }", filled_by: U6 special card }
    - { name: menu-card, where: each Menu card, beside the price row, props: "{ tableId, item: MenuItem }", filled_by: U6 allergy mark }
    - { name: cart-add-notice, where: options sheet and Cart, before adding or placing, props: "{ tableId, lines, onConfirm, onBack }", filled_by: U6 unsafe-dish warning }
    - { name: app-overlay, where: above every diner tab, below the header, props: "{ tableId, visitId }", filled_by: U6 ready banner; U8 offer prompt }
    - { name: my-orders-line, where: each line on My orders, props: "{ tableId, order, line }", filled_by: U8 offer and "Removed: unavailable" }
    - { name: after-close, where: the "This table was closed" notice, props: "{ tableId, closedVisitId }", filled_by: U9 rating smileys }
    - { name: ticket-header, where: each kitchen ticket's top row, props: "{ order }", filled_by: U7 timer }
    - { name: ticket-line, where: each kitchen ticket line, props: "{ order, line }", filled_by: U8 marks and "Changed" }
    - { name: board-table, where: each table on the kitchen board, props: "{ tableId }", filled_by: U7 call chips }
    - { name: board-top, where: the board header, props: "{}", filled_by: U7 chime toggle }
StaffTabs:
  discovery: >
    Each file under client/src/screens/staff/tabs/ exports default { label, path, order, Screen }.
    The staff tab bar lists them by order; a tab appears once its file exists. U5 provides Kitchen
    and the table bill; U6 adds Specials; U9 adds Ratings and Sales.
SharedClientModulesV2:
  client/src/styles/diner-tokens.css: { owner: U5, rule: diner screens only; staff screens keep tokens.css }
  client/src/cart/cartStore.ts:
    owner: U5
    state: "{ tableId, visitId, lines: [{ cartLineId, itemId, quantity, choiceIds }], submissionKey }"
    rule: a dish with no groups adds to its existing line; a dish with options always makes a new line (FR5.3); v1 stored carts are read and given line ids
  client/src/allergies/allergyStore.ts:
    owner: U5
    storageKey: "table-order:allergies"
    exports: "useAllergies() -> { allergens, set(allergens) }; unsafeAllergens(item, allergens) -> AllergenCode[]"
  client/src/live/useLiveEvents.ts: { owner: U5, rule: "knows every C13 name; staff.signed_out sends the staff shell to the PIN screen; because a browser's event stream cannot read a 401, when a staff stream fails to open it asks GET /api/staff/session, and signedIn false sends the staff shell to the PIN screen, otherwise it reconnects as in v1" }
  client/src/api/client.ts: { owner: U5, rule: "ApiError with status 401 and code SIGN_IN_REQUIRED on a staff call sends the staff shell to the PIN screen" }
  test/helpers/staff.ts: { owner: U5, exports: "signIn(page | request, pin) for Playwright and integration tests; the test PIN comes from STAFF_PIN in the test setup" }
```

## C16. Recovery API

**Provider:** U8 (Recovery). **Consumers:** U8 kitchen marks (staff) and diner offer.

```yaml
openapi: 3.0.3
info:
  title: Table Order v2 - Recovery API (C16)
  version: 2.0.0
paths:
  /api/recovery/marks:
    get:
      summary: Every open offer, for the kitchen board (staff)
      x-staff: true
      responses:
        '200': { description: '{ offers: RecoveryOffer[] }' }
    post:
      summary: Mark a dish unavailable or delayed (staff, FR8.1)
      x-staff: true
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [itemId, kind]
              properties:
                itemId: { type: string }
                kind: { type: string, enum: [unavailable, delayed] }
      responses:
        '201': { description: '{ offers: RecoveryOffer[] } - one per affected line: every active or changed line of that dish on a Pending or Preparing order, so an order holding the dish on two lines gets two offers, each answered on its own; unavailable also marks the dish sold out' }
        '404': { description: ITEM_NOT_FOUND }
  /api/tables/{tableId}/offers:
    get:
      summary: The open and recently settled offers for the table's open visit (diner, FR8.6)
      parameters: [{ name: visitId, in: query, required: true }]
      responses:
        '200': { description: '{ offers: RecoveryOffer[] }' }
        '409': { description: TABLE_CLOSED }
  /api/offers/{offerId}/answer:
    post:
      summary: The diner's answer; the first answer wins (FR8.4, FR8.5, FR8.7)
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [tableId, visitId, choice]
              properties:
                tableId: { type: integer }
                visitId: { type: string }
                choice: { type: string, enum: [swap, remove, wait] }
                itemId: { type: string, description: Required for swap; must be one of the offer's alternatives }
      responses:
        '200': { description: The settled RecoveryOffer }
        '400': { description: 'VALIDATION_FAILED (wait on an unavailable dish; swap without an allowed itemId)' }
        '404': { description: 'NOT_FOUND - no such offer, or not this table and open visit' }
        '409': { description: 'OFFER_SETTLED with details.offer' }
components:
  schemas:
    RecoveryOffer:
      type: object
      required: [offerId, tableId, number, lineId, itemId, kind, markedAt, expiresAt, alternatives, status]
      properties:
        offerId: { type: string }
        tableId: { type: integer }
        number: { type: integer }
        lineId: { type: string }
        itemId: { type: string }
        itemName: { type: string }
        kind: { type: string, enum: [unavailable, delayed] }
        markedAt: { type: string, format: date-time }
        expiresAt: { type: string, format: date-time, description: markedAt + 5 minutes }
        alternatives:
          type: array
          maxItems: 10
          description: >
            Server-side rules of FR8.2 except allergies, ordered quickest, cheapest, name; each with
            { itemId, name, prepMinutes, unitPriceCents, allergens, carriedChoiceIds }. The phone hides
            any alternative unsafe for its own allergies (ADR-012).
        status: { type: string, enum: [open, swapped, removed, kept, closed] }
        settledBy: { type: string, enum: [diner, timeout, order-finished], nullable: true }
```

How an offer settles (`status`, `settledBy`; `recovery.settled` carries the same as `outcome`, `by`):

| What happens | Unavailable dish | Delayed dish |
|---|---|---|
| Diner taps an alternative | `swapped`, `diner` | `swapped`, `diner` |
| Diner taps "Remove this dish" | `removed`, `diner` | `removed`, `diner` |
| Diner taps "Keep waiting" | refused, `VALIDATION_FAILED` | `kept`, `diner` |
| 5 minutes pass with no answer | `removed`, `timeout` (line removed, reason `unavailable`) | `kept`, `timeout` |
| The order is Completed or Cancelled first | `closed`, `order-finished` | `closed`, `order-finished` |

The server sends every candidate that meets FR8.2's rules apart from allergies, in order, up to 10; each phone shows the first 3 that are safe for its own allergies. This keeps "up to 3 safe alternatives" true on every phone.

## C17. Ratings API

**Provider:** U9 (Ratings). **Consumers:** U9 rating smileys (diner) and Ratings screen (staff). `phoneId` is a random id kept on the phone (`table-order:phone-id`, owned by U9).

```yaml
openapi: 3.0.3
info:
  title: Table Order v2 - Ratings API (C17)
  version: 2.0.0
paths:
  /api/tables/{tableId}/visits/{visitId}/ratings:
    get:
      summary: The dishes to rate on this closed visit and this phone's ratings (diner, FR11.1)
      parameters: [{ name: phoneId, in: query, required: true }]
      responses:
        '200': { description: '{ dishes: [{ itemId, name, rating: happy | neutral | unhappy | null }] } - removed lines and cancelled orders left out' }
        '409': { description: RATING_NOT_ALLOWED (not the table's latest visit, or still open) }
  /api/tables/{tableId}/visits/{visitId}/ratings/{itemId}:
    put:
      summary: Rate a dish; a later tap replaces it (diner, FR11.1, FR11.4)
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [phoneId, rating]
              properties:
                phoneId: { type: string, minLength: 8, maxLength: 64 }
                rating: { type: string, enum: [happy, neutral, unhappy] }
      responses:
        '200': { description: 'The saved rating; publishes ratings.saved' }
        '409': { description: RATING_NOT_ALLOWED }
  /api/ratings/today:
    get:
      summary: Today's counts, best and worst (staff, FR11.2, FR11.3)
      x-staff: true
      responses:
        '200':
          description: >
            { date, dishes: [{ itemId, name, happy, neutral, unhappy, score }],
              best: [...up to 3], worst: [...up to 3], enoughRatings: boolean }
```

## C18. Sales API

**Provider:** U9 (SalesReport). **Consumers:** U9 Sales screens.

```yaml
openapi: 3.0.3
info:
  title: Table Order v2 - Sales API (C18)
  version: 2.0.0
paths:
  /api/sales/days:
    get:
      summary: The last 30 local days, newest first (staff, FR3.1, FR3.3)
      x-staff: true
      responses:
        '200':
          description: >
            { days: [{ date, visits, takingsCents, topDishes: [{ itemId, name, quantity }] (up to 3),
              avgMinutesToCompleted: number | null }] } - null shows as "n/a"
  /api/sales/days/{date}:
    get:
      summary: One day's closed visits (staff, FR3.2)
      x-staff: true
      responses:
        '200': { description: '{ date, visits: [{ visitId, tableId, openedAt, closedAt, totalCents }] }' }
        '400': { description: VALIDATION_FAILED (not YYYY-MM-DD, or outside the last 30 days) }
```

## Contract Ownership Rules

- **The provider owns the spec.** U5 owns C8 to C15, except the Tables and Billing read answers in C14, which U9 adds and owns; U8 owns C16 and its two event payloads; U9 owns C17, C18 and `ratings.saved`.
- **The provider's tests pin the contract** [Q7]. Each provider Unit's integration tests call every operation it owns and check every error code listed for it; U5's tests also check every v1 staff route answers `SIGN_IN_REQUIRED` without a sign-in.
- **Additive changes are safe.** New fields and new events may be added by their owner; consumers ignore what they do not know.
- **Breaking changes are agreed.** A change that removes or renames a field, route or event, or changes its meaning, is raised at the Unit's Functional Design, agreed with every consumer Unit's owner, and listed in the provider Unit's `code-summary.md`. A change to a v1 contract follows FR13: only for a change the team chose, listed under "v1 tests changed".
- **v1's contract file is never edited** [Q1]; this file restates what v2 changes.

## Open Questions

| Contract | Question | Blocks |
|---|---|---|
| None | No contract point is open. | None |

## Assumptions & Open Questions

None.
