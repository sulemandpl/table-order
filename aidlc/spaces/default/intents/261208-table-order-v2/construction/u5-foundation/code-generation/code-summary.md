# Code Summary: U5 `u5-foundation`

U5 is v2's walking skeleton (Bolt 5). It upgrades v1's data in place and adds the shared parts the later v2 Units build on:
- dish facts, options and the hidden special dishes;
- order lines with options and line states;
- the staff PIN sign-in on every staff route and the staff stream;
- the Specials and Calls server parts, and the new live events;
- the restyled diner screens with the options sheet, the 🛎 "How can we help?" sheet and My allergies;
- the staff PIN screen, Sign out and the staff tab bar;
- the slot mount points later Units fill.

It finishes US1.1 to US1.5, US2.1, US2.2, US3.1 to US3.3, US4.1 and US8.1.

## Sources

- The approved plan `code-generation-plan.md` (Steps 1 to 14) and `unit-test-instructions.md`.
- U5's functional design: `functional-spec.md`, `rules.md` (BR1.1 to BR11.1) and `entities.md`, with the answers [Q1] to [Q5].
- Contracts C8 to C15 (`inception/contract-design/contract-summary.md`), the Unit definition (`inception/units-generation/unit-of-work.md`) and the requirements (`inception/requirements-analysis/requirements.md`).
- The refined mockups and the approved `design-system.css` (`inception/refined-mockups/mockups/`).
- Project rules: ports and database from `PORT`, `E2E_PORT` and `DB_FILE`; the PIN never in code or in committed tests; `res.sendFile('index.html', { root: distDir })`; v1's tests stay; the 80% line floor is never lowered.

## How to run

From the project root:
- U5's unit and integration tests: `npx vitest run test/u5-foundation`
- U5's browser tests: `npx playwright test e2e/u5-foundation`
- The whole app, v1 and v2 together: `npm test && npm run test:e2e`
- The app itself needs `STAFF_PIN` (6 digits) in the environment. The test setups make a random one each run; it is never written to a file.

## Files created and modified

Server, created:
- `server/components/staff-access/`: `index.ts` (C8: `GET`, `POST` and `DELETE /api/staff/session`, the `staff_session` cookie, the test hooks behind `ENABLE_TEST_HOOKS=1`), `pin.ts` (PIN resolution before the database opens), `repository.ts` (sign-ins by token hash, wrong-PIN counts by address) and `service.ts` (sign-in, `requireStaff`, the wrong-PIN wait, Sign out, cleanup).
- `server/components/specials/`: `index.ts` (C11), `repository.ts` and `service.ts` (launch, portions in the order's transaction, the 1-second end check, portions back to the same run).
- `server/components/calls/`: `index.ts` (C12), `repository.ts` and `service.ts` (open, Done, end at close).
- `server/components/menu/dishFacts.ts` (the one data table of dish facts, options and the 3 specials, from `entities.md`) and `pricing.ts` (`priceWithChoices`).
- `server/staff.ts` (the staff check as v1's components use it).

Server, modified:
- `server/config.ts`, `server/main.ts`, `server/app.ts`, `server/context.ts`, `server/errors.ts`: `STAFF_PIN`, the start-up order, the step pass (BR2.1), `staffRouter` mounting and the new error codes.
- `server/components/menu/` (`index.ts`, `repository.ts`), `ordering/` (`index.ts`, `repository.ts`, `service.ts`), `billing/` (`index.ts`, `service.ts`), `live-updates/` (`events.ts`, `hub.ts`, `index.ts`): the data steps, the C9 and C10 fields, line changes, options on the bill, calls ended at close, staff-only events and the staff stream check.

Client, created:
- `client/src/styles/diner-tokens.css` (the diner design system) and `staff-additions.css`.
- `client/src/allergies/allergyStore.ts`, `client/src/calls/callsState.ts`, `client/src/menu/optionsView.ts`, `client/src/orders/lineView.ts` and `LineDetails.tsx`, `client/src/staff/staffSession.ts` and `staffTabs.ts`.
- `client/src/slots/`: `Slot.tsx`, `slotRegistry.ts` and one folder per slot.
- `client/src/screens/diner/parts/`: `OptionsSheet.tsx`, `ServiceSheets.tsx`, `Sheet.tsx`, `CartAddDialog.tsx`.
- `client/src/screens/staff/PinScreen.tsx` and `client/src/screens/staff/tabs/01-kitchen.ts`; `client/src/vite-env.d.ts`.

Client, modified:
- `App.tsx`, `api/client.ts`, `cart/cartStore.ts`, `live/liveClient.ts`, `live/useLiveEvents.ts`, `shell/DinerShell.tsx`, `shell/StaffShell.tsx`.
- The diner screens (`MenuScreen.tsx`, `CartScreen.tsx`, `parts/*`) and the staff ticket and bill parts (`board/OrderTicket.tsx`, `board/TableCard.tsx`, `board/boardState.ts`, `bill/OrderCard.tsx`, `bill/billView.ts`, `KitchenBoardScreen.tsx`, `TableBillScreen.tsx`).

Tests and test setup:
- Created: `test/helpers/staff.ts`, `test/u5-foundation/` (22 test files, fixtures and the v1 schema fixture), `e2e/u5-foundation/` (8 spec files and helpers), `e2e/global-setup.ts` and `e2e/staff-state.ts`.
- Modified: `playwright.config.ts`, `scripts/e2e-server.mjs`, `test/helpers/server.ts`, and the v1 tests listed under "v1 tests changed".

`package.json` is unchanged: no new dependency.

## Key implementation decisions

- **The step pass (BR2.1)**: each component's data steps run in the order tables, menu, specials, ordering, then the rest by name. Each step runs in its own write transaction, with its `step:<component>:<n>` key written to AppMeta in that same transaction. A failing step rolls back and stops start-up, naming the step. Database changes only add tables and columns with defaults. v1's `order_lines` is copied once into `order_lines_v2` and never written again.
- **The staff PIN** is resolved before the database opens and is never logged. Sign-ins are stored only as token hashes, and the PIN is compared in constant time. Wrong-PIN waits are counted per connection address. The cookie is HTTP-only, SameSite=Strict, Path=/ and lasts 12 hours.
- **Browser tests start signed in.** `e2e/global-setup.ts` signs in once with the run's random PIN and saves the browser state under `test-results/`, so v1's staff tests run as before. The PIN, Sign out and expiry specs start signed out.
- **The diner design system** is scoped under `.d-app`, so the staff screens keep v1's `tokens.css`. v1's token names are mapped onto the new values, so v1's shared components take the new look inside the diner app.
- **"+ Add"**: a dish with options opens the options sheet. A dish without options adds at once and stays one line. For a dish with options, "+ Add" stays on at 20 in cart, because it adds a new line; the 20 limit is per line (BR3.4, BR3.5).
- **Slots** are found with `import.meta.glob` and rendered in file-name order. `cart-add-notice` is a gate before adding.

## v1 tests changed

Each change follows a change chosen at Scope Definition. All other checks in these tests are unchanged.

| Test | What changed | Why |
|---|---|---|
| `test/u1-walking-skeleton/api.test.ts` | Calls go through a signed-in agent; the menu item is compared with `toMatchObject`. | Staff routes need a sign-in (C5/C8); C9 adds fields to menu items. |
| `test/u1-walking-skeleton/db.test.ts` | The items table holds 15 rows (12 dishes and 3 hidden specials); the 12 dishes are still checked. | The special dishes are seeded hidden (BR2.3). |
| `test/u1-walking-skeleton/stream.test.ts` | The staff stream, status moves and sold-out marks carry the staff cookie. | Staff routes and the staff stream need a sign-in (C5/C8). |
| `test/u1-walking-skeleton/platform.test.ts` | The component list includes `calls`, `specials` and `staff-access`; the sold-out mark signs in. | New components (C5/C14); staff routes need a sign-in. |
| `test/u1-walking-skeleton/menu.test.ts` | v1's item fields are checked as a subset. | C9 adds allergens, prepMinutes, optionGroups, isSpecial and special. |
| `test/u1-walking-skeleton/ordering.test.ts` | Lines are checked with `objectContaining`; the "same dish twice is refused" case is removed. | C10 adds line fields (BR3.10); US3.2 allows the same dish on two lines. |
| `test/u1-walking-skeleton/cart-store.test.ts`, `test/u2-diner-screens/place-order.test.ts` | Expected cart lines include `cartLineId`. | Carts are keyed by line id (C2, BR3.9). |
| `test/u4-bill-and-close/api.test.ts` | Calls go through a signed-in agent; the stream test's close carries the staff cookie. | The bill and Close table need a sign-in (C5/C8). |
| `test/u4-bill-and-close/fixtures.ts` | A bill line carries C10's fields. | BR3.10 line shape. |
| `e2e/u1-walking-skeleton/shell.spec.ts` | The table badge reads "🍽Table 5". | The restyled diner header (C1). |
| `e2e/u2-diner-screens/menu-cart.spec.ts` | Dishes without options (Vanilla Ice Cream, Garden Soup, Crispy Calamari) replace Fresh Lemonade, Iced Coffee and Margherita Pizza in three tests, with totals to match. | Those dishes now have options, so "+ Add" opens the options sheet (BR3.4). |
| `e2e/u2-diner-screens/mockup-match.spec.ts` (menu-at-limit) | Lemonade's "+ Add" is expected to stay on at 20; "20 in cart, the most per item" is no longer compared; the wait is for the scroll to stop, not for the page end. | Lemonade has options (BR3.4, BR3.5); v2's taller cards keep the Drinks section from reaching the page end. |
| `e2e/u4-bill-and-close/bill.spec.ts` | Bill rows include the default option ("Mild", "Small"). | Lines placed without choices get the defaults (BR3.2), shown on the bill (F4). |
| `e2e/u4-bill-and-close/keyboard-journey.spec.ts` | The journey orders Crispy Calamari; the bill total is $16.00. | Margherita Pizza now has options (BR3.4); the options sheet by keyboard is in `e2e/u5-foundation/keyboard.spec.ts`. |

## Test coverage summary

| Suite | Tests | Result |
|---|---|---|
| U5 Vitest (`npx vitest run test/u5-foundation`) | 130 in 22 files | all pass |
| U5 Playwright (`npx playwright test e2e/u5-foundation`) | 41 (20 flow tests and 21 mockup-match states) | all pass |
| Whole Vitest suite (`npm test`, v1 and v2) | 300 in 44 files | all pass |
| Whole Playwright suite (`npm run test:e2e`, U1 to U5) | 146 (U1 25, U2 34, U3 28, U4 18, U5 41) | all pass |

Coverage on the whole suite (`coverage/coverage-summary.json`): lines 95.74% (3,934 of 4,109), statements 95.74%, functions 96.88%, branches 95.08%. The 80% line floor holds and was not changed.

During the build, U2's pill test ("a pill scrolls to its category and fills") and its `cart-placing` mockup state each failed once in a run while the machine was busy. Both passed on every later run (the pill test 5 times out of 5 alone), and both passed in the final full run. No test or threshold was changed for them.

## Mockup match

`e2e/u5-foundation/mockup-match.spec.ts` compares 21 states:
- menu: options, service, called, allergies, loading, reconnecting, no allergies set;
- cart: cart, line-limit, empty, placed;
- my-orders: orders, empty, reconnecting;
- staff-pin: pin, typing, wrong, locked, expired;
- the kitchen board and the table bill with option lines.

The screenshot pairs are in `test-results/mockup-match/u5-foundation/`, and every pair was looked at. Differences U5 owned, all fixed:
- My allergies: "Save" now fills the rest of the footer row (`ServiceSheets.tsx`).
- The reconnecting banner now sits under the category pills inside the sticky header, not above the header (`DinerShell.tsx`).
- The empty cart reads "Total · 0 items" (`cartParts.tsx`), and "Total · N items" uses one text style.
- Order placed: "Order placed" is the heading, the order number is large, and both buttons are full width.
- My orders: "Cancel order" is on the left and the total on the right.
- The 12-lines notice keeps the card gap above the first line.

(The last four are in `diner-tokens.css`.)

Left out, owned by later Units (also in `left-out.json`):
- allergy marks (U6) and the special card, pill and states (U6);
- the ready banner (U7) and recovery states (U8);
- "Changed" and "Removed" lines (U8) and rating states (U9);
- board timers, the chime, call chips (U7), and the Specials, Sales and Ratings tabs (U6, U9).

Not compared:
- order numbers and times;
- the mockup's illustrations (the app shows emoji);
- the focus ring on the PIN field, which is focused when the screen opens (kept for keyboard users);
- v1's lead sentence and "Cancel order" on My orders while reconnecting, and the Cart's "+ Add more from the menu" link (v1 behaviour, unchanged).

## Deviations from the plan

- `test/u5-foundation/calls-and-stream.test.ts` (5 tests) was added beside the planned files. It covers the 🛎 sheet's call state and the live client's v2 events (BR7.2, BR1.8).
- `contracts.test.ts` has 6 test blocks; each one loops over every operation and error code of its contract.
- The v1 browser tests in the table above were changed. The plan's Step 13 named the reasons (C1, C2, C5, F4); these tests follow from the options on Margherita Pizza, Fresh Lemonade and Iced Coffee (BR3.4) and the default options on the bill (BR3.2).

## Review findings fixed

None yet: the code review runs at the Unit checkpoint.

## Bugs found by the tests and fixed

- **Sign out showed "Please sign in again" instead of "Staff sign-in".**
  - What went wrong: on Sign out, the server closes this browser's own staff stream with `staff.signed_out`. The staff shell took that for a sign-in that had ended elsewhere.
  - Fix: `client/src/shell/StaffShell.tsx`, lines 42 to 66. A `signingOut` flag is set; the PIN screen is shown at once, before the request; and only a page still signed in can be told its sign-in ended.
  - Regression test: "regression: Sign out shows "Staff sign-in", not "Please sign in again", and staff calls are refused" in `e2e/u5-foundation/sign-out.spec.ts`. Checked to fail without the fix: it read "Please sign in again".
- **A call from a free table showed the server's "visitId is required."**
  - What went wrong: with no open visit, the 🛎 sheet sent an empty visit id.
  - Fix: `client/src/screens/diner/parts/ServiceSheets.tsx`, lines 47 to 53 (`currentVisit`) and 75 to 80. The sheet reads the table's open visit, and with none it says "Place an order first, then call the staff from here." without sending anything.
  - Regression test: "regression: a call from a free table changes nothing and says to place an order first" in `e2e/u5-foundation/calls.spec.ts`. Checked to fail without the fix.
