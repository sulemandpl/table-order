# Business Rules: U1 `u1-walking-skeleton`

The rules the walking skeleton enforces, on the server and in the two screen shells. The YAML block is the source of truth.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Requirements FR1 to FR11 and NFR1 to NFR9 (`requirements.md`), and the stories' acceptance criteria (`stories.md`).
- Decisions ADR-002 to ADR-006 (`decisions.md`) and contracts C1 to C6 (`contract-summary.md`).
- The project rules for ports, the database file and dot-folder serving.

## Rules

```yaml
rules:
  # Menu
  - id: BR1.1
    statement: The menu lists the 4 categories in seed order, each with its items in seed order; every field is plain text.
    category: policy
    applies_to: Menu
    trigger: a menu request
    logic: return every category with its items, each with name, description, priceCents, image and soldOut
    violation: none
    source: FR1.1, FR1.2, NFR5
  - id: BR1.2
    statement: Staff can mark an item sold out or available; the mark is stored, survives restarts and is published.
    category: policy
    applies_to: MenuItem.soldOut
    trigger: an availability change
    logic: IF the item exists THEN store the new mark and, only when it changed, write item.availability_changed in the same transaction
    violation: ITEM_NOT_FOUND for an unknown item; VALIDATION_FAILED when soldOut is not true or false
    source: FR1.3, FR8.1, FR8.2, FR11.3
  - id: BR1.3
    statement: The 4 categories and 12 items are seeded once, never again.
    category: policy
    applies_to: Category, MenuItem
    trigger: start-up
    logic: IF AppMeta has no seededMenu THEN insert the seed and set seededMenu, in one transaction
    violation: none
    source: FR11.2, FR11.3

  # Tables
  - id: BR2.1
    statement: A table id must be a whole number from 1 to 10.
    category: validation
    applies_to: every request naming a table
    trigger: a request with a table id
    logic: IF the id is not a whole number, or is outside 1 to 10 THEN refuse
    violation: TABLE_NOT_FOUND (404)
    source: FR1.4, NFR5
  - id: BR2.2
    statement: A table is free when it has no open visit; the first order opens one.
    category: constraint
    applies_to: Visit
    trigger: a placement, or a query of a table
    logic: a table's current visit is its visit with no closedAt; none means free
    violation: none
    source: FR6.3, FR10.1, FR10.4
  - id: BR2.3
    statement: Asking whether a visit is open answers open false for a closed visit and for a visit id unknown at that table.
    category: policy
    applies_to: Visit
    trigger: the diner shell's visit check
    logic: IF the visit is this table's open visit THEN open true ELSE open false; also return the table's current visit
    violation: TABLE_NOT_FOUND only for a bad table id
    source: FR10.6
  - id: BR2.4
    statement: Closing a visit stamps closedAt once; closing a closed visit is refused.
    category: constraint
    applies_to: Visit.closedAt
    trigger: a close request through the server module (Billing in U4, or the test hook)
    logic: IF closedAt is null THEN set it ELSE refuse
    violation: TABLE_CLOSED (409)
    source: FR10.1, FR10.7
  - id: BR2.5
    statement: The 10 tables are seeded once.
    category: policy
    applies_to: Table
    trigger: start-up
    logic: IF AppMeta has no seededTables THEN insert tables 1 to 10 and set seededTables
    violation: none
    source: FR11.2

  # Ordering
  - id: BR3.1
    statement: A placement must have 1 to 12 lines, each a known item at most once, with quantity 1 to 20, and a key of 16 to 64 characters.
    category: validation
    applies_to: placement
    trigger: a placement
    logic: IF any check fails THEN refuse and place nothing
    violation: VALIDATION_FAILED (400) or ITEM_NOT_FOUND (404)
    source: FR2.2, FR3.1, NFR5
  - id: BR3.2
    statement: If any item in the placement is sold out, nothing is placed and every sold-out item is named.
    category: constraint
    applies_to: placement
    trigger: a placement
    logic: IF any line's item is sold out THEN refuse with the list of sold-out items
    violation: ITEM_SOLD_OUT (409) with details.soldOutItems
    source: FR3.3
  - id: BR3.3
    statement: A placement joins only the visit the phone saw; a placement that saw the table free opens or joins the current visit.
    category: constraint
    applies_to: placement
    trigger: a placement
    logic: IF visitId is null THEN use the table's open visit, or open one ELSE IF visitId is the open visit THEN use it ELSE refuse
    violation: TABLE_CLOSED (409) with details.currentVisitId
    source: FR10.7, ADR-002
  - id: BR3.4
    statement: A key already used replays the first order when the table matches, whatever changed since; at another table it is refused.
    category: policy
    applies_to: Order.idempotencyKey
    trigger: a placement
    logic: IF the key exists and its order's table is this table THEN answer 200 with that order and its current status ELSE IF the key exists THEN refuse; checked before every other rule except the table id
    violation: VALIDATION_FAILED (400) for a key reused at another table
    source: FR3.4
  - id: BR3.5
    statement: Order numbers are one running sequence for the whole restaurant, one higher per order.
    category: calculation
    applies_to: Order.number
    trigger: a new order
    logic: number = highest number so far + 1, inside the write-locked transaction
    violation: none
    source: FR3.2
  - id: BR3.6
    statement: Each order line copies the item's current name and price; prices from the request are never used.
    category: calculation
    applies_to: OrderLine
    trigger: a new order
    logic: itemName and unitPriceCents come from Menu at placement; subtotal = sum of unitPriceCents x quantity
    violation: none
    source: FR9.1, ADR-004, ADR-005
  - id: BR3.7
    statement: A table's order list holds its current visit's orders, newest first, cancelled included.
    category: policy
    applies_to: order list
    trigger: a My orders request
    logic: IF the table is free THEN an empty list ELSE the visit's orders by number, descending
    violation: TABLE_NOT_FOUND
    source: FR4.1, FR10.4
  - id: BR3.8
    statement: A diner may cancel only a Pending order of their own table; the first change wins.
    category: authorization
    applies_to: Order.status
    trigger: a cancel
    logic: checks in this order - the table id (BR2.1); the order number is a whole number (else VALIDATION_FAILED); the order exists at this table (else ORDER_NOT_FOUND); IF status is PENDING THEN set CANCELLED and publish order.cancelled ELSE refuse with the current status
    violation: ORDER_NOT_FOUND (404); STATUS_CONFLICT (409) with details.currentStatus
    source: FR5.1, FR5.2, ADR-006
  - id: BR3.9
    statement: Staff move an order forward one step only, from the status they saw; the first change wins.
    category: constraint
    applies_to: Order.status
    trigger: a status move
    logic: checks in this order - the order number is a whole number (else VALIDATION_FAILED); the body has from and to (else VALIDATION_FAILED); (from, to) is PENDING->PREPARING or PREPARING->COMPLETED (else VALIDATION_FAILED); the order exists (else ORDER_NOT_FOUND); its status is from (else STATUS_CONFLICT) - then set to and publish order.status_changed
    violation: VALIDATION_FAILED (400); STATUS_CONFLICT (409) with details.currentStatus; ORDER_NOT_FOUND (404)
    source: FR7.1, FR7.2, FR7.3, ADR-006
  - id: BR3.10
    statement: An order counts as new while it is Pending.
    category: calculation
    applies_to: Order.isNew
    trigger: every order answer
    logic: isNew = (status is PENDING)
    violation: none
    source: FR6.2
  - id: BR3.11
    statement: The board lists all 10 tables, each with its current visit's orders oldest first, or none when free.
    category: policy
    applies_to: board query
    trigger: a board request
    logic: for each table 1 to 10, its open visit and that visit's orders
    violation: none
    source: FR6.1, FR6.3

  # LiveUpdates
  - id: BR4.1
    statement: An event is written in the same transaction as its change and streamed only after commit.
    category: constraint
    applies_to: LiveEvent
    trigger: every change that publishes
    logic: IF the transaction commits THEN stream its events in sequence order ELSE they never existed
    violation: none
    source: NFR1, ADR-003
  - id: BR4.2
    statement: Staff screens receive every event; a diner's phone receives its table's events and every menu event.
    category: authorization
    applies_to: the event stream
    trigger: a subscription
    logic: scope staff gets all; tableId T gets events with tableId T or tableId null
    violation: TABLE_NOT_FOUND for a bad tableId; VALIDATION_FAILED for neither scope nor tableId
    source: NFR1, ADR-003
  - id: BR4.3
    statement: A reconnecting screen gets what it missed, or is told to reload.
    category: policy
    applies_to: the event stream
    trigger: a connection with a last sequence and stream id
    logic: >
      IF the screen sends no last sequence (its first connection) THEN after stream.hello it treats the connection
      as a reload: it loads its data over HTTP only after stream.hello, and applies only events above lastSequence,
      so nothing committed between its load and its connection is lost. IF the stream id differs, or the last
      sequence is older than the oldest kept event minus one THEN send stream.reload ELSE replay every later event
      it may see, then go live. Hand-over: the connection is registered for live events first, live events are
      held while the replay is read and sent, then the held events above the last replayed sequence are sent in order.
    violation: none
    source: NFR2, AC2.1.4, AC3.1.4, AC4.3.2
  - id: BR4.4
    statement: Events are kept for one hour.
    category: policy
    applies_to: LiveEvent
    trigger: once a minute
    logic: delete events older than one hour, always keeping the newest event
    violation: none
    source: NFR2, ADR-003
  - id: BR4.5
    statement: Each database has one random stream id, created with it and sent first on every connection.
    category: policy
    applies_to: AppMeta.streamId
    trigger: start-up; a new connection
    logic: IF AppMeta has no streamId THEN create one; send stream.hello with streamId and lastSequence
    violation: none
    source: ADR-003
  - id: BR4.6
    statement: The server sends a keep-alive every 15 seconds on each open stream.
    category: policy
    applies_to: the event stream
    trigger: a timer
    logic: send a comment line every 15 seconds
    violation: none
    source: NFR2

  # Platform
  - id: BR5.1
    statement: Ports and the database file come from the environment, with defaults.
    category: policy
    applies_to: configuration
    trigger: start-up
    logic: PORT default 3000 and E2E_PORT default 3100 must be whole numbers from 1 to 65535; DB_FILE default data/table-order.db must not be empty; ENABLE_TEST_HOOKS, when set, must be 0 or 1; an invalid value stops start-up with a clear message
    violation: start-up fails with a message naming the variable
    source: FR11.1, project rules
  - id: BR5.2
    statement: One command installs, builds the screens and starts the server.
    category: policy
    applies_to: start-up
    trigger: npm install && npm start
    logic: npm start builds the screens when the build is missing or older than the source, then starts on PORT
    violation: none
    source: FR11.1
  - id: BR5.3
    statement: Screen routes serve the page from the build folder as root, never by an absolute path, so the app runs from any folder, dot-folders included.
    category: constraint
    applies_to: screen routes
    trigger: a request for /table/:id, /table/:id/cart, /table/:id/orders, /staff or /staff/tables/:id
    logic: serve index.html relative to the build folder
    violation: none
    source: project rules
  - id: BR5.4
    statement: Every refusal or failure answers in the one error shape; server errors are logged.
    category: policy
    applies_to: every API request
    trigger: a refusal or an exception
    logic: a known refusal gives its code, status and plain message; malformed JSON gives VALIDATION_FAILED; an unknown /api route or method gives NOT_FOUND; anything else gives INTERNAL_ERROR (500), logged with its stack, never shown
    violation: none
    source: NFR5, construction guardrails
  - id: BR5.5
    statement: Every write runs in one transaction that takes the write lock before it reads.
    category: constraint
    applies_to: every write
    trigger: placement, cancel, status move, availability change, close
    logic: begin an immediate transaction; hand it to every component called; commit, or roll back on any error
    violation: the request fails with its error and nothing changes
    source: FR10.7, ADR-002
  - id: BR5.6
    statement: Server components are mounted from the components folder, so a new component is a new folder only.
    category: policy
    applies_to: start-up
    trigger: start-up
    logic: mount every component folder in name order; a missing component is simply not mounted
    violation: start-up fails with a message naming the broken component
    source: contract-summary C5
  - id: BR5.7
    statement: Data survives restarts; storage is created on first start only.
    category: policy
    applies_to: the database file
    trigger: start-up
    logic: open DB_FILE, create missing tables, never drop or reseed
    violation: start-up fails with a message naming the file
    source: FR11.3, NFR4
  - id: BR5.8
    statement: A test-only route closes a visit, only when test hooks are switched on, so U1 can test the closed-table reset before Billing exists.
    category: authorization
    applies_to: test hook
    trigger: a request to the test close route
    logic: IF ENABLE_TEST_HOOKS is 1 THEN, in one write-locked transaction, close the table's open visit (BR2.4) and write table.closed with data {visitId, closedAt}, the same payload Billing publishes in U4 ELSE the route does not exist
    violation: NOT_FOUND when switched off; TABLE_NOT_FOUND for a bad table id; NO_ORDERS (409) when the table has no open visit
    source: units-generation review fix R-03

  # Diner shell
  - id: BR6.1
    statement: A bad table id shows "Table not found" and nothing can be ordered.
    category: validation
    applies_to: diner shell
    trigger: opening a diner route
    logic: IF the table check answers TABLE_NOT_FOUND THEN show "Table not found" with no tab bar and no cart
    violation: none
    source: FR1.4
  - id: BR6.2
    statement: Each device keeps its own cart per table, kept across refreshes; a line holds 1 to 20; the tab bar shows the item count.
    category: constraint
    applies_to: Cart
    trigger: add, change quantity, remove, refresh
    logic: add makes a line of 1 or raises it; below 1 removes the line; above 20 is not allowed; the count is the sum of quantities
    violation: the increase is ignored at 20
    source: FR2.1, FR2.2, FR2.4, FR2.5
  - id: BR6.3
    statement: One submission key per cart submission, reused on retry; a failed send keeps the cart.
    category: policy
    applies_to: Cart.submissionKey
    trigger: Place order
    logic: IF no key THEN make a random one; send; IF the answer is an order THEN clear the cart and the key ELSE IF the server was unreachable THEN keep both
    violation: none
    source: FR3.4, FR3.5
  - id: BR6.4
    statement: On every load, reconnect and reload, the shell checks its cart's visit; a closed visit resets the phone.
    category: policy
    applies_to: diner shell
    trigger: load, reconnect, stream.reload
    logic: IF the cart has a visitId and the visit check answers open false THEN reset (BR6.5)
    violation: none
    source: FR10.4, FR10.6
  - id: BR6.5
    statement: A table.closed event for the cart's visit resets the phone.
    category: policy
    applies_to: diner shell
    trigger: table.closed
    logic: empty the cart, clear the key and the visit, clear My orders, show "This table was closed" until the diner returns to the menu
    violation: none
    source: FR10.6
  - id: BR6.6
    statement: While the live connection is down, the shell shows the reconnecting banner, and retries every second.
    category: policy
    applies_to: diner and staff shells
    trigger: a dropped connection
    logic: show the banner; retry after 1 second, then every second; hide it on reconnect
    violation: none
    source: NFR2
  - id: BR6.7
    statement: The live client applies each event once.
    category: constraint
    applies_to: live client
    trigger: any event
    logic: IF the sequence is not above the last applied THEN skip it; stream.reload reaches the screen as an event
    violation: none
    source: NFR2, contract-summary C6
  - id: BR6.8
    statement: A cart line whose item is sold out is flagged, left out of the total, and can only be removed.
    category: calculation
    applies_to: Cart total
    trigger: menu load, item.availability_changed, cart change
    logic: total = sum of price x quantity over lines whose item is not sold out
    violation: none
    source: FR2.3, FR2.7

  # Staff shell
  - id: BR7.1
    statement: The staff header shows "● Live" while connected and the reconnecting state while not.
    category: policy
    applies_to: staff shell
    trigger: connection change
    logic: connected shows "● Live"; disconnected shows "Reconnecting…"
    violation: none
    source: NFR2
```

## Rules Summary

| Group | Rules | What they cover |
|---|---|---|
| Menu | BR1.1 to BR1.3 | Listing, the sold-out mark, the seed |
| Tables | BR2.1 to BR2.5 | Table ids, visits, the visit check, closing a visit, the seed |
| Ordering | BR3.1 to BR3.11 | Placing with its key and checks, numbers, copied prices, My orders, cancel, status moves, "new", the board |
| LiveUpdates | BR4.1 to BR4.6 | Events in the transaction, filtering, catch-up, retention, stream id, keep-alive |
| Platform | BR5.1 to BR5.8 | Settings, start, serving from any folder, errors, write lock, component mounting, durability, the test hook |
| Diner shell | BR6.1 to BR6.8 | Table not found, the cart store, the submission key, the visit check, the reset, reconnecting, no duplicate events, sold-out lines |
| Staff shell | BR7.1 | The live state in the header |

## Assumptions & Open Questions

The AI took the safe default for each technical choice below. The team accepts the list at the gate, or turns an item back into a question.
- `DB_FILE` defaults to `data/table-order.db`, and the folder is created if it is missing. [assumption]
- The test close route is `POST /api/test/tables/:tableId/close-visit`. It exists only when `ENABLE_TEST_HOOKS=1`, which only the test set-up sets. [assumption]
- Old events are pruned once a minute. [assumption]
- "This table was closed" stays on screen until the diner chooses "Back to menu", which starts a fresh cart. [assumption]
