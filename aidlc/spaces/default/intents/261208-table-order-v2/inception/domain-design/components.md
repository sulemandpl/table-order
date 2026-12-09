# Components: Table Order v2

The logical building blocks of Table Order v2: the code the team writes. v2 keeps v1's eight components, each gaining only small, named additions, and adds six new server components, one per new feature (Q1). SQLite, the browser's local storage, cookies and the built screen files are things these components use, not components themselves. How the components are grouped into Units and Bolts is decided at Units Generation. Types, validation detail and full schemas are left to Functional Design.

Each component is marked **v1, unchanged**, **v1, changed** or **new**. A changed v1 component keeps everything v1 signed off and only gains what is listed.

## Sources

- Initial description: "Build Table Order v2 from ideas/table-order-v2/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- One new server component per feature, beside v1's; Menu gains dish facts and options; Ordering gains option lines and swap/remove. [Q1]
- Special dishes are Menu dishes marked "special", hidden until launched; Specials owns each launch. [Q2]
- Staff sign-in by a random token in an HTTP-only cookie, stored hashed; one shared check on every staff route and the staff live stream; wrong-PIN count per network address. [Q3]
- Menu owns dish facts, filled in for v1's dishes by a one-time step. [Q4]
- Only Ordering writes order lines; Recovery calls its swap and remove actions. [Q5]
- Recovery owns offers, settles them with a server check, works out alternatives from dish facts; each phone filters by its own allergies. [Q6]
- Calls owns open calls; closing a table ends them. [Q7]
- Ratings: one per dish per phone per closed visit, by a random phone id. [Q8]
- Sales report stores nothing and reads through Tables, Ordering and Billing. [Q9]
- Timers, the ready banner and the chime are screen behaviour only. [Q10]
- A diner design-system file beside v1's tokens; an allergy store beside the cart store; cart lines keyed by their own id. [Q11]
- Every new live event is named and added to the live client's list. [Q12]
- Requirements FR1 to FR13 and NFR1 to NFR9 (`inception/requirements-analysis/requirements.md`); stories US1.1 to US11.2 (`inception/user-stories/stories.md`); the refined mockups (`inception/refined-mockups/`); v1's code (`aidlc/spaces/default/codekb/table-order/architecture.md`, `component-inventory.md`).

## Component Catalogue

```yaml
components:
  - name: Platform
    summary: v1, changed. Starts the app, loads every component, and now runs each component's one-time data steps.
    behaviour: >
      Everything v1's platform does stays: PORT, E2E_PORT and DB_FILE from the environment (NFR5), the SQLite
      file in WAL mode, loading component folders by convention, write and read transactions, the error format,
      serving the screens with sendFile('index.html', { root }), test hooks only with ENABLE_TEST_HOOKS=1.
      v2 adds a versioned step pass at start: each component may declare numbered one-time data steps (new
      tables, new columns with defaults, copying v1 rows), each recorded in AppMeta and run exactly once, in
      order, inside a write transaction, so a v1 database opened by v2 is upgraded once and never wiped
      (FR4.3, FR5.6, FR13.2). Steps run component by component in dependency order (Tables, Menu, then
      Specials, then Ordering, then the rest), and within a component by number, so the Menu's dish facts and
      special dishes exist before Ordering copies v1's lines. A step that fails stops start-up and changes nothing. Start-up also asks
      StaffAccess to resolve the staff PIN before the server listens (FR1.3).
    responsibilities:
      - Load and mount every component, as in v1
      - Run each component's one-time data steps once, in order, recorded in AppMeta (FR4.3, FR5.6, FR13.2)
      - Refuse to start when a data step fails or the PIN setting is invalid (FR1.3)
    depends_on:
      - component: Tables
        interaction: creates its storage, runs its seed and mounts its routes
        style: sync
      - component: Menu
        interaction: creates its storage, runs its seed and data steps, mounts its routes
        style: sync
      - component: Ordering
        interaction: creates its storage, runs its data steps (the order-lines copy), mounts its routes
        style: sync
      - component: Billing
        interaction: mounts its routes
        style: sync
      - component: LiveUpdates
        interaction: creates its storage and the stream id, mounts the stream
        style: sync
      - component: StaffAccess
        interaction: resolves the PIN at start and mounts the sign-in routes
        style: sync
      - component: Specials
        interaction: creates its storage, starts its end-of-time check, mounts its routes
        style: sync
      - component: Recovery
        interaction: creates its storage, starts its 5-minute settle check, mounts its routes
        style: sync
      - component: Calls
        interaction: creates its storage and mounts its routes
        style: sync
      - component: Ratings
        interaction: creates its storage and mounts its routes
        style: sync
      - component: SalesReport
        interaction: mounts its routes
        style: sync
    dependents: []
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: the one data file
      - name: Built screen files (dist)
        kind: other
        purpose: the React app served for every screen route
    entities:
      - name: AppMeta
        identifier: key
        attributes: [key, value]

  - name: Tables
    summary: v1, changed. The ten tables and the visit open at each one, plus two new read answers about closed visits.
    behaviour: >
      As in v1: validates table ids 1 to 10, opens a visit on the first order, reports the open visit, says
      whether a given visit is still open, and closes a visit when Billing asks. Closed visits are kept; v2's
      Ratings and Sales report read them.
    responsibilities:
      - Validate table ids and report each table's open visit (v1)
      - Open and close visits (v1)
      - New read answer - list the visits closed in a time range, for the Sales report (FR3.1, FR3.4)
      - New read answer - say whether a closed visit is still the table's latest visit, for Ratings (FR11.4)
    depends_on: []
    dependents:
      - component: Platform
        interaction: creates its storage, seeds and mounts it
      - component: Ordering
        interaction: gets or opens the visit when an order is placed
      - component: Billing
        interaction: closes the visit
      - component: Calls
        interaction: checks the table and its open visit when a call is made
      - component: Ratings
        interaction: checks that a visit is closed and belongs to the table
      - component: SalesReport
        interaction: lists visits closed in a day
      - component: DinerApp
        interaction: checks the table and its visit on load and reconnect
      - component: StaffApp
        interaction: lists the tables for the board
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: tables and visits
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

  - name: Menu
    summary: v1, changed. The menu, sold-out marks, and now each dish's facts and options, including the hidden special dishes.
    behaviour: >
      Everything v1's Menu does stays. v2 adds the dish facts: each dish has its allergens, drawn only from
      the 14 declared allergens, and a preparation time of 1 to 120 whole minutes (FR4.1). Dishes may have
      option groups, each either "choose one" (always one choice, the first by default) or "choose any", and
      each choice adds 0 or more cents (FR4.2, FR5.1, FR5.2). A dish may be marked special: special dishes
      are hidden from the Menu listing unless Specials says one is running (FR7.1, Q2). A one-time data step
      adds the facts and options to v1's 12 dishes and adds the special dishes, without changing any v1 dish,
      price or order; a fresh database gets them with v1's seed (FR4.3, FR4.4). Menu answers "what does this
      dish cost with these options" so Ordering and Recovery price lines the same way, and refuses an unknown
      option or a missing one-choice group. Marking a dish sold out stays a staff action, now behind the
      staff check (FR1.2), and Recovery uses the same mark when a dish is unavailable (FR8.1).
    responsibilities:
      - List categories and dishes with their allergens, preparation time and option groups (FR4.1, FR4.2)
      - Price a dish with chosen options and validate the choices (FR5.1, FR5.2)
      - Keep special dishes hidden unless one is running (FR7.1, FR7.2)
      - Hold the sold-out mark, staff-only, and publish its changes (v1, FR1.2, FR8.1)
      - Add the dish facts and special dishes once to a v1 database, and with the seed to a fresh one (FR4.3, FR4.4)
    depends_on:
      - component: LiveUpdates
        interaction: publishes availability changes, as in v1
        style: event
      - component: StaffAccess
        interaction: guards the sold-out route
        style: sync
    dependents:
      - component: Platform
        interaction: creates its storage, seeds it, runs its data step and mounts it
      - component: Ordering
        interaction: looks up dishes, sold-out marks and the price of chosen options when an order is placed or a line swapped
      - component: Specials
        interaction: reads the special dishes that can be launched
      - component: Recovery
        interaction: reads dish facts to work out alternatives, and marks an unavailable dish sold out
      - component: DinerApp
        interaction: loads the menu with facts and options
      - component: StaffApp
        interaction: loads the availability list and changes sold-out marks
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: categories, dishes, allergens, option groups and choices
    entities:
      - name: Category
        identifier: id
        attributes: [id, name, position]
      - name: MenuItem
        identifier: id
        attributes: [id, categoryId, name, description, priceCents, image, soldOut, position, allergens, prepMinutes, isSpecial]
        references:
          - entity: Category
            owned_by: Menu
            relationship: each MenuItem is in one Category
      - name: OptionGroup
        identifier: id
        attributes: [id, menuItemId, name, kind, position]
        references:
          - entity: MenuItem
            owned_by: Menu
            relationship: each OptionGroup belongs to one MenuItem
      - name: OptionChoice
        identifier: id
        attributes: [id, optionGroupId, name, priceCents, position]
        references:
          - entity: OptionGroup
            owned_by: Menu
            relationship: each OptionChoice belongs to one OptionGroup

  - name: Ordering
    summary: v1, changed. Placing orders and moving them on, now with option lines, the same dish more than once, and line swaps and removals.
    behaviour: >
      Everything v1's Ordering does stays: idempotent placing, visit checks, compare-and-set status moves
      forward one step, diner cancel while Pending, every change published in its own transaction. v2 changes
      the lines: they live in a new order-lines table with their own id, so the same dish can appear more than
      once with different options (FR5.3, FR5.6). Each line copies the dish's name and price and each chosen
      option's name and price; its price is (dish price + options) times quantity, in whole cents (FR5.2,
      NFR6). An order holds 1 to 12 lines of quantity 1 to 20 (FR5.5). A one-time data step copies every v1
      line into the new table once; v1's own table is kept untouched (FR5.6, FR13.2). When an order holds a
      special, Ordering asks Specials to take the portions in the same transaction, and the whole order is
      refused when there are too few or the time is up (FR7.3). Only Ordering writes lines (Q5). It offers two
      actions to Recovery: swap a line for another dish (keeping its quantity, carrying over options where the
      new dish has the same group, copying names and prices, marking it Changed) and remove a line (kept, marked
      removed with its reason, not counted in any total); removing the last line cancels the order (FR8.4,
      FR8.5). Neither action may raise the order's total (FR8.8). Staff moves are now behind the staff check
      (FR1.2); the diner's place and cancel stay open (FR1.6). Ordering tells registered listeners when an
      order's status changes, so Recovery can close a delayed offer when the order is Completed (FR8.7).
    responsibilities:
      - Place orders with option lines and repeated dishes, idempotently (FR5.1 to FR5.5)
      - Copy v1's lines into the new order-lines table once (FR5.6, FR13.2)
      - Take a special's portions in the same transaction as the order (FR7.3)
      - Swap or remove a line on request from Recovery, never raising the total (FR8.4, FR8.5, FR8.8)
      - Move statuses as in v1, staff-only, and tell registered listeners of every status change, including a diner's cancel and an order cancelled because its last line was removed (v1, FR1.2, FR8.7)
      - List a visit's orders with their lines, options and removed lines (FR5.4)
    depends_on:
      - component: Tables
        interaction: gets or opens the visit when an order is placed
        style: sync
      - component: Menu
        interaction: checks dishes and sold-out marks, and prices chosen options
        style: sync
      - component: Specials
        interaction: takes a special's portions inside the place-order transaction
        style: sync
      - component: LiveUpdates
        interaction: publishes order placed, status changed, line swapped and line removed
        style: event
      - component: StaffAccess
        interaction: guards the staff status-move and board routes
        style: sync
    dependents:
      - component: Platform
        interaction: creates its storage, runs its data step and mounts it
      - component: Billing
        interaction: lists the visit's orders and lines for the bill and the close checks
      - component: Recovery
        interaction: reads lines on open orders, swaps or removes a line, and listens for status changes
      - component: Ratings
        interaction: lists the dishes billed on a closed visit
      - component: SalesReport
        interaction: lists the orders and lines of closed visits
      - component: DinerApp
        interaction: places, lists and cancels orders
      - component: StaffApp
        interaction: loads the board and moves orders
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: orders, the new order lines and their options; v1's order_lines kept read-only
    entities:
      - name: Order
        identifier: number
        attributes: [number, visitId, status, idempotencyKey, placedAt, statusChangedAt]
        references:
          - entity: Visit
            owned_by: Tables
            relationship: each Order belongs to one Visit
      - name: OrderLine
        identifier: id
        attributes: [id, orderNumber, menuItemId, itemName, unitPriceCents, quantity, position, replacedItemName, changedAt, removedAt, removedReason]
        references:
          - entity: Order
            owned_by: Ordering
            relationship: each OrderLine belongs to one Order; an Order may hold the same dish on several lines
          - entity: MenuItem
            owned_by: Menu
            relationship: each OrderLine was made from one MenuItem, whose name and price it copies
      - name: LineOption
        identifier: id
        attributes: [id, orderLineId, groupName, choiceName, priceCents]
        references:
          - entity: OrderLine
            owned_by: Ordering
            relationship: each LineOption is a chosen option of one OrderLine, with its copied name and price
      - name: LegacyOrderLine
        identifier: id
        attributes: [id, orderNumber, menuItemId, itemName, unitPriceCents, quantity]
        references:
          - entity: Order
            owned_by: Ordering
            relationship: v1's line rows, kept as they were and read once by the copy step

  - name: Billing
    summary: v1, changed. The bill of a table's open visit and Close table, now with options, changed and removed lines, and ending calls.
    behaviour: >
      As in v1, the bill is computed, never stored, and Close table keeps its refusals. v2's bill shows each
      line's options and Changed mark, shows removed lines struck through at $0.00, and leaves removed lines
      and cancelled orders out of the total (FR5.4, FR8.4, FR8.5). The bill and Close table are behind the
      staff check (FR1.2). Closing a table also ends any open call in the same transaction (FR9.3).
    responsibilities:
      - Compute the bill with options, changed and removed lines (FR5.4, FR8.4, FR8.5)
      - Close the table, staff-only, and end its open calls (v1, FR1.2, FR9.3)
      - New read answer - the bill of a closed visit (v1 bills only the open visit), giving its total to the Sales report (FR3.1, FR3.2)
    depends_on:
      - component: Tables
        interaction: checks and closes the visit
        style: sync
      - component: Ordering
        interaction: lists the visit's orders and lines
        style: sync
      - component: Calls
        interaction: ends the table's open calls when it closes
        style: sync
      - component: LiveUpdates
        interaction: publishes table closed
        style: event
      - component: StaffAccess
        interaction: guards the bill and close routes
        style: sync
    dependents:
      - component: Platform
        interaction: mounts its routes
      - component: SalesReport
        interaction: reads each closed visit's total
      - component: StaffApp
        interaction: loads the bill and closes the table
    external_dependencies: []
    entities: []

  - name: LiveUpdates
    summary: v1, changed. Saves each event with its change and delivers it to the screens, now with the staff stream signed in.
    behaviour: >
      As in v1: an event is written in the caller's transaction and broadcast after commit; reconnecting
      screens catch up by sequence or reload (NFR1, NFR8). v2 adds the new event names and refuses the staff
      stream to a browser that is not signed in, using the same cookie check as every staff route (FR1.2,
      Q3). Diner streams stay open (FR1.6).
    responsibilities:
      - Save, deliver and replay events, as in v1 (NFR1, NFR8)
      - Refuse the staff stream without a sign-in (FR1.2)
      - Re-check every open staff stream's sign-in at each 15-second keep-alive and close the stream once it was signed out or expired (FR1.2, FR1.4)
    depends_on:
      - component: StaffAccess
        interaction: checks the staff stream's sign-in
        style: sync
    dependents:
      - component: Platform
        interaction: creates its storage and the stream id, mounts the stream
      - component: Menu
        interaction: publishes availability changes
      - component: Ordering
        interaction: publishes order and line changes
      - component: Billing
        interaction: publishes table closed
      - component: Specials
        interaction: publishes special launched, portions changed and special ended
      - component: Recovery
        interaction: publishes offer made and offer settled
      - component: Calls
        interaction: publishes call opened and call done
      - component: Ratings
        interaction: publishes ratings saved
      - component: DinerApp
        interaction: listens to its table's stream
      - component: StaffApp
        interaction: listens to the staff stream
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: the events table, kept one hour
    entities:
      - name: LiveEvent
        identifier: sequence
        attributes: [sequence, streamId, type, tableId, payload, createdAt]
        references:
          - entity: Table
            owned_by: Tables
            relationship: an event is for one table's phones, or for everyone when it has no table

  - name: StaffAccess
    summary: New. The staff PIN, staff sign-ins and the check every staff route and the staff stream use.
    behaviour: >
      At start it reads STAFF_PIN: 4 to 6 digits, or none, in which case it makes up a random 6-digit PIN and
      prints it once; anything else stops the app with a message naming STAFF_PIN (FR1.3, NFR2). The PIN is
      never logged or stored. A correct PIN creates a sign-in: a random token sent in an HTTP-only, SameSite
      cookie, with only its hash stored, ending after 12 hours or at Sign out (FR1.4, Q3). It counts wrong PINs
      per network address on the server; after 5 in a row that address waits 30 seconds, and the 6th try is
      refused without checking the PIN; a correct PIN resets the count (FR1.5). It gives every component one
      check, "is this request signed in", which answers "sign-in required" with no data when not (FR1.2).
      The PIN is compared in constant time. The network address counted is the connection's own address;
      no forwarded-address header is trusted, because the app runs on the restaurant's network with no proxy
      in front. The cookie is SameSite=Strict. Expired or ended sign-ins and wrong-PIN counts older than their
      wait are deleted by a cleanup that runs every few minutes.
    responsibilities:
      - Resolve and validate the staff PIN at start (FR1.3)
      - Sign in, sign out and expire sign-ins after 12 hours (FR1.4)
      - Count wrong PINs per network address and make it wait 30 seconds after 5 (FR1.5)
      - Provide the staff check for every staff route and the staff stream (FR1.1, FR1.2)
    depends_on: []
    dependents:
      - component: Platform
        interaction: resolves the PIN at start and mounts the sign-in routes
      - component: Menu
        interaction: guards the sold-out route
      - component: Ordering
        interaction: guards the staff routes
      - component: Billing
        interaction: guards the bill and close routes
      - component: LiveUpdates
        interaction: guards the staff stream
      - component: Specials
        interaction: guards the launch route
      - component: Recovery
        interaction: guards the mark routes
      - component: Calls
        interaction: guards the Done route
      - component: Ratings
        interaction: guards today's ratings route
      - component: SalesReport
        interaction: guards the report routes
      - component: StaffApp
        interaction: signs in, signs out and learns whether it is signed in
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: hashed sign-in tokens and wrong-PIN counts
      - name: STAFF_PIN setting
        kind: other
        purpose: the staff PIN, read from the environment at start
    entities:
      - name: StaffSession
        identifier: tokenHash
        attributes: [tokenHash, createdAt, expiresAt, endedAt]
      - name: SignInAttempts
        identifier: address
        attributes: [address, failedInARow, waitUntil]

  - name: Specials
    summary: New. Launching a chef's special, its countdown and portions, and ending it.
    behaviour: >
      Signed-in staff launch one of the special dishes Menu holds, for 5 to 120 minutes and with 1 to 99
      portions; anything outside is refused with the range (FR7.1). Only one special runs at a time; launching
      another is refused naming the running one (FR7.5). A launch is published so every open Menu shows it
      within 2 seconds (FR7.2). Ordering takes portions inside the place-order transaction; an order for more
      than are left, or after the time is up, is refused naming the special (FR7.3). Each change of portions
      is published. A special ends when no portions are left or its time runs out; a check on the server every
      second ends expired specials and publishes the end, so every Menu drops it within 2 seconds (FR7.4).
    responsibilities:
      - Launch a special with time and portions, one at a time (FR7.1, FR7.5)
      - Take portions for an order, refusing too many or too late (FR7.3)
      - End the special when portions or time run out, and publish every change (FR7.2, FR7.4)
      - Say which special is running, for the Menu and the Specials screen (FR7.2)
    depends_on:
      - component: Menu
        interaction: reads the special dishes and their facts
        style: sync
      - component: LiveUpdates
        interaction: publishes special launched, portions changed and special ended
        style: event
      - component: StaffAccess
        interaction: guards the launch route
        style: sync
    dependents:
      - component: Platform
        interaction: creates its storage, starts its check and mounts it
      - component: Ordering
        interaction: takes a special's portions when an order is placed
      - component: DinerApp
        interaction: shows the running special on the Menu
      - component: StaffApp
        interaction: launches a special and shows the running one
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: special runs
    entities:
      - name: SpecialRun
        identifier: id
        attributes: [id, menuItemId, startedAt, endsAt, portionsTotal, portionsLeft, endedAt, endReason]
        references:
          - entity: MenuItem
            owned_by: Menu
            relationship: each SpecialRun launches one special MenuItem

  - name: Recovery
    summary: New. Marking a dish unavailable or delayed, the offers it sends to tables, and how each is settled.
    behaviour: >
      Signed-in staff mark a dish unavailable or delayed from a ticket line. The mark makes one offer for each
      line holding that dish on every Pending or Preparing order; Completed orders are left alone. Unavailable
      also marks the dish sold out through Menu (FR8.1). Each offer is published to its table within 2 seconds
      (FR8.2). Recovery works out up to 3 alternatives from Menu's dish facts: same category, same or shorter
      preparation time, not sold out, and costing the same or less with the options the swap would give;
      quickest, then cheapest, then by name. Each phone then leaves out those unsafe for its own allergies,
      because allergies never leave the phone (FR8.2, A6, Q6). Answers are swap, remove, or keep waiting (delayed
      only) (FR8.3). The first answer settles the offer through Ordering's swap or remove action; a later one
      changes nothing and gets the settled result (FR8.4, FR8.5, FR8.7). A check on the server every second
      settles offers that are 5 minutes old: unavailable lines are removed, delayed lines stay (FR8.6). When
      Ordering says an order turned Completed or was cancelled, its open offers close with no change (FR8.7).
      An answer is accepted only from the offer's own table while its visit is open, and is checked against the offer's own alternatives, so a phone cannot swap in a dish that was not
      offered or a dearer one (FR8.8, NFR2).
    responsibilities:
      - Mark a dish unavailable or delayed and make the offers (FR8.1)
      - Work out each offer's alternatives (FR8.2)
      - Settle an offer by the first answer, or at 5 minutes, through Ordering (FR8.3 to FR8.7)
      - Close offers when the order completes or is cancelled (FR8.7)
    depends_on:
      - component: Ordering
        interaction: finds open lines holding the dish, swaps or removes a line, and listens for status changes
        style: sync
      - component: Menu
        interaction: reads dish facts for alternatives and marks an unavailable dish sold out
        style: sync
      - component: LiveUpdates
        interaction: publishes offer made and offer settled
        style: event
      - component: StaffAccess
        interaction: guards the mark routes
        style: sync
    dependents:
      - component: Platform
        interaction: creates its storage, starts its settle check and mounts it
      - component: DinerApp
        interaction: shows open offers and sends answers
      - component: StaffApp
        interaction: marks dishes and shows offer state on tickets
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: recovery offers
    entities:
      - name: RecoveryOffer
        identifier: id
        attributes: [id, orderLineId, kind, markedAt, alternatives, settledAt, outcome, settledBy]
        references:
          - entity: OrderLine
            owned_by: Ordering
            relationship: each RecoveryOffer is about one OrderLine; a line has at most one open offer

  - name: Calls
    summary: New. "Call the waiter" and "Ask for the bill", and staff answering them.
    behaviour: >
      A diner's phone opens a waiter call or a bill call for its table's open visit; at most one of each type
      is open at once, so pressing again changes nothing (FR9.1, FR9.2). Signed-in staff tap Done on one call,
      which ends it. Every open and Done is published to the board and the table within 2 seconds. Billing
      ends a table's calls when it closes (FR9.3). A call needs a valid table; a table with no open visit
      opens no call.
    responsibilities:
      - Open a waiter or bill call, one of each at most (FR9.1, FR9.2)
      - End a call on Done, staff-only, or when the table closes (FR9.2, FR9.3)
      - List open calls for the board and the phones (FR9.1)
    depends_on:
      - component: Tables
        interaction: checks the table and its open visit
        style: sync
      - component: LiveUpdates
        interaction: publishes call opened and call done
        style: event
      - component: StaffAccess
        interaction: guards the Done route
        style: sync
    dependents:
      - component: Platform
        interaction: creates its storage and mounts it
      - component: Billing
        interaction: ends the calls when the table closes
      - component: DinerApp
        interaction: makes a call and shows "Staff are on the way"
      - component: StaffApp
        interaction: shows the calls and taps Done
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: table calls
    entities:
      - name: TableCall
        identifier: id
        attributes: [id, visitId, type, openedAt, doneAt]
        references:
          - entity: Visit
            owned_by: Tables
            relationship: each TableCall is made during one Visit; a Visit has at most one open call of each type

  - name: Ratings
    summary: New. Diners rating the dishes of a closed visit, and today's best and worst.
    behaviour: >
      A phone rates a dish of its table's closed visit as happy, neutral or unhappy. Only dishes on that
      visit's bill can be rated (removed lines and cancelled orders are not on it), only for that table, and
      only until the table's next visit opens (FR11.1, FR11.4). Each phone is told apart by a random phone id
      it keeps; a later tap from the same phone replaces its rating of that dish (A5, Q8). For signed-in staff
      it gives today's counts per dish and the 3 best and 3 worst by score (share happy minus share unhappy),
      ranking only dishes with at least 2 ratings today, ties to more ratings then by name, and "not enough
      ratings" with fewer than 2 ranked dishes (FR11.2, FR11.3). "Today" is the restaurant's local day (NFR7).
    responsibilities:
      - Save or replace a phone's rating of a billed dish of a closed visit (FR11.1, FR11.4)
      - Give today's counts and best and worst 3 (FR11.2, FR11.3)
    depends_on:
      - component: Tables
        interaction: checks the visit is closed, belongs to the table and is the table's latest
        style: sync
      - component: Ordering
        interaction: lists the dishes billed on the visit
        style: sync
      - component: LiveUpdates
        interaction: publishes ratings saved, for the Ratings screen
        style: event
      - component: StaffAccess
        interaction: guards today's ratings route
        style: sync
    dependents:
      - component: Platform
        interaction: creates its storage and mounts it
      - component: DinerApp
        interaction: shows the rating prompt and sends taps
      - component: StaffApp
        interaction: shows today's ratings
    external_dependencies:
      - name: SQLite (DB_FILE)
        kind: database
        purpose: dish ratings
    entities:
      - name: DishRating
        identifier: id
        attributes: [id, visitId, phoneId, menuItemId, smiley, ratedAt]
        references:
          - entity: Visit
            owned_by: Tables
            relationship: each DishRating is about a dish of one closed Visit; one per dish per phone per visit
          - entity: MenuItem
            owned_by: Menu
            relationship: each DishRating rates one MenuItem

  - name: SalesReport
    summary: New. The last 30 days of visits and takings, and one day's visits. Stores nothing.
    behaviour: >
      For signed-in staff it works out, when asked, the last 30 local days newest first: closed visits, takings
      (orders that were not cancelled, removed lines left out), the 3 best sellers by quantity (ties to higher
      takings, then name) and the average time from placed to Completed over Completed orders only, "n/a" when
      there are none (FR3.1, FR3.3). A visit counts on the day it was closed; open visits never count (FR3.4).
      One day opens to its visits with table, opened, closed and total (FR3.2). Days follow the computer's local
      time and all sums are whole cents (NFR6, NFR7).
    responsibilities:
      - Work out the 30-day list (FR3.1, FR3.3, FR3.4)
      - Work out one day's visits (FR3.2)
    depends_on:
      - component: Tables
        interaction: lists visits closed in a day
        style: sync
      - component: Ordering
        interaction: lists the orders and lines of those visits
        style: sync
      - component: Billing
        interaction: reads each closed visit's total
        style: sync
      - component: StaffAccess
        interaction: guards the report routes
        style: sync
    dependents:
      - component: Platform
        interaction: mounts its routes
      - component: StaffApp
        interaction: shows the Sales screens
    external_dependencies: []
    entities: []

  - name: DinerApp
    summary: v1, changed. The diner's Menu, Cart and My orders on the phone, in the new look, with options, allergies, specials, recovery, calls, the ready banner and ratings.
    behaviour: >
      v1's shell, tab bar, cart and screens stay, restyled on a diner design system kept beside v1's tokens,
      so the staff screens are untouched (FR12.1 to FR12.3, Q11). Cart lines get their own id, so the same dish
      can be two lines; a dish without options added again still raises its quantity (FR5.3). It keeps the
      phone's allergies, remembered across visits, marks unsafe dishes and warns in the Cart (FR6.1 to FR6.4).
      It keeps a random phone id for ratings, and remembers the last closed visit so the rating prompt survives
      a reload (FR11.1). It shows the options sheet, the 🛎 service sheet, the running special, recovery offers
      filtered by the phone's own allergies, the ready banner with vibration, and the rating smileys (FR2.1,
      FR5.1, FR7.2, FR8.2, FR9.1, FR11.1). It understands every new live event (NFR1, Q12). Banner, vibration
      and timers are screen behaviour only (Q10). Every new control works by keyboard with a 44 px touch area,
      and motion stops under reduced motion (NFR3).
    responsibilities:
      - The diner screens in the new look, keeping v1's tab bar and pills (FR12.1, FR12.2)
      - Cart lines with options and their own ids (FR5.1, FR5.3)
      - The phone's allergies, marks and Cart warning (FR6.1 to FR6.4)
      - The running special, recovery offers, calls, ready banner and ratings (FR2.1, FR7.2, FR8.2, FR9.1, FR11.1)
    depends_on:
      - component: Tables
        interaction: checks the table and its visit
        style: sync
      - component: Menu
        interaction: loads the menu with facts and options
        style: sync
      - component: Ordering
        interaction: places, lists and cancels orders
        style: sync
      - component: Specials
        interaction: reads the running special
        style: sync
      - component: Recovery
        interaction: reads open offers and sends answers
        style: sync
      - component: Calls
        interaction: makes calls and reads open ones
        style: sync
      - component: Ratings
        interaction: sends ratings
        style: sync
      - component: LiveUpdates
        interaction: listens to its table's stream
        style: event
    dependents: []
    external_dependencies:
      - name: Browser local storage
        kind: other
        purpose: the cart, the allergies, the phone id and the last closed visit
    entities:
      - name: Cart
        identifier: tableId
        attributes: [tableId, visitId, lines, submissionKey]
      - name: AllergyProfile
        identifier: phone
        attributes: [allergens]
      - name: PhoneIdentity
        identifier: phoneId
        attributes: [phoneId]
      - name: ClosedVisitPrompt
        identifier: visitId
        attributes: [visitId, tableId, closedAt]
        references:
          - entity: Visit
            owned_by: Tables
            relationship: the phone remembers the closed Visit it may still rate

  - name: StaffApp
    summary: v1, changed. The staff screens, now behind the PIN, with tabs to Specials, Sales and Ratings and the board's additions.
    behaviour: >
      The kitchen board and table bill keep v1's look and gain only their additions: options, Changed and
      removed lines, wait time with amber and red, Unavailable and Delayed per line, calls with Done, and a chime
      mute remembered on the browser (FR5.4, FR8.1, FR9.2, FR10.1 to FR10.3, FR2.2, FR12.3). Every staff page
      shows the PIN screen until signed in, with no order data (FR1.1). A header tab row leads to the new
      Specials, Sales and Ratings screens, with Sign out (FR1.4). It understands every new live event (NFR1).
    responsibilities:
      - The PIN screen and Sign out (FR1.1, FR1.4, FR1.5)
      - The kitchen board and bill additions in v1's look (FR2.2, FR5.4, FR8.1, FR9.2, FR10.1 to FR10.3)
      - The Specials, Sales and Ratings screens (FR7.1, FR3.1, FR3.2, FR11.2, FR11.3)
    depends_on:
      - component: StaffAccess
        interaction: signs in and out, and checks the sign-in
        style: sync
      - component: Tables
        interaction: lists the tables
        style: sync
      - component: Menu
        interaction: changes sold-out marks
        style: sync
      - component: Ordering
        interaction: loads the board and moves orders
        style: sync
      - component: Billing
        interaction: loads the bill and closes the table
        style: sync
      - component: Specials
        interaction: launches specials
        style: sync
      - component: Recovery
        interaction: marks dishes unavailable or delayed
        style: sync
      - component: Calls
        interaction: shows calls and taps Done
        style: sync
      - component: Ratings
        interaction: shows today's ratings
        style: sync
      - component: SalesReport
        interaction: shows the Sales screens
        style: sync
      - component: LiveUpdates
        interaction: listens to the staff stream
        style: event
    dependents: []
    external_dependencies:
      - name: Browser local storage
        kind: other
        purpose: the chime mute choice
      - name: Staff sign-in cookie
        kind: other
        purpose: carries the sign-in on every staff request and the staff stream
    entities:
      - name: ChimeSetting
        identifier: browser
        attributes: [muted]
```

## Component Diagram

```mermaid
flowchart LR
  DinerApp --> Tables
  DinerApp --> Menu
  DinerApp --> Ordering
  DinerApp --> Specials
  DinerApp --> Recovery
  DinerApp --> Calls
  DinerApp --> Ratings
  DinerApp -. events .-> LiveUpdates
  StaffApp --> StaffAccess
  StaffApp --> Tables
  StaffApp --> Menu
  StaffApp --> Ordering
  StaffApp --> Billing
  StaffApp --> Specials
  StaffApp --> Recovery
  StaffApp --> Calls
  StaffApp --> Ratings
  StaffApp --> SalesReport
  StaffApp -. events .-> LiveUpdates
  Platform --> Tables
  Platform --> Menu
  Platform --> Ordering
  Platform --> Billing
  Platform --> LiveUpdates
  Platform --> StaffAccess
  Platform --> Specials
  Platform --> Recovery
  Platform --> Calls
  Platform --> Ratings
  Platform --> SalesReport
  Menu -- guard --> StaffAccess
  Menu -. publish .-> LiveUpdates
  Ordering --> Tables
  Ordering -- price and check dishes --> Menu
  Ordering -- take portions --> Specials
  Ordering -- guard --> StaffAccess
  Ordering -. publish .-> LiveUpdates
  Billing --> Tables
  Billing --> Ordering
  Billing -- end calls --> Calls
  Billing -- guard --> StaffAccess
  Billing -. publish .-> LiveUpdates
  LiveUpdates -- staff stream guard --> StaffAccess
  Specials -- special dishes --> Menu
  Specials -- guard --> StaffAccess
  Specials -. publish .-> LiveUpdates
  Recovery -- swap, remove, listen --> Ordering
  Recovery -- facts, sold out --> Menu
  Recovery -- guard --> StaffAccess
  Recovery -. publish .-> LiveUpdates
  Calls --> Tables
  Calls -- guard --> StaffAccess
  Calls -. publish .-> LiveUpdates
  Ratings --> Tables
  Ratings -- billed dishes --> Ordering
  Ratings -- guard --> StaffAccess
  Ratings -. publish .-> LiveUpdates
  SalesReport --> Tables
  SalesReport --> Ordering
  SalesReport --> Billing
  SalesReport -- guard --> StaffAccess
```

<!-- Text fallback: The diner app calls Tables, Menu, Ordering, Specials, Recovery, Calls and Ratings and listens to LiveUpdates. The staff app calls StaffAccess, Tables, Menu, Ordering, Billing, Specials, Recovery, Calls, Ratings and SalesReport and listens to LiveUpdates. Platform loads every server component. Menu, Ordering, Billing, LiveUpdates (staff stream), Specials, Recovery, Calls, Ratings and SalesReport use StaffAccess's check. Ordering calls Tables, Menu and Specials. Billing calls Tables, Ordering and Calls. Specials calls Menu. Recovery calls Ordering and Menu. Calls calls Tables. Ratings calls Tables and Ordering. SalesReport calls Tables, Ordering and Billing. Menu, Ordering, Billing, Specials, Recovery, Calls and Ratings publish through LiveUpdates. No component calls itself and there are no cycles. -->

## Component Summary

| Component | Status | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|---|
| Platform | v1, changed | Start-up, loading, one-time data steps | every server component | none | AppMeta |
| Tables | v1, changed | Tables and visits, plus closed-visit answers | none | Platform, Ordering, Billing, Calls, Ratings, SalesReport, DinerApp, StaffApp | Table, Visit |
| Menu | v1, changed | Menu, sold-out, dish facts, options, hidden specials | LiveUpdates, StaffAccess | Platform, Ordering, Specials, Recovery, DinerApp, StaffApp | Category, MenuItem, OptionGroup, OptionChoice |
| Ordering | v1, changed | Orders, option lines, swap and remove | Tables, Menu, Specials, LiveUpdates, StaffAccess | Platform, Billing, Recovery, Ratings, SalesReport, DinerApp, StaffApp | Order, OrderLine, LineOption, LegacyOrderLine |
| Billing | v1, changed | Bill and Close table | Tables, Ordering, Calls, LiveUpdates, StaffAccess | Platform, SalesReport, StaffApp | none |
| LiveUpdates | v1, changed | Events and streams | StaffAccess | Platform, Menu, Ordering, Billing, Specials, Recovery, Calls, Ratings, DinerApp, StaffApp | LiveEvent |
| StaffAccess | new | PIN, sign-ins, staff check | none | Platform, Menu, Ordering, Billing, LiveUpdates, Specials, Recovery, Calls, Ratings, SalesReport, StaffApp | StaffSession, SignInAttempts |
| Specials | new | Launch, portions, end | Menu, LiveUpdates, StaffAccess | Platform, Ordering, DinerApp, StaffApp | SpecialRun |
| Recovery | new | Marks, offers, settling | Ordering, Menu, LiveUpdates, StaffAccess | Platform, DinerApp, StaffApp | RecoveryOffer |
| Calls | new | Waiter and bill calls | Tables, LiveUpdates, StaffAccess | Platform, Billing, DinerApp, StaffApp | TableCall |
| Ratings | new | Dish ratings, best and worst | Tables, Ordering, LiveUpdates, StaffAccess | Platform, DinerApp, StaffApp | DishRating |
| SalesReport | new | 30-day sales, a day's visits | Tables, Ordering, Billing, StaffAccess | Platform, StaffApp | none |
| DinerApp | v1, changed | Diner screens | Tables, Menu, Ordering, Specials, Recovery, Calls, Ratings, LiveUpdates | none | Cart, AllergyProfile, PhoneIdentity, ClosedVisitPrompt |
| StaffApp | v1, changed | Staff screens | StaffAccess, Tables, Menu, Ordering, Billing, Specials, Recovery, Calls, Ratings, SalesReport, LiveUpdates | none | ChimeSetting |

## Entity Ownership

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| AppMeta | Platform | key | key, value | none |
| Table | Tables | id | id, label | none |
| Visit | Tables | id | id, tableId, openedAt, closedAt | Table |
| Category | Menu | id | id, name, position | none |
| MenuItem | Menu | id | id, categoryId, name, description, priceCents, image, soldOut, position, allergens, prepMinutes, isSpecial | Category |
| OptionGroup | Menu | id | id, menuItemId, name, kind, position | MenuItem |
| OptionChoice | Menu | id | id, optionGroupId, name, priceCents, position | OptionGroup |
| Order | Ordering | number | number, visitId, status, idempotencyKey, placedAt, statusChangedAt | Visit (Tables) |
| OrderLine | Ordering | id | id, orderNumber, menuItemId, itemName, unitPriceCents, quantity, position, replacedItemName, changedAt, removedAt, removedReason | Order, MenuItem (Menu) |
| LineOption | Ordering | id | id, orderLineId, groupName, choiceName, priceCents | OrderLine |
| LegacyOrderLine | Ordering | id | id, orderNumber, menuItemId, itemName, unitPriceCents, quantity | Order |
| LiveEvent | LiveUpdates | sequence | sequence, streamId, type, tableId, payload, createdAt | Table (Tables) |
| StaffSession | StaffAccess | tokenHash | tokenHash, createdAt, expiresAt, endedAt | none |
| SignInAttempts | StaffAccess | address | address, failedInARow, waitUntil | none |
| SpecialRun | Specials | id | id, menuItemId, startedAt, endsAt, portionsTotal, portionsLeft, endedAt, endReason | MenuItem (Menu) |
| RecoveryOffer | Recovery | id | id, orderLineId, kind, markedAt, alternatives, settledAt, outcome, settledBy | OrderLine (Ordering) |
| TableCall | Calls | id | id, visitId, type, openedAt, doneAt | Visit (Tables) |
| DishRating | Ratings | id | id, visitId, phoneId, menuItemId, smiley, ratedAt | Visit (Tables), MenuItem (Menu) |
| Cart | DinerApp | tableId | tableId, visitId, lines, submissionKey | none |
| AllergyProfile | DinerApp | phone | allergens | none |
| PhoneIdentity | DinerApp | phoneId | phoneId | none |
| ClosedVisitPrompt | DinerApp | visitId | visitId, tableId, closedAt | Visit (Tables) |
| ChimeSetting | StaffApp | browser | muted | none |

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| Platform | SQLite (DB_FILE) | database | the one data file |
| Platform | Built screen files (dist) | other | the React app for every screen route |
| Tables, Menu, Ordering, LiveUpdates, StaffAccess, Specials, Recovery, Calls, Ratings | SQLite (DB_FILE) | database | each its own tables |
| StaffAccess | STAFF_PIN setting | other | the staff PIN, from the environment |
| DinerApp | Browser local storage | other | cart, allergies, phone id, last closed visit |
| StaffApp | Browser local storage | other | chime mute |
| StaffApp | Staff sign-in cookie | other | the sign-in on every staff request and the stream |

No new external or paid service is added (NFR9).

## Transactions and Events

v1's rule holds for every new change: a component validates, writes and publishes its event inside one write transaction, so a change and its live update are saved together or not at all (NFR8). A component that calls another passes its transaction along. In particular:
- placing an order and taking a special's portions are one transaction;
- a recovery answer, its swap or removal, and both events are one transaction;
- closing a table and ending its calls are one transaction.

Repeated taps are safe: the order key stays as in v1, a second call of the same type is a no-op, and a second recovery answer gets the settled result.

New live events, each added to the live client's list of known names (Q12):

| Event | Published by | Goes to |
|---|---|---|
| `special.launched`, `special.portions_changed`, `special.ended` | Specials | everyone |
| `recovery.offered`, `recovery.settled` | Recovery | the table and staff |
| `order.line_swapped`, `order.line_removed` | Ordering | the table and staff |
| `call.opened`, `call.done` | Calls | the table and staff |
| `ratings.saved` | Ratings | staff |

Contract Design fixes the exact names and payloads.

## How the Requirements Land

| Requirement | Components |
|---|---|
| FR1 Staff PIN | StaffAccess, StaffApp; the check in Menu, Ordering, Billing, LiveUpdates and every new component |
| FR2 Notifications | DinerApp (banner), StaffApp (highlight, chime), on v1's events |
| FR3 Past visits and sales | SalesReport, StaffApp |
| FR4 Dish facts | Menu, Platform (data step) |
| FR5 Make it yours | Menu (options, pricing), Ordering (lines), DinerApp, StaffApp, Billing |
| FR6 Allergy shield | DinerApp (on the phone), Menu (allergens) |
| FR7 Chef's special | Specials, Menu (special dishes), Ordering (portions), DinerApp, StaffApp |
| FR8 Smart Order Recovery | Recovery, Ordering (swap, remove), Menu (facts, sold out), DinerApp, StaffApp, Billing |
| FR9 Calls | Calls, Billing (end on close), DinerApp, StaffApp |
| FR10 Ticket timers | StaffApp |
| FR11 Ratings | Ratings, DinerApp, StaffApp |
| FR12 Design system | DinerApp (diner design system), StaffApp (v1 tokens) |
| FR13 Protecting v1 | Platform (add-only data steps), Ordering (v1 lines kept), every changed component keeping v1's behaviour |
| NFR1 Live updates | LiveUpdates, with the new events named in "Transactions and Events"; DinerApp and StaffApp apply them |
| NFR2 Security | StaffAccess (PIN, cookie, wrong-PIN wait), the staff check in every staff route and the staff stream; Recovery and Ratings check each diner answer on the server |
| NFR3 Accessibility | DinerApp, StaffApp |
| NFR4 Tests | Every component, each with its own tests (Units Generation and Code Generation) |
| NFR5 Ports and database file | Platform |
| NFR6 Money | Menu (option prices), Ordering (line prices), Billing, SalesReport |
| NFR7 Time | Ratings, SalesReport (local day), StaffApp (timers) |
| NFR8 All or nothing | Every writing component, through the transaction rule in "Transactions and Events" |
| NFR9 Runs locally | Platform; no external service is added |

`traceability.json` maps every story to the component or entity that realises it; this table is the matching map for the requirements.

## Rationale

| Component | Why it is its own building block |
|---|---|
| StaffAccess | One concern (who is staff) used by every staff route; security code kept in one place and tested once |
| Specials | Its own lifecycle (launch, countdown, end) and its own data; changes for different reasons than the menu |
| Recovery | Its own lifecycle (offer, 5 minutes, settle) and rules; it drives Ordering but does not own lines |
| Calls | Short-lived table state with its own events; nothing else writes it |
| Ratings | Its own data and rules, read only by the Ratings screen |
| SalesReport | A read-only view across Tables, Ordering and Billing; owning no data keeps it from drifting from the bills |
| Menu, Ordering (changed) | Dish facts are facts about dishes, and order lines belong to orders, so they stay with their owners (Q4, Q5) |

**Note for Units Generation:** Ordering is changed by several features (options, specials' portions, recovery's swap and remove), and Menu by several more (dish facts, options, special dishes). Their changes, together with the Specials portion action Ordering calls, belong in one Unit built before the features that use them, so parallel Units never edit them at the same time.

**Alternatives rejected:**
- Folding the features into v1's components (Q1 B): each v1 component would take on several jobs, and parallel Bolts would edit the same files.
- One "v2" component (Q1 C): one large component with many reasons to change.
- Specials keeping their own dishes (Q2 B): Ordering, allergy marks, options and recovery would all have to handle a second kind of dish.
- A separate dish-facts component (Q4 B) or Recovery writing lines itself (Q5 B): either would split ownership of one entity.

The full trade-offs are in `decisions.md`.

## Assumptions & Open Questions

None. Every choice came from Q1 to Q12. Contract Design fixes the routes, event names and payloads; Functional Design fixes the data types, the option groups per dish and the special dishes.
