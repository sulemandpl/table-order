# Business Rules: U5 `u5-foundation`

The rules U5 enforces. Numbering: BR1 staff PIN and sign-in, BR2 data upgrade, BR3 options and order lines, BR4 allergies on the phone, BR5 diner screens and design system, BR6 specials (server), BR7 calls, BR8 line changes and status listeners, BR9 live updates, BR10 the bill, BR11 mount points and staff tabs.

## Sources

- Requirements FR1, FR4, FR5, FR6.1, FR7, FR9, FR12, FR13, NFR1 to NFR3, NFR5 to NFR8 (`inception/requirements-analysis/requirements.md`).
- The acceptance criteria of US1.1 to US1.5, US2.1, US2.2, US3.1 to US3.3, US4.1 and US8.1 (`inception/user-stories/stories.md`).
- The component catalogue (`inception/domain-design/components.md`), the decisions ADR-007 to ADR-018 (`decisions.md`) and the contracts C8 to C15 (`inception/contract-design/contract-summary.md`).
- The team's answers in `functional-design-questions.md` [Q1] to [Q5].

```yaml
rules:
  # ---------------- BR1 Staff PIN and sign-in ----------------
  - id: BR1.1
    statement: The staff PIN is resolved once at start, before the server listens.
    category: validation
    applies_to: StaffAccess start-up
    trigger: npm start
    logic: >
      IF STAFF_PIN is set and is 4 to 6 digits THEN use it and print nothing about it.
      IF STAFF_PIN is unset or empty THEN make a random 6-digit PIN (leading zeros allowed) and print it once.
      IF STAFF_PIN is set to anything else THEN stop start-up with a message naming STAFF_PIN and "4 to 6 digits".
    violation: start-up stops with exit code 1
    source: FR1.3

  - id: BR1.2
    statement: The PIN is never written into the code, the committed test files or any log, and never stored or echoed.
    category: policy
    applies_to: StaffAccess, tests, logging
    trigger: always
    logic: IF anything would log, store or return the PIN THEN it must not; the only output is BR1.1's one line. Tests read the PIN from STAFF_PIN set in the test setup.
    violation: a test scans the code, committed tests and the app's log for the PIN and fails
    source: NFR2, AC1.1.4

  - id: BR1.3
    statement: A correct PIN creates a 12-hour sign-in carried by a cookie.
    category: authorization
    applies_to: POST /api/staff/session
    trigger: the PIN screen's Sign in
    logic: >
      IF the address is not waiting (BR1.5) AND the PIN is 4 to 6 digits AND matches (constant-time) THEN
      end any sign-in this browser already holds, create a StaffSession with a random token, store only its
      hash, set the staff_session cookie (HTTP-only, SameSite=Strict, Path=/, max age 12 hours) and reset the
      address's wrong-PIN count to 0.
    violation: VALIDATION_FAILED (not 4 to 6 digits), WRONG_PIN with triesLeft
    source: FR1.2, FR1.4, AC1.2.2, AC1.4.4

  - id: BR1.4
    statement: Every staff route and the staff live stream need a valid sign-in.
    category: authorization
    applies_to: v1's staff routes (sold-out mark, board, status moves, bill, close, staff stream) and every v2 staff route
    trigger: each request
    logic: >
      IF the request has no staff_session cookie, or its hash matches no session, or the session has ended or
      expiresAt is past THEN answer 401 SIGN_IN_REQUIRED with no data and change nothing. The check is one
      middleware, ctx.services.staffAccess.requireStaff, which v1's components put on their staff routes; a
      component's staffRouter is mounted under /api behind it (C14).
    violation: 401 SIGN_IN_REQUIRED
    source: FR1.1, FR1.2, AC1.2.4, AC1.3.1 to AC1.3.3

  - id: BR1.5
    statement: Five wrong PINs in a row make the connection address wait 30 seconds.
    category: constraint
    applies_to: SignInAttempts
    trigger: POST /api/staff/session
    logic: >
      IF waitUntil is in the future THEN refuse with TOO_MANY_TRIES and waitSeconds (whole seconds left,
      rounded up) without checking the PIN. IF the PIN is wrong THEN add 1 to failedInARow; IF it reaches 5 THEN
      set waitUntil = now + 30 s. IF the wait has passed THEN the count starts again from 0. A correct PIN sets
      the count to 0. The address is the connection's own; no forwarded header is trusted.
    violation: 429 TOO_MANY_TRIES
    source: FR1.5, AC1.4.1 to AC1.4.4

  - id: BR1.6
    statement: Sign out ends the sign-in at once and closes the browser's staff streams.
    category: authorization
    applies_to: DELETE /api/staff/session
    trigger: Sign out
    logic: IF a session matches the cookie THEN set endedAt = now, clear the cookie, send staff.signed_out on that session's open staff streams and close them. Answer 204 even when already signed out.
    violation: none
    source: FR1.4, AC1.5.1, AC1.5.2

  - id: BR1.7
    statement: Every open staff stream re-checks its sign-in at each 15-second keep-alive.
    category: authorization
    applies_to: the staff live stream
    trigger: every keep-alive
    logic: IF the stream's session has ended or expired THEN send staff.signed_out and close the stream.
    violation: stream closed
    source: FR1.2, FR1.4

  - id: BR1.8
    statement: Every staff page shows the PIN screen, and no order data, until the browser is signed in.
    category: authorization
    applies_to: StaffApp
    trigger: opening any /staff page; a 401 SIGN_IN_REQUIRED; staff.signed_out; a staff stream that fails to open while GET /api/staff/session says signedIn false
    logic: IF not signed in THEN render only the PIN screen; after sign-in render the page that was asked for. A sign-in that ended while the page was open shows "Please sign in again".
    violation: none
    source: FR1.1, AC1.2.1 to AC1.2.4, AC1.5.2

  - id: BR1.9
    statement: Diner pages, actions and the diner stream stay open without a PIN.
    category: policy
    applies_to: /table/<id>, the diner routes, the diner stream
    trigger: always
    logic: IF a request is a diner route THEN no sign-in is checked, exactly as in v1.
    violation: none
    source: FR1.6, AC1.2.5

  - id: BR1.10
    statement: Ended and expired sign-ins, and wrong-PIN counts whose wait has passed, are deleted every 10 minutes.
    category: policy
    applies_to: StaffSession, SignInAttempts
    trigger: a timer every 10 minutes
    logic: IF a session ended or expired more than 1 hour ago, or an address has had no wrong PIN for 10 minutes and is not waiting, THEN delete the row.
    violation: none
    source: NFR2

  - id: BR1.11
    statement: Tests can reset the wrong-PIN counts and move StaffAccess's clock, only when test hooks are on.
    category: policy
    applies_to: StaffAccess test hooks
    trigger: ENABLE_TEST_HOOKS=1 (never set by npm start)
    logic: >
      A test hook clears every SignInAttempts row, and another sets a clock offset that StaffAccess adds to now,
      so a test can pass the 30-second wait or the 12 hours without waiting. Every browser test that enters wrong
      PINs clears the counts when it ends, because all Playwright tests share 127.0.0.1. Without the setting the
      hooks do not exist.
    violation: none
    source: FR1.4, FR1.5, NFR4

  # ---------------- BR2 Data upgrade ----------------
  - id: BR2.1
    statement: One-time data steps run once each, in a fixed order, at start.
    category: policy
    applies_to: Platform step pass
    trigger: npm start
    logic: >
      FOR each component in the order tables, menu, specials, ordering, then the rest by name, FOR each of its
      steps by number: IF AppMeta has no step:<id> THEN run it in a write transaction and record step:<id> in
      the same transaction. IF a step fails THEN roll it back and stop start-up with the step's id in the message.
    violation: start-up stops; the database is left as it was before that step
    source: FR4.3, FR13.2, AC2.1.4

  - id: BR2.2
    statement: Data steps only add tables, columns with defaults and rows; no v1 row is changed or deleted.
    category: constraint
    applies_to: every data step
    trigger: each step
    logic: IF a step would drop, rename or rewrite a v1 table, column or row THEN it is not allowed. Filling a new column on an existing row (dish facts) is allowed.
    violation: a test compares v1's tables before and after the upgrade and fails
    source: FR13.2, AC2.1.3

  - id: BR2.3
    statement: The menu step gives v1's 12 dishes their facts and options and adds the three special dishes.
    category: calculation
    applies_to: menu:1
    trigger: the step pass
    logic: IF a v1 dish exists THEN set its allergens and prepMinutes and add its option groups and choices from the table in entities.md; add the three special dishes with isSpecial true, hidden. Dishes already present are left alone.
    violation: none
    source: FR4.1, FR4.2, FR4.3, FR7.1, AC2.1.1, AC2.1.2

  - id: BR2.4
    statement: The ordering step copies every v1 order line into the new lines table, once.
    category: calculation
    applies_to: ordering:1
    trigger: the step pass
    logic: >
      FOR each LegacyOrderLine THEN add an OrderLine with lineId v1-<id>, the same order, dish, name, priceCents,
      unitPriceCents = priceCents, quantity and position, state active and no options. LegacyOrderLine is not
      changed. From then on, lines are read and written only in OrderLine.
    violation: a test opens a copy of a v1 database and compares every bill with v1's
    source: FR5.6, FR13.2, AC2.1.3

  - id: BR2.5
    statement: A fresh, empty database gets v1's tables, categories and dishes plus the facts, options and special dishes.
    category: calculation
    applies_to: seed and the step pass
    trigger: npm start on an empty database
    logic: v1's seed runs first, then the step pass adds the facts, options and special dishes, so the result is the same as an upgraded v1 database.
    violation: none
    source: FR4.4, AC2.1.5

  - id: BR2.6
    statement: v1's tests stay in the suite; one is changed only when a chosen change makes it out of date, and is listed under "v1 tests changed".
    category: policy
    applies_to: the test suite
    trigger: every build of U5
    logic: >
      IF a v1 test calls a staff route without signing in, or keys the cart on dish id, or checks a restyled
      diner label, or expects a line's unitPriceCents to be the dish price on a line with options, THEN update it
      and list it with its reason. Otherwise leave it unchanged. Lines keep v1's itemName field (BR3.10), and an
      order sent without choiceIds gets the default choices (BR3.1), so v1's order tests need no change for those.
    violation: the Unit's code-summary.md misses a changed v1 test
    source: FR13.1, AC2.1.6

  # ---------------- BR3 Options and order lines ----------------
  - id: BR3.1
    statement: A dish's chosen options must fit its groups.
    category: validation
    applies_to: Menu priceWithChoices, place order
    trigger: placing an order; adding to the cart
    logic: >
      IF a line sends no choiceIds at all (as v1's screens and tests do) THEN it gets the first choice of each
      one-choice group and nothing from the several-choice groups. IF it sends choiceIds and a choice id is not in
      one of the dish's groups, or appears twice, THEN refuse. IF a one-choice group then has not exactly one
      choice THEN refuse. A several-choice group may have none, some or all. A dish with no groups takes no choices.
    violation: 400 OPTIONS_INVALID naming the dish and group
    source: FR5.1, AC1.3.4, AC3.1.4

  - id: BR3.2
    statement: A line's price is (dish price + chosen options' prices) x quantity, in whole cents, worked out on the server.
    category: calculation
    applies_to: OrderLine
    trigger: placing an order
    logic: unitPriceCents = dish priceCents + sum of chosen choices' priceCents; lineTotalCents = unitPriceCents x quantity; the order total is the sum of its active and changed lines.
    violation: none
    source: FR5.2, NFR6, AC3.1.3

  - id: BR3.3
    statement: Names and prices of the dish and its options are copied into the order when it is placed.
    category: policy
    applies_to: OrderLine, LineOption
    trigger: placing an order
    logic: IF the menu later changes THEN a placed order still shows the copied names and prices.
    violation: none
    source: FR5.2

  - id: BR3.4
    statement: A dish added with options becomes its own cart line; a dish without options added again raises its line's quantity.
    category: policy
    applies_to: cartStore
    trigger: "+ Add" or the options sheet's "Add to cart"
    logic: IF the dish has no option groups AND a line for it exists THEN add to that line's quantity (up to 20). OTHERWISE add a new line with its own cartLineId and choices.
    violation: none
    source: FR5.3, AC3.1.5, AC3.2.1, AC3.2.3

  - id: BR3.5
    statement: An order holds 1 to 12 lines, each of quantity 1 to 20.
    category: validation
    applies_to: Cart, place order
    trigger: adding a line; changing a quantity; placing an order
    logic: IF the cart already holds 12 lines THEN refuse a 13th and show "An order holds at most 12 lines". IF a quantity would pass 20 THEN stop it at 20. The server refuses an order outside these limits.
    violation: 400 VALIDATION_FAILED naming lines or quantity
    source: FR5.5, AC3.2.4

  - id: BR3.6
    statement: The same dish may appear on several lines of one order.
    category: constraint
    applies_to: place order
    trigger: placing an order
    logic: IF two lines have the same dish THEN keep both, each with its own lineId, options and quantity.
    violation: none
    source: FR5.3, AC3.2.2

  - id: BR3.7
    statement: The options sheet opens with each one-choice group on its first choice and each several-choice group empty, and shows the price for the current choices and quantity.
    category: calculation
    applies_to: options sheet
    trigger: opening a dish with options; changing a choice or the quantity
    logic: shown price = (dish price + chosen options) x quantity, updated at once. Picking a choice in a one-choice group unselects the other; it can never be left empty.
    violation: none
    source: FR5.1, AC3.1.1, AC3.1.2, AC3.1.4

  - id: BR3.8
    statement: The kitchen ticket, My orders and the table bill show each line's options under its name, in menu order, joined by " · ".
    category: policy
    applies_to: kitchen board, My orders, table bill
    trigger: showing a line
    logic: IF a line has options THEN show them under the dish name (for example "Hot · No onions"). IF it has none THEN show it exactly as v1 does.
    violation: none
    source: FR5.4, AC3.3.1 to AC3.3.3

  - id: BR3.9
    statement: A cart saved by v1 is read and each line given a cart line id, keeping its dish and quantity.
    category: policy
    applies_to: cartStore
    trigger: loading a cart saved before v2
    logic: IF a stored line has no cartLineId THEN give it one and no choices. A dish with one-choice groups and no choices gets its groups' first choices.
    violation: none
    source: FR13.1

  - id: BR3.10
    statement: Every line the server sends keeps v1's fields and adds C10's.
    category: policy
    applies_to: order responses, the board, the bill, order.placed and the other order events
    trigger: sending a line
    logic: >
      Each line carries v1's itemId, itemName, quantity and unitPriceCents, plus C10's lineId, name (the same
      text as itemName), priceCents (the dish price), lineTotalCents, options, state, removedReason and replacedBy.
      unitPriceCents is now the dish price plus options, which is v1's value for every line without options.
    violation: none
    source: FR5.4, FR13.1 (C10)

  - id: BR3.11
    statement: U5's screens show every line by its state.
    category: policy
    applies_to: kitchen ticket, My orders, table bill
    trigger: showing an order
    logic: >
      An active line shows as in v1, with its options. A changed line shows the same way; its "Changed" mark and
      "in place of" words come from the ticket-line and my-orders-line slots (U8). A removed line is shown struck
      through at $0.00 on the ticket, My orders and the bill, and left out of every total; its reason words come
      from the slots (U8). A line removed by a swap is not shown on My orders or the bill, only its replacement.
    violation: none
    source: FR5.4, FR8.4, FR8.5 (C10, C15)

  # ---------------- BR4 Allergies on the phone ----------------
  - id: BR4.1
    statement: The phone's allergies are any of the 14 declared allergens, saved on the phone and kept across visits.
    category: validation
    applies_to: AllergyProfile, My allergies sheet
    trigger: Save on the My allergies sheet
    logic: Save stores the ticked codes under table-order:allergies. Codes not among the 14 are dropped when read. Closing the table and opening a new visit leave them unchanged.
    violation: an unknown code is ignored
    source: FR6.1, AC1.3.4, AC4.1.1, AC4.1.2

  - id: BR4.2
    statement: Clearing every allergy keeps none.
    category: policy
    applies_to: AllergyProfile
    trigger: Clear all, then Save
    logic: IF no allergen is ticked THEN store an empty list, and every screen behaves as with no allergies (as in v1).
    violation: none
    source: FR6.1, FR6.4, AC4.1.3

  # ---------------- BR5 Diner screens and the design system ----------------
  - id: BR5.1
    statement: Menu, Cart and My orders use only the diner design system's values and components.
    category: policy
    applies_to: DinerApp
    trigger: every diner screen
    logic: Colours, type scale, spacing, radius, shadows and components come from the diner tokens file beside v1's tokens; the staff screens keep v1's tokens.
    violation: a check finds a diner style not taken from the tokens
    source: FR12.1, FR12.3, AC2.2.1, AC2.2.7

  - id: BR5.2
    statement: The bottom tab bar (Menu, Cart with its count, My orders) stays fixed with the current tab highlighted, and the cart summary and Place order sit just above it.
    category: policy
    applies_to: diner shell
    trigger: always
    logic: as v1, restyled.
    violation: none
    source: FR12.2, AC2.2.2

  - id: BR5.3
    statement: The Menu's category pills stay at the top while scrolling, scroll smoothly to their category, and the pill of the category on screen is filled in.
    category: policy
    applies_to: Menu
    trigger: scrolling; tapping a pill
    logic: as v1, restyled.
    violation: none
    source: FR12.2, AC2.2.3

  - id: BR5.4
    statement: Every control works by keyboard and has a 44 px touch area; all motion stops under reduced motion.
    category: policy
    applies_to: every new or changed control (diner and staff)
    trigger: always
    logic: IF the device asks for reduced motion THEN no transition, animation or smooth scroll runs. Every new control is reachable by Tab, works with Enter or Space, and sheets trap focus and close on Escape.
    violation: the keyboard and reduced-motion tests fail
    source: NFR3, AC1.2.6, AC2.2.4, AC2.2.5

  - id: BR5.5
    statement: Each new or changed screen shows its mockup's headings, labels, buttons and messages.
    category: policy
    applies_to: U5's screens
    trigger: the mockup-match spec
    logic: the spec sets up each mockup state U5 builds and checks its words; parts owned by later Units are left out and listed.
    violation: the mockup-match spec fails
    source: FR12.4, AC2.2.6

  # ---------------- BR6 Specials (server part) ----------------
  - id: BR6.1
    statement: Staff launch a special dish for 5 to 120 minutes with 1 to 99 portions, one special at a time.
    category: validation
    applies_to: POST /api/specials/run
    trigger: launch
    logic: >
      IF minutes is not 5 to 120 or portions not 1 to 99 THEN refuse naming the field and range. IF the dish is not
      a special dish THEN refuse. IF a run is running THEN refuse naming it. OTHERWISE create the run with
      endsAt = now + minutes and portionsLeft = portions, and publish special.launched.
    violation: VALIDATION_FAILED, ITEM_NOT_FOUND, SPECIAL_ALREADY_RUNNING
    source: FR7.1, FR7.5

  - id: BR6.2
    statement: A special dish shows on the Menu only while its run is running.
    category: policy
    applies_to: GET /api/menu
    trigger: each menu request
    logic: IF a dish is special THEN list it only when its run is running, with special { runId, endsAt, left }.
    violation: none
    source: FR7.1, FR7.2, AC2.1.2

  - id: BR6.3
    statement: An order takes the special's portions in the place-order transaction.
    category: constraint
    applies_to: Specials takePortions
    trigger: placing an order holding a special dish
    logic: >
      IF the run has ended or endsAt is past THEN refuse the whole order with SPECIAL_NOT_RUNNING. IF the order's
      quantity of that dish is more than portionsLeft THEN refuse with NOT_ENOUGH_PORTIONS and left. OTHERWISE
      lower portionsLeft, set each of those lines' specialRunId to the run, and publish
      special.portions_changed; IF it reaches 0 THEN end the run (sold-out) in the same transaction.
    violation: 409 SPECIAL_NOT_RUNNING, 409 NOT_ENOUGH_PORTIONS
    source: FR7.3, FR7.4

  - id: BR6.4
    statement: A running special ends within 1 second of its endsAt, or when staff end it.
    category: policy
    applies_to: SpecialRun
    trigger: a check every second; DELETE /api/specials/run
    logic: IF endsAt has passed THEN set endedAt and endReason time-up and publish special.ended. Staff ending it sets endReason staff.
    violation: SPECIAL_NOT_RUNNING when nothing runs
    source: FR7.4

  - id: BR6.5
    statement: Portions taken by a line come back when that line is taken off while the same run is still running.
    category: calculation
    applies_to: SpecialRun
    trigger: a diner cancel, a line removal or a swap away from the special dish
    logic: IF the line's specialRunId names the run that is running now THEN add the line's quantity back to portionsLeft and publish special.portions_changed. A line of an earlier run of the same dish, or of an ended run, returns nothing.
    violation: none
    source: FR7.3 (C10)

  # ---------------- BR7 Calls ----------------
  - id: BR7.1
    statement: A diner opens a waiter or bill call for the table's open visit; at most one of each type is open.
    category: constraint
    applies_to: POST /api/tables/{tableId}/calls
    trigger: "Call the waiter" or "Ask for the bill" on the 🛎 sheet
    logic: >
      IF the table id is not 1 to 10 THEN refuse with TABLE_NOT_FOUND. IF the type is not waiter or bill THEN
      refuse with VALIDATION_FAILED naming type. IF the table has no open visit or the visitId is not it THEN
      refuse with TABLE_CLOSED. IF a call of that
      type is open for the visit THEN change nothing and answer CALL_ALREADY_OPEN with the open call. OTHERWISE
      open the call and publish call.opened, which reaches the staff stream and the table's phones.
    violation: 404 TABLE_NOT_FOUND, 400 VALIDATION_FAILED, 409 CALL_ALREADY_OPEN, 409 TABLE_CLOSED
    source: FR9.1, FR9.2, AC8.1.1 to AC8.1.3

  - id: BR7.6
    statement: A new call reaches the staff stream within 2 seconds, and GET of a table's calls answers an empty list when no visit is open.
    category: policy
    applies_to: Calls, LiveUpdates
    trigger: a call opened; GET /api/tables/{tableId}/calls
    logic: >
      call.opened is saved in the call's transaction and sent after commit, so a signed-in staff stream receives it
      within 2 seconds (U5's integration test measures it). With no open visit, GET answers { calls: [] }. How
      the board shows the call (the pulse and the Waiter and Bill chips) is U7's, checked at U7's sign-off [Q1].
    violation: none
    source: FR9.1, NFR1, AC8.1.1, AC8.1.3

  - id: BR7.2
    statement: The diner sees "Staff are on the way" for each open call, and that call's button reads "✓ Waiting" and does nothing.
    category: policy
    applies_to: the 🛎 sheet
    trigger: an open call; call.opened; call.done
    logic: IF the table has an open call of a type THEN show "Staff are on the way" and disable that type's button. Both calls can be open at once.
    violation: none
    source: FR9.2, AC8.1.1, AC8.1.2, AC8.1.3

  - id: BR7.3
    statement: Staff end a call with Done; repeating Done changes nothing.
    category: authorization
    applies_to: POST /api/calls/{callId}/done
    trigger: Done
    logic: IF the call is open THEN set doneAt and doneReason staff and publish call.done. IF it is already done THEN answer with the same call.
    violation: 401 SIGN_IN_REQUIRED, 404 NOT_FOUND
    source: FR9.2

  - id: BR7.4
    statement: Closing the table ends its open calls in the same transaction.
    category: policy
    applies_to: Billing close, Calls endForVisit
    trigger: Close table
    logic: FOR each open call of the visit THEN set doneAt and doneReason closed and publish call.done with reason closed.
    violation: none
    source: FR9.3

  - id: BR7.5
    statement: Staff read every open call for the board.
    category: authorization
    applies_to: GET /api/calls
    trigger: the board loads; the staff stream reconnects
    logic: return every call with no doneAt. The board's pulse and chips are U7's; at U5 the call is checked by this list and the staff stream [Q1].
    violation: 401 SIGN_IN_REQUIRED
    source: FR9.1, AC8.1.1

  # ---------------- BR8 Line changes and status listeners (services for U8) ----------------
  - id: BR8.1
    statement: Only Ordering's swapLine and removeLine change a placed order's lines.
    category: policy
    applies_to: OrderLine
    trigger: always
    logic: IF another component needs a line changed THEN it calls these services in its own transaction.
    violation: none
    source: ADR-011, FR8.4, FR8.5

  - id: BR8.2
    statement: A swap keeps the old line as removed (swapped, replacedBy) and adds a changed line with the old quantity, carried choices and copied prices, never raising the total.
    category: calculation
    applies_to: Ordering swapLine
    trigger: a call from U8
    logic: >
      IF the order is Completed or Cancelled THEN STATUS_CONFLICT. IF the line is missing or removed THEN
      LINE_NOT_FOUND. IF the new dish is sold out THEN ITEM_SOLD_OUT. The caller passes choiceIds (U8 passes the
      offer's carriedChoiceIds); swapLine prices them with Menu's priceWithChoices, which adds the new dish's
      first choice for any one-choice group they leave empty and refuses a choice the dish does not have
      (OPTIONS_INVALID). IF the new dish is special THEN its run must be running and takePortions takes the
      quantity, setting the new line's specialRunId (BR6.3). IF the new line's lineTotalCents would be more than
      the old line's THEN VALIDATION_FAILED with reason dearer. OTHERWISE apply, return any special portions of
      the old line (BR6.5) and publish order.line_swapped.
    violation: the listed errors
    source: FR8.4, FR8.8 (C14)

  - id: BR8.3
    statement: A removal keeps the line as removed with its reason; removing the last line cancels the order.
    category: calculation
    applies_to: Ordering removeLine
    trigger: a call from U8
    logic: IF the line is the order's last active or changed line THEN mark it removed and cancel the order, publishing order.line_removed with orderStatus CANCELLED, then order.cancelled. OTHERWISE mark it removed and publish order.line_removed.
    violation: STATUS_CONFLICT, LINE_NOT_FOUND
    source: FR8.5 (C14)

  - id: BR8.4
    statement: Every order status change tells the registered listeners inside its transaction, cancels included.
    category: policy
    applies_to: Ordering onStatusChange
    trigger: a staff move, a diner cancel, a cancel by removal
    logic: call each listener with { number, tableId, from, to }; IF a listener throws THEN the change rolls back.
    violation: the change is refused
    source: FR8.7 (C14)

  - id: BR8.5
    statement: U5 provides the read and mark services of C14 that U8 and U6 use, inside the caller's transaction.
    category: policy
    applies_to: ctx.services.menu, ctx.services.ordering, ctx.services.calls
    trigger: a call from another component
    logic: >
      menu.getItemFacts(itemIds) answers each dish's category, allergens, prepMinutes, optionGroups, priceCents,
      soldOut and isSpecial, with special dishes included. menu.setSoldOut(itemId, soldOut) does what v1's
      sold-out route does, publishing item.availability_changed. ordering.listOpenOrdersWithItem(itemId) answers
      the Pending and Preparing orders holding an active or changed line of the dish. ordering.listVisitOrders
      gives the C10 line shape. calls.endForVisit is BR7.4. Each runs only in the caller's transaction and writes
      only its owner's tables.
    violation: none
    source: FR8.1, FR8.2 (C14)

  # ---------------- BR9 Live updates ----------------
  - id: BR9.1
    statement: Every new event is saved with its change and understood by every screen.
    category: policy
    applies_to: LiveUpdates, useLiveEvents
    trigger: each new change
    logic: >
      The event is written in the change's transaction and sent after commit. The live client knows every v2 event
      name (special.*, order.line_swapped, order.line_removed, call.*, staff.signed_out, recovery.*, ratings.saved),
      so none is dropped; a screen that reconnects catches up as in v1.
      Who gets what, live and on catch-up alike: a diner stream gets the events of its own table plus every event
      with no table (as v1 does, so item.availability_changed and every special.* event still arrive), except the
      staff-only events. A staff stream gets every event. The staff-only events are ratings.saved (saved with a
      staff-only flag, so catch-up also leaves it out of diner streams) and staff.signed_out (never saved, sent
      only on the staff stream being closed).
    violation: none
    source: NFR1, NFR8, AC8.1.1

  # ---------------- BR10 The bill ----------------
  - id: BR10.1
    statement: The bill shows each line's options and line price; removed lines and cancelled orders count nothing.
    category: calculation
    applies_to: Billing
    trigger: loading the bill
    logic: the total is the sum of active and changed lines of orders that are not cancelled; everything else on the bill looks as in v1.
    violation: none
    source: FR5.4, NFR6, AC3.3.2, AC3.3.4

  # ---------------- BR11 Mount points and staff tabs ----------------
  - id: BR11.1
    statement: Later Units add screen parts only through the named mount points and the staff tabs folder.
    category: policy
    applies_to: DinerApp, StaffApp
    trigger: building U6 to U9
    logic: >
      U5 places the ten slots of C15 (menu-top, menu-card, cart-add-notice, app-overlay, my-orders-line,
      after-close, ticket-header, ticket-line, board-table, board-top). An empty slot shows nothing. The staff
      tab bar lists the files in the tabs folder by their order; U5 adds Kitchen.
    violation: none
    source: FR12.3, ADR-016 (C15)
```

## Summary

| Group | Rules | What they cover |
|---|---|---|
| BR1 Staff PIN and sign-in | BR1.1 to BR1.11 | PIN at start, sign-in, the staff check, wrong-PIN wait, Sign out, stream re-check, PIN screen, diner stays open, cleanup, test hooks |
| BR2 Data upgrade | BR2.1 to BR2.6 | the step pass, add-only, dish facts and specials, copying v1's lines, fresh database, v1 tests |
| BR3 Options and order lines | BR3.1 to BR3.11 | valid choices (defaults when none are sent), line prices, copying, cart lines, limits, repeated dishes, the options sheet, showing options, old carts, v1's line fields kept, lines shown by state |
| BR4 Allergies on the phone | BR4.1, BR4.2 | the 14 allergens, kept across visits, clearing |
| BR5 Diner screens | BR5.1 to BR5.5 | design system, tab bar, sticky pills, keyboard and reduced motion, mockup match |
| BR6 Specials | BR6.1 to BR6.5 | launch, hidden until running, portions, ending, portions coming back |
| BR7 Calls | BR7.1 to BR7.6 | opening, "Staff are on the way", Done, ending at close, the staff list, delivery to staff within 2 s |
| BR8 Line changes | BR8.1 to BR8.5 | only Ordering changes lines, swap, remove, status listeners, the C14 read and mark services |
| BR9 Live updates | BR9.1 | every new event saved and understood |
| BR10 The bill | BR10.1 | options and totals on the bill |
| BR11 Mount points | BR11.1 | slots and the staff tabs folder |

## Assumptions & Open Questions

None.
