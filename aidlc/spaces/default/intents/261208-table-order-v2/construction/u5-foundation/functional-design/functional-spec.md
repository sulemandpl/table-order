# Functional Specification: U5 `u5-foundation`

U5 is v2's walking skeleton. Once it is built, a diner orders a dish with options on the restyled screens, a signed-in staff member sees that order on the kitchen board with its options, and a v1 database opened by v2 still has every v1 order and bill.

This file is the source of truth for the Unit's workflows and state machines. The data shapes are in `entities.md` and the decision logic in `rules.md`; the diagram and the rules table below are views of those two files.

## Sources

- **Stories this Unit implements** (`inception/user-stories/stories.md`): US1.1 to US1.5 (staff PIN), US2.1 (upgrade v1's data), US2.2 (the new look), US3.1 to US3.3 (options), US4.1 (My allergies), US8.1 (calls).
- The Unit definition and story map (`inception/units-generation/unit-of-work.md`, `unit-of-work-story-map.md`), the requirements (`inception/requirements-analysis/requirements.md`), the component catalogue (`inception/domain-design/components.md`) and the contracts C8 to C15 (`inception/contract-design/contract-summary.md`).
- The team's answers in `functional-design-questions.md`: US8.1's board pulse is checked at U7 [Q1]; the dish facts, options and special dishes are the ones in the approved mockups [Q2] to [Q5].

## Scope of this Unit

| Area | Built in U5 | Left to a later Unit |
|---|---|---|
| Staff | PIN at start, sign-in, the staff check on every staff route and the staff stream, Sign out, the PIN screen, the staff tab bar with Kitchen | Specials tab (U6), Ratings and Sales tabs (U9) |
| Data | the step pass, dish facts and options, special dishes, the new lines table and the copy of v1's lines | Recovery, ratings tables (U8, U9) |
| Ordering | options, repeated dishes, special portions, swapLine, removeLine, status listeners | the recovery offers that call them (U8) |
| Specials | the server part: launch, portions, ending, events | the Menu's special card and the Specials screen (U6) |
| Calls | the server part, the 🛎 sheet, "Staff are on the way" | the board's pulsing chips and Done button (U7) [Q1] |
| Diner screens | the design system, restyled Menu, Cart and My orders, the options sheet, the My allergies sheet, the 🛎 sheet, the ten mount points | what fills the mount points (U6, U8, U9) |

## Workflows

### W1. Start the app (US1.1, US2.1)

1. Platform reads `PORT`, `E2E_PORT` and `DB_FILE`, as in v1.
2. StaffAccess resolves the PIN first, before anything touches the database: it uses `STAFF_PIN`, or makes one up and prints it once, or stops start-up when the value is not 4 to 6 digits (BR1.1).
3. Platform opens the database. Each component creates its storage, and v1's seed runs on an empty database (BR2.5).
4. The step pass runs every step not yet in AppMeta, component by component (tables, menu, specials, ordering, then the rest), each in its own write transaction and recorded in it (BR2.1, BR2.2):
   - `menu:1` adds the new dish columns with defaults, fills the allergens and preparation times of v1's 12 dishes, adds their option groups and choices, and adds the three special dishes, hidden (BR2.3);
   - `ordering:1` copies every v1 line into the new lines table, numbering each order's lines by v1 row id (BR2.4).
5. The specials check (every second) and the sign-in cleanup (every 10 minutes) start (BR6.4, BR1.10).
6. The server listens.

An invalid PIN stops start-up at step 2, before the database is opened. A failing step stops it at step 4, with that step rolled back and the steps before it kept (each is recorded, so the next start runs only what is left).

### W2. Sign in (US1.2, US1.4)

1. A browser opens any `/staff` page. The staff shell asks `GET /api/staff/session`.
2. When `signedIn` is false, the shell shows only the PIN screen (BR1.8).
3. Staff type 4 to 6 digits; Sign in stays disabled until 4 are typed.
4. `POST /api/staff/session` with the PIN:
   - the address is waiting: 429 `TOO_MANY_TRIES` with `waitSeconds`; the screen counts down and disables the keys (BR1.5);
   - wrong PIN: 401 `WRONG_PIN` with `triesLeft`; the dots shake once (no shake under reduced motion) and the screen says how many tries are left; the 5th wrong PIN starts the 30-second wait;
   - right PIN: a new sign-in and cookie, the count goes back to 0 (BR1.3).
5. The page that was asked for opens.

### W3. A staff request (US1.3)

1. Each staff route and the staff stream pass the one staff check (BR1.4).
2. With no valid sign-in: 401 `SIGN_IN_REQUIRED`, no data, nothing changed. The staff shell then shows the PIN screen (C15 `client.ts`). A staff stream that fails to open asks `GET /api/staff/session` and does the same when `signedIn` is false.
3. A signed-in stream re-checks its sign-in at every 15-second keep-alive (BR1.7).

### W4. Sign out (US1.5)

1. Staff tap Sign out in the staff header.
2. `DELETE /api/staff/session` ends the sign-in, clears the cookie, sends `staff.signed_out` on the browser's staff streams and closes them (BR1.6).
3. The shell shows the PIN screen. Going back to any staff page shows the PIN screen with no order data.

### W5. Choose options and add to the cart (US3.1, US3.2)

1. On the Menu, a dish without option groups: "+ Add" adds it at once; added again, its line's quantity goes up (BR3.4).
2. A dish with option groups: "+ Add" opens the options sheet. Each one-choice group starts on its first choice and each several-choice group is empty; the quantity is 1 (BR3.7).
3. Changing a choice or the quantity updates the price shown on the "Add <n> to cart" button at once.
4. "Add to cart" passes the `cart-add-notice` slot's checks (empty in U5, so it adds at once) and adds a new cart line with its own id and choices (BR3.4, BR11.1).
5. A 13th line is refused with "An order holds at most 12 lines"; a quantity stops at 20 (BR3.5).

### W6. Place an order (US3.2, US3.3)

1. On the Cart, Place order passes the `cart-add-notice` checks, then sends `{ itemId, quantity, choiceIds }` for each line with v1's submission key and the visit id.
2. In one write transaction the server:
   1. checks the table and visit, as in v1;
   2. checks each dish exists, is not sold out and, when special, is running (BR6.2);
   3. checks each line's choices (BR3.1) and the 1 to 12 lines and 1 to 20 quantity limits (BR3.5);
   4. prices each line and copies the names and prices (BR3.2, BR3.3);
   5. takes the special's portions, ending the run when none are left (BR6.3);
   6. writes the order, its lines and options, and the `order.placed` event.
3. After commit the event reaches the kitchen board and the table's phones. A repeated submission key answers with the order already placed, as in v1.
4. The ticket, My orders and the bill show each line's options under its name (BR3.8, BR10.1).

### W7. Set my allergies (US4.1)

1. On any diner tab, the floating 🛎 button (56 px, bottom right, just above "View cart" or "Place order") opens the "How can we help?" sheet, which has "My allergies" with the current choices ("Milk, Peanuts" or "None set").
2. "My allergies" opens a sheet with the 14 allergens as a two-column grid of checkboxes and a count ("2 chosen").
3. Save stores the ticked codes on the phone; Clear all unticks every box (BR4.1, BR4.2).
4. The choice stays across reloads, a closed table and a new visit on the same phone. Other Units read it through `useAllergies()` (C15).

### W8. Call the waiter or ask for the bill (US8.1)

1. On the 🛎 sheet the diner taps "Call the waiter" or "Ask for the bill".
2. `POST /api/tables/{tableId}/calls` with the type and visit id (BR7.1):
   - no call of that type is open: the call opens and `call.opened` is sent to the staff stream and the table's phones;
   - one is already open: nothing changes (`CALL_ALREADY_OPEN`).
3. The sheet shows "Staff are on the way", and the button reads "✓ Waiting" and does nothing (BR7.2). Every phone at the table shows the same, from the event or from `GET /api/tables/{tableId}/calls` on load and reconnect.
4. Staff Done (`POST /api/calls/{callId}/done`) or closing the table ends the call, and the notice goes from the phones (BR7.3, BR7.4).

At U5's sign-off, MT8.1.1 checks the diner's side (steps 1 to 3), and U5's integration test checks that `call.opened` reaches a signed-in staff stream within 2 seconds and that both calls are listed by `GET /api/calls` (BR7.5, BR7.6). The board's pulse and its "Waiter" and "Bill" chips fill the `board-table` mount point in U7, and the board part of AC8.1.1 and AC8.1.3 is checked at U7's sign-off [Q1].

## Criteria delivered in part here

These criteria are traced to U5's rules, but part of each is finished by a later Unit:
- **AC8.1.1, AC8.1.3:** U5 delivers the call, "Staff are on the way" and the delivery to the staff stream within 2 seconds; the board's pulse and chips are U7's [Q1].
- **AC1.2.6:** U5 makes the PIN screen and Sign out keyboard-usable with 44 px targets, and BR5.4 binds every later staff control (Unavailable and Delayed in U8; Done and the chime mute in U7; Specials in U6; Sales and Ratings in U9).
- **AC1.3.2:** U5's one staff check guards every route; the special launch route is U5's, and the mark, Done, sales and ratings routes are added behind it by U7 to U9.
- **AC1.3.4:** U5 refuses bad options and PINs on the server. Allergens never reach the server (they stay on the phone), so the allergy store drops an unknown code (BR4.1). Smileys and recovery answers are refused by U9 and U8.

### W9. Swap or remove a line (services for U8; no screen in U5)

1. `swapLine` and `removeLine` run inside the caller's transaction (BR8.1).
2. A swap takes the new dish and the caller's `choiceIds`, prices them through Menu (defaults fill any empty one-choice group), keeps the old line as `removed` (`swapped`, `replacedBy`) and adds a `changed` line with the old quantity and copied prices. A swap to a running special takes its portions. It is refused when it would raise the line's total (BR8.2).
3. A removal marks the line `removed`; removing the last line cancels the order (BR8.3).
4. A line taken off returns its portions only to the special run it was ordered from, and only while that run is still running (BR6.5).
5. Each status change calls the registered listeners in its transaction (BR8.4).
6. U5's screens show the result without U8: a removed line is struck through at $0.00 on the ticket, My orders and the bill, a line replaced by a swap shows only as its replacement, and U8 adds the words ("Changed", "Removed: unavailable") through the slots (BR3.11).

### Services U5 provides to later Units (C14)

| Service | Rule | Used by |
|---|---|---|
| `staffAccess.requireStaff`, `staffRouter` mounting | BR1.4 | every staff route, U6 to U9 |
| `menu.getItemFacts`, `menu.setSoldOut`, `menu.priceWithChoices` | BR8.5, BR3.1 | U8 alternatives and the unavailable mark |
| `specials.takePortions` | BR6.3 | Ordering (place order, swap) |
| `ordering.listOpenOrdersWithItem`, `listVisitOrders`, `swapLine`, `removeLine`, `onStatusChange` | BR8.2 to BR8.5 | U8, U9 |
| `calls.endForVisit` | BR7.4 | Billing |
| `dataSteps` | BR2.1 | every component with stored data |

### W10. Launch and end a special (server; the screens are U6's)

1. `POST /api/specials/run` with a special dish, 5 to 120 minutes and 1 to 99 portions; only one runs at a time (BR6.1).
2. `special.launched` reaches every open Menu and the staff stream; `GET /api/menu` now lists the dish with `special` (BR6.2).
3. Each order takes portions (W6, BR6.3); the run ends when none are left, when `endsAt` passes (checked every second) or when staff end it (BR6.4), and `special.ended` is sent.

## State Machines

### Order (v1's, with one new way to cancel)

```mermaid
stateDiagram-v2
  [*] --> PENDING: placed
  PENDING --> PREPARING: staff move
  PREPARING --> COMPLETED: staff move
  PENDING --> CANCELLED: diner cancel
  PENDING --> CANCELLED: last line removed
  PREPARING --> CANCELLED: last line removed
  COMPLETED --> [*]
  CANCELLED --> [*]
```

Text: Pending moves to Preparing, then Completed, by staff (signed in). A diner may cancel while Pending, as in v1. New in v2: removing an order's last line (Pending or Preparing) cancels it. Every change calls the status listeners (BR8.4).

### OrderLine

```mermaid
stateDiagram-v2
  [*] --> active: placed or copied from v1
  [*] --> changed: added by a swap
  active --> removed: removeLine (unavailable or diner)
  active --> removed: swapLine (swapped)
  changed --> removed: removeLine or swapLine
  removed --> [*]
```

Text: a line starts active (placed, or copied from v1) or changed (added by a swap). A removal or a swap marks it removed, and it stays on the order for the record. Removed lines count nothing.

### SpecialRun

```mermaid
stateDiagram-v2
  [*] --> running: launched
  running --> ended: last portion taken (sold-out)
  running --> ended: endsAt passed (time-up)
  running --> ended: staff end it (staff)
  ended --> [*]
```

### TableCall

```mermaid
stateDiagram-v2
  [*] --> open: diner calls
  open --> done: staff Done (staff)
  open --> done: table closed (closed)
  done --> [*]
```

### Staff sign-in on a browser

```mermaid
stateDiagram-v2
  [*] --> signedOut
  signedOut --> signedIn: right PIN
  signedOut --> signedOut: wrong PIN (1st to 4th)
  signedOut --> waiting: 5th wrong PIN
  waiting --> signedOut: 30 seconds pass
  signedIn --> signedOut: Sign out
  signedIn --> signedOut: 12 hours pass
  signedIn --> signedIn: right PIN again (new sign-in)
```

Text: wrong PINs are counted per connection address, so clearing the browser does not reset the wait (BR1.5).

## Entity Relationships (derived from `entities.md`)

```mermaid
erDiagram
  Category ||--o{ MenuItem : holds
  MenuItem ||--o{ OptionGroup : has
  OptionGroup ||--o{ OptionChoice : offers
  Visit ||--o{ Order : has
  Order ||--o{ OrderLine : holds
  MenuItem ||--o{ OrderLine : "copied into"
  OrderLine ||--o{ LineOption : has
  Order ||--o{ LegacyOrderLine : "v1 rows"
  MenuItem ||--o{ SpecialRun : "launched as"
  Visit ||--o{ TableCall : has
```

Text fallback: a Category holds MenuItems; a MenuItem has OptionGroups, each with OptionChoices. A Visit has Orders; an Order holds OrderLines (and keeps its v1 rows as LegacyOrderLines); each OrderLine copies one MenuItem and has LineOptions. A special MenuItem may be launched as SpecialRuns. A Visit has TableCalls. StaffSession, SignInAttempts and AppMeta stand alone; Cart, CartLine and AllergyProfile live on the phone.

## Rules Summary (derived from `rules.md`)

| Rule | In short |
|---|---|
| BR1.1 to BR1.11 | PIN from `STAFF_PIN` or made up and printed once; 12-hour cookie sign-in; one staff check on every staff route and the staff stream; 5 wrong PINs make the address wait 30 s; Sign out; stream re-check; PIN screen; diner stays open; cleanup; test hooks for the wait and the clock |
| BR2.1 to BR2.6 | one-time steps in a fixed order, add-only; dish facts and special dishes; v1 lines copied once; fresh database matches; v1 tests listed when changed |
| BR3.1 to BR3.11 | choices must fit the groups, defaults when none are sent; (dish + options) x quantity; names and prices copied; option lines are separate cart lines; 12 lines, quantity 20; options shown under the name; old carts read; v1's `itemName` kept; lines shown by state |
| BR4.1, BR4.2 | 14 allergens kept on the phone across visits; Clear all keeps none |
| BR5.1 to BR5.5 | design system only; fixed tab bar; sticky pills; keyboard, 44 px and reduced motion; mockup match |
| BR6.1 to BR6.5 | launch ranges, one at a time; hidden until running; portions in the order transaction; ending; portions coming back |
| BR7.1 to BR7.6 | one open call of each type; "Staff are on the way"; Done; ended at close; the staff list; delivery to staff within 2 s |
| BR8.1 to BR8.5 | only Ordering changes lines; swap with the caller's choices; remove; status listeners; the C14 read and mark services |
| BR9.1 | every new event saved with its change and understood; diners get their table's events and every no-table event except the staff-only ones |
| BR10.1 | the bill shows options; removed lines count nothing |
| BR11.1 | later Units use the slots and the tabs folder |

## Error and Edge Cases

| Case | What happens |
|---|---|
| `STAFF_PIN=12ab` | Start-up stops, naming `STAFF_PIN` and "4 to 6 digits" (BR1.1) |
| A sign-in expires while the board is open | The next keep-alive sends `staff.signed_out`; the board shows "Please sign in again" (BR1.7, BR1.8) |
| A browser data clear after 5 wrong PINs | Still waiting: the count is by connection address (BR1.5) |
| An option id the dish does not have | `OPTIONS_INVALID`, nothing placed (BR3.1) |
| Two burgers with different spice | Two lines on the cart, the order, the ticket and the bill (BR3.6) |
| A v1 cart saved before the upgrade | Read, given line ids, kept (BR3.9) |
| The upgrade runs a second time | No step runs again; nothing changes (BR2.1) |
| An order for 3 when 2 portions are left | `NOT_ENOUGH_PORTIONS` with `left: 2`; nothing placed (BR6.3) |
| Two taps on "Call the waiter" | One call; the second answers `CALL_ALREADY_OPEN` and the screen still shows "Staff are on the way" (BR7.1) |
| A call from a table with no open visit | `TABLE_CLOSED`; the sheet shows the message and changes nothing (BR7.1) |

## Testing Notes for Code Generation

- **Upgrade:** a fixture copy of a v1 database, opened by v2. Compare every bill with v1's, check v1's line table is unchanged, and check a second start changes nothing (AC2.1.3, AC2.1.4).
- **PIN:** tests set `STAFF_PIN` in the test setup and sign in through `test/helpers/staff.ts`. One test scans the code, the committed tests and the app's log for the PIN (AC1.1.4). Wrong-PIN and 12-hour tests use the test hooks (BR1.11) and clear the wrong-PIN counts when they end, so other tests on 127.0.0.1 are never locked out.
- **v1 compatibility:** an order posted the v1 way (no `choiceIds`) is placed with default choices; every line still carries `itemName`; a diner stream still receives `item.availability_changed` and never `ratings.saved`, live or on catch-up.
- **Specials:** a line cancelled after its run ended, while a second run of the same dish is running, returns nothing to the second run.
- **Contract tests:** call every C8 to C12 operation and check every error code listed for it. Also check every v1 staff route answers `SIGN_IN_REQUIRED` without a sign-in (C15 ownership rule).
- **Playwright** in `e2e/u5-foundation/`: options and two lines of the same dish; the PIN screen, wrong PINs and Sign out; My allergies kept after a reload; calling the waiter; keyboard-only ordering; reduced motion.
- **Mockup match** for menu (`menu` without the allergy marks, which are U6's), `options`, `service`, `called`, `allergies`, `loading`, `reconnecting`; cart (`cart`, `line-limit`, `empty`, `placed`); my-orders (`orders` without the U8 states, `empty`, `reconnecting`); staff-pin (all five states); kitchen board and table bill for options only. Screenshots go in `test-results/mockup-match/u5-foundation/`. What later Units own is left out and listed.

## Assumptions & Open Questions

None.
