# Integration Test Instructions: Table Order v2

How the whole app (v1's U1 to U4 with v2's U5 to U9) is tested across Unit boundaries, in which browsers, and the hand check the team runs at the end.

## Sources

- Initial description: the v2 follow-up exercise built from `ideas/table-order-v2/IDEA.md`. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Each v2 Unit's `code-generation-plan.md` (its `## Testing Contract`), `unit-test-instructions.md` and `code-summary.md` under `construction/u5-foundation/`, `u6-diner-extras/`, `u7-kitchen-extras/`, `u8-order-recovery/` and `u9-ratings-and-sales/` `code-generation/`.
- `inception/requirements-analysis/requirements.md` (NFR1 to NFR9), `inception/user-stories/stories.md` (the manual test cases) and `inception/units-generation/unit-of-work-story-map.md` (which Unit runs each).
- Project rules in `aidlc/spaces/default/memory/project.md`: Testing Posture and the Forbidden and Mandated lists.

## Framework and configuration

| Layer | Tool | Where it runs | Config |
|---|---|---|---|
| Unit | Vitest 3 | Node | `vitest.config.ts` (`test/**/*.test.ts`, 80% line floor over `server/**/*.ts` and `client/src/**/*.ts`) |
| Integration | Vitest 3 + supertest, the real Express app on a temporary SQLite file | Node | `test/helpers/server.ts`, `test/helpers/staff.ts` |
| End to end | Playwright | Real browser engines: Chromium, the installed Google Chrome (`chrome`), WebKit | `playwright.config.ts` (`E2E_BROWSERS` picks the projects; Firefox is never installed or tested) |

The browser-test server (`scripts/e2e-server.mjs`) runs on `E2E_PORT` (default 3100) with `ENABLE_TEST_HOOKS=1`, listening on 127.0.0.1 only, with its own database file (`E2E_DB_FILE`, default `test-results/e2e-db/table-order.db`, deleted before each run). The staff PIN is random per run and lives only in the environment (NFR2). Nothing uses port 3000.

## Cross-Unit boundaries checked

Integration tests start the real app, so every request crosses the same seams the app uses. The key boundaries:

| Boundary | What is checked | Tests |
|---|---|---|
| v1 data -> v2 schema (U5) | A v1 database opens under v2 with every bill unchanged; data steps only add (FR13, US2.1) | `test/u5-foundation/upgrade.test.ts`, `migrations.test.ts` |
| Staff sign-in (U5) -> every staff route of v1 and v2 | Every staff action and the staff live stream refuse `SIGN_IN_REQUIRED` without a sign-in (NFR2, C15) | `test/u5-foundation/staff-*.test.ts`, the U6 to U9 API tests |
| Ordering with options (U5) -> kitchen ticket and bill (v1 U3, U4) | Options reach the ticket and the bill; totals are whole cents and equal the sum of lines (NFR6) | `test/u5-foundation/*`, `e2e/u5-foundation/options.spec.ts` |
| Specials (U5 server, U6 screens) | Launch, live appearance, portions down inside the place-order transaction, end | `test/u6-diner-extras/specials-api.test.ts`, `e2e/u6-diner-extras/special-*.spec.ts` |
| Recovery (U8) -> Ordering's swap and remove (U5) -> bill (U4) | A swap or removal changes the order, the ticket and the bill together, once (NFR8) | `test/u8-order-recovery/recovery-api.test.ts`, `e2e/u8-order-recovery/*.spec.ts` |
| Calls (U5 server, U7 chips) -> Close table (U4) | Calls end when the table closes | `test/u7-kitchen-extras/calls-api.test.ts`, `e2e/u7-kitchen-extras/calls.spec.ts` |
| Close table (U4) -> Ratings and Sales (U9) | A closed visit can be rated and shows on Sales with its bill total | `test/u9-ratings-and-sales/*-api.test.ts`, `e2e/u9-ratings-and-sales/*.spec.ts` |
| Live events (U5) -> every screen | Every new live change reaches the screens it concerns within 2 seconds (NFR1) | The `e2e/u5-foundation` to `u9-ratings-and-sales` specs that wait on a second page without reload |
| The whole journey by keyboard | Order, call, cook, ready, close, rate, then Ratings and Sales, with Tab and Enter only (NFR3) | `e2e/u9-ratings-and-sales/keyboard-journey.spec.ts`, plus v1's `e2e/u4-bill-and-close/keyboard-journey.spec.ts` |

## How to run

From the project root, each as its own command. Stop the app on port 3000 first.

1. Unit and integration tests, with the 80% line floor: `npm test` (writes `test-results/unit.json` and `coverage/coverage-summary.json`).
2. Browser tests in Chromium: `npm run test:e2e` (writes `test-results/e2e.json`).
3. Browser tests in the installed Google Chrome: `E2E_BROWSERS=chrome npx playwright test` (PowerShell: `$env:E2E_BROWSERS='chrome'; npx playwright test`).
4. Browser tests in WebKit: `E2E_BROWSERS=webkit npx playwright test`.

One file while working: `npx vitest run test/u8-order-recovery/recovery-api.test.ts` or `npx playwright test e2e/u9-ratings-and-sales/keyboard-journey.spec.ts`.

The two keyboard journeys skip WebKit by design: WebKit moves Tab to links only when Safari's "Press Tab to highlight each item" is on, which a test cannot set.

## Coverage targets

- 80% of lines across `server/**/*.ts` and `client/src/**/*.ts`, measured by `npm test` on the whole project. Never lowered (project Forbidden list).
- Each Unit's own logic modules at 90% or more, as each Unit's `unit-test-instructions.md` sets out; read per file from the coverage table `npm test` prints.

## Test data

- Every fresh database loads v1's seed menu plus U5's dish facts, options and special dishes.
- Browser tests set state through the screens or the test-only routes (`ENABLE_TEST_HOOKS=1`), never by editing the database. Each spec frees its tables before and after.
- The v1 upgrade test builds a v1 database from `test/u5-foundation/fixtures/v1-schema.sql`.

## Manual test cases: the final hand check of the whole app

The team runs these in the browser at http://localhost:3000 after the automated checks pass. Grouped by the Unit that finishes each story (`unit-of-work-story-map.md`). Phone width means the browser's device mode. The staff PIN is the one printed in the terminal at start, or `STAFF_PIN` when the team set one.

### U5 `u5-foundation` (12 stories, 12 test cases)

- **MT1.1.1 Sign in with the PIN shown at start** (AC1.1.2)
  - **Before:** the app was started with no `STAFF_PIN` set; note the PIN shown in the terminal.
  - **Steps:** 1. Open `/staff`. 2. Enter the PIN from the terminal.
  - **Expected:** the kitchen board opens.
- **MT1.1.2 Sign in with the PIN the manager chose** (AC1.1.1)
  - **Before:** the app was started with `STAFF_PIN` set to a PIN the team chose; use a private browser window.
  - **Steps:** 1. Open `/staff`. 2. Enter the chosen PIN.
  - **Expected:** the kitchen board opens, and the terminal never showed the PIN.
- **MT1.2.1 The staff view asks for the PIN, the diner view doesn't** (AC1.2.1, AC1.2.2, AC1.2.5)
  - **Before:** the app is running; use a private browser window so nobody is signed in.
  - **Steps:** 1. Open `/staff`. 2. Enter the staff PIN. 3. In a new tab, open `/table/5`.
  - **Expected:** step 1 shows the PIN screen with no orders; after step 2 the kitchen board opens; step 3 shows the Menu with no PIN screen.
- **MT1.3.1 The board shows nothing until sign-in** (AC1.3.1)
  - **Before:** use a private browser window; place an order from `/table/5` in a normal window.
  - **Steps:** 1. In the private window, open `/staff/tables/5`. 2. Look for the bill.
  - **Expected:** only the PIN screen shows; no bill, total or Close table button is visible.
- **MT1.4.1 Five wrong PINs** (AC1.4.1, AC1.4.2)
  - **Before:** a browser that is not signed in.
  - **Steps:** 1. Open `/staff`. 2. Enter a wrong PIN 5 times. 3. Enter the right PIN at once. 4. Wait until the countdown ends. 5. Enter the right PIN.
  - **Expected:** after step 3 the screen shows a countdown and stays on the PIN screen; after step 5 the kitchen board opens.
- **MT1.5.1 Sign out ends the sign-in** (AC1.5.1, AC1.5.2)
  - **Before:** sign in at `/staff`.
  - **Steps:** 1. Tap Sign out. 2. Use the browser's Back button. 3. Open `/staff` again.
  - **Expected:** the PIN screen shows after each step, with no orders visible.
- **MT2.1.1 A v1 bill looks the same after the upgrade** (AC2.1.3)
  - **Before:** while the app still runs as v1, place two orders from `/table/3`, complete both on the board, and note the bill total at `/staff/tables/3`; the AI then starts the app as v2 on the same database; sign in at `/staff`.
  - **Steps:** 1. Open `/staff/tables/3`.
  - **Expected:** the same orders, lines and total as noted in v1.
- **MT2.2.1 The new look keeps v1's handholds** (AC2.2.1, AC2.2.2, AC2.2.3)
  - **Before:** the app is running.
  - **Steps:** 1. Switch the browser to phone width. 2. Open `/table/5`. 3. Scroll down to Drinks. 4. Tap the Cart tab, then the My orders tab.
  - **Expected:** the screens look like the v2 mockups; the tab bar stays at the bottom with the current tab highlighted; the pills stay at the top and Drinks is filled in at step 3.
- **MT3.1.1 Options change the price** (AC3.1.1, AC3.1.2, AC3.1.3)
  - **Before:** open `/table/5` with an empty cart.
  - **Steps:** 1. Open a Main that has options. 2. Note the price. 3. Choose an option that costs extra. 4. Add 2 to the cart. 5. Open the Cart.
  - **Expected:** step 1 shows the first spice level selected; after step 3 the price has gone up by the option's price; the cart line shows 2 × the new price.
- **MT3.2.1 Two of the same dish, two ways** (AC3.2.1, AC3.2.2)
  - **Before:** open `/table/5` with an empty cart.
  - **Steps:** 1. Add a Main with the mildest spice level. 2. Add the same Main with the hottest spice level. 3. Open the Cart. 4. Place the order. 5. Open My orders.
  - **Expected:** the Cart shows two lines of that Main with different spice levels; the order is placed and My orders shows both lines.
- **MT3.3.1 Options reach the kitchen and the bill** (AC3.3.1, AC3.3.2)
  - **Before:** sign in at `/staff`; from `/table/5`, place an order with one Main on hot spice and extra cheese.
  - **Steps:** 1. Look at table 5's ticket on the board. 2. Open `/staff/tables/5`.
  - **Expected:** the ticket and the bill both show "Hot" and "Extra cheese" under the Main, and the bill's line price includes the extra cheese.
- **MT4.1.1 Allergies are remembered** (AC4.1.1, AC4.1.2)
  - **Before:** open `/table/5` on a phone-width browser.
  - **Steps:** 1. Open My allergies. 2. Choose Milk and Peanuts and save. 3. Refresh the page. 4. Open My allergies again.
  - **Expected:** Milk and Peanuts are still chosen.
- **MT8.1.1 Call the waiter** (AC8.1.1, AC8.1.2)
  - **Before:** sign in at `/staff`; open `/table/5` in another tab.
  - **Steps:** 1. On `/table/5`, tap "Call the waiter". 2. Tap it again. 3. Look at table 5's card on the board.
  - **Expected:** `/table/5` shows "Staff are on the way"; table 5's card pulses with "Waiter"; tapping twice changed nothing.

### U6 `u6-diner-extras` (7 stories, 8 test cases)

- **MT4.2.1 Unsafe dishes are marked** (AC4.2.1, AC4.2.3)
  - **Before:** open `/table/5` with no allergies set.
  - **Steps:** 1. Look over the Menu. 2. Open My allergies, choose Milk, and save. 3. Look over the Menu again.
  - **Expected:** step 1 shows no marks; step 3 shows "Contains milk" on exactly the dishes listed with milk.
- **MT4.3.1 The Cart warns, the diner decides** (AC4.3.1, AC4.3.2, AC4.3.3)
  - **Before:** open `/table/5`, set Milk as an allergy, and add one dish that contains milk.
  - **Steps:** 1. Open the Cart. 2. Tap Place order. 3. Choose to go back. 4. Tap Place order again. 5. Confirm.
  - **Expected:** step 2 shows a warning naming the dish and milk; after step 3 nothing is placed; after step 5 the order is placed.
- **MT5.1.1 Launch a special** (AC5.1.1, AC5.1.2)
  - **Before:** sign in at `/staff`; no special is running.
  - **Steps:** 1. Open Specials. 2. Pick a special. 3. Set 30 minutes and 10 portions. 4. Launch it.
  - **Expected:** the special shows as running, with a countdown from 30:00 and "10 left".
- **MT5.1.2 Out-of-range values** (AC5.1.3)
  - **Before:** sign in at `/staff`; no special is running.
  - **Steps:** 1. Open Specials. 2. Pick a special. 3. Set 200 minutes and 10 portions. 4. Try to launch.
  - **Expected:** it is not launched and the screen says the time must be 5 to 120 minutes.
- **MT5.2.1 The special appears live** (AC5.2.1, AC5.2.2)
  - **Before:** open `/table/5` in one tab; sign in at `/staff` in another; no special is running.
  - **Steps:** 1. In `/staff`, launch a special for 30 minutes with 10 portions. 2. Switch to `/table/5` without refreshing. 3. Add the special to the cart. 4. Open the Cart.
  - **Expected:** the special is on the Menu with a countdown and "10 left"; it is in the Cart at its price.
- **MT5.3.1 Portions go down, and more than is left is refused** (AC5.3.1, AC5.3.2, AC5.3.3)
  - **Before:** sign in at `/staff` and launch a special with 3 portions; open `/table/2` and `/table/5` in two tabs.
  - **Steps:** 1. On `/table/2`, order 1 of the special. 2. Look at the special on `/table/5`. 3. On `/table/5`, add the special with quantity 3 and place the order. 4. Lower the quantity to 2 and place the order. 5. Look at the Menu on `/table/5`.
  - **Expected:** step 2 shows "2 left"; step 3 is refused with a message naming the special; step 4 is placed; at step 5 the special is no longer on the Menu.
- **MT5.4.1 The special runs out of time** (AC5.4.2, AC5.4.3)
  - **Before:** sign in at `/staff` and launch a special for 5 minutes; open `/table/5` and add the special to the cart.
  - **Steps:** 1. Stay on the Menu until the countdown reaches 0. 2. Open the Cart.
  - **Expected:** the special disappears from the Menu; the Cart line says it is no longer available and is left out of the total.
- **MT7.1.1 The ready banner on the Menu** (AC7.1.1, AC7.1.2)
  - **Before:** sign in at `/staff`; place an order from `/table/5` and stay on its Menu.
  - **Steps:** 1. On the board, start preparing the order. 2. Mark it completed. 3. Switch to `/table/5`. 4. Dismiss the banner.
  - **Expected:** a banner names the order number as ready; the tab bar stays visible; the banner goes after step 4.

### U7 `u7-kitchen-extras` (3 stories, 3 test cases)

- **MT7.2.1 Highlight and mute** (AC7.2.1, AC7.2.2)
  - **Before:** sign in at `/staff` with the sound on; open `/table/5` in another tab.
  - **Steps:** 1. Place an order from `/table/5`. 2. Watch the board. 3. Mute the chime on the board. 4. Reload the board. 5. Place another order from `/table/5`.
  - **Expected:** step 2 shows the new ticket highlighted with a chime; after step 5 the new ticket is highlighted with no chime.
- **MT8.2.1 Answer a call** (AC8.2.1, AC8.2.2)
  - **Before:** sign in at `/staff`; on `/table/5`, tap "Call the waiter" and "Ask for the bill".
  - **Steps:** 1. On the board, tap Done on table 5's waiter call. 2. Look at the card. 3. Look at `/table/5`.
  - **Expected:** the card still shows the bill call; `/table/5` shows only the bill request as waiting.
- **MT9.1.1 A ticket turns amber, then red** (AC9.1.1, AC9.1.2, AC9.1.3)
  - **Before:** sign in at `/staff`; place an order from `/table/5`.
  - **Steps:** 1. Look at the ticket. 2. Wait 10 minutes. 3. Look again within 30 seconds. 4. Wait 10 more minutes. 5. Look again within 30 seconds.
  - **Expected:** step 1 shows no colour and "just now" or "0 min"; step 3 shows the ticket amber with "Waiting long"; step 5 shows it red with "Late".

### U8 `u8-order-recovery` (5 stories, 6 test cases)

- **MT6.1.1 One tap reaches every affected table** (AC6.1.1, AC6.1.2)
  - **Before:** sign in at `/staff`; place an order with the same Main from `/table/2` and from `/table/5`, in two tabs.
  - **Steps:** 1. On table 2's ticket, tap Unavailable on that Main. 2. Look at the `/table/2` and `/table/5` tabs. 3. Open the Menu on `/table/5`.
  - **Expected:** both tables show a recovery offer for that Main; the Menu shows it "Sold out".
- **MT6.2.1 Alternatives respect my allergies** (AC6.2.1, AC6.2.2, AC6.2.3)
  - **Before:** on `/table/5`, set Milk as an allergy and order the dearest Main; sign in at `/staff`.
  - **Steps:** 1. On the board, tap Unavailable on that Main. 2. Look at the offer on `/table/5`.
  - **Expected:** at most 3 Mains are listed, quickest first, none containing milk, none dearer than the ordered Main.
- **MT6.2.2 Nothing fits** (AC6.2.4)
  - **Before:** on `/table/5`, order the cheapest, quickest Main; sign in at `/staff`.
  - **Steps:** 1. On the board, tap Delayed on that Main. 2. Look at the offer on `/table/5`.
  - **Expected:** no alternatives; only "Remove this dish" and "Keep waiting".
- **MT6.3.1 Swap a dish** (AC6.3.1, AC6.3.2, AC6.3.3)
  - **Before:** sign in at `/staff`; from `/table/5`, order 2 of a Main that has a cheaper, quicker Main alongside it; note the total.
  - **Steps:** 1. On the board, tap Unavailable on that Main. 2. On `/table/5`, tap the first alternative. 3. Look at table 5's ticket. 4. Open My orders. 5. Open `/staff/tables/5`.
  - **Expected:** the ticket shows 2 of the new Main marked "Changed"; My orders and the bill show the new dish and the same new total, lower than or equal to the noted one.
- **MT6.4.1 Remove an unavailable dish** (AC6.4.1)
  - **Before:** sign in at `/staff`; from `/table/5`, order one Starter and one Main; note the total.
  - **Steps:** 1. On the board, tap Unavailable on the Main. 2. On `/table/5`, tap "Remove this dish". 3. Open My orders.
  - **Expected:** the order now holds only the Starter, and the total has gone down by the Main's price.
- **MT6.5.1 An unanswered offer** (AC6.5.1, AC6.5.3)
  - **Before:** sign in at `/staff`; from `/table/5`, order one Starter and one Main; then close the `/table/5` tab.
  - **Steps:** 1. On the board, tap Unavailable on the Main. 2. Wait 5 minutes. 3. Open `/table/5` and go to My orders.
  - **Expected:** the Main is shown as "Removed: unavailable", and the order total covers only the Starter.

### U9 `u9-ratings-and-sales` (4 stories, 4 test cases)

- **MT10.1.1 Rate after closing** (AC10.1.1, AC10.1.2, AC10.1.3)
  - **Before:** sign in at `/staff`; from `/table/5`, order two dishes; complete the order on the board; close table 5 at `/staff/tables/5`.
  - **Steps:** 1. Look at `/table/5`. 2. Tap the happy smiley for the first dish. 3. Tap the unhappy smiley for the same dish. 4. Reload the page.
  - **Expected:** both dishes are listed with three labelled smileys; the first dish ends on unhappy; after the reload the list is still offered.
- **MT10.2.1 Today's ratings** (AC10.2.1, AC10.2.2)
  - **Before:** close two tables that ordered the same two dishes; on both phones, rate dish A happy and dish B unhappy.
  - **Steps:** 1. Sign in at `/staff`. 2. Open Ratings.
  - **Expected:** dish A shows 2 happy and is first in the best list; dish B shows 2 unhappy and is first in the worst list.
- **MT11.1.1 Today's row** (AC11.1.1, AC11.1.2)
  - **Before:** from `/table/5`, order two of a Main and one Drink; complete the order; close table 5; sign in at `/staff`.
  - **Steps:** 1. Open Sales. 2. Read today's row.
  - **Expected:** today is the first row; it counts the closed visit, shows its total as takings, lists the Main first among best sellers, and shows an average time.
- **MT11.2.1 A day's visits** (AC11.2.1)
  - **Before:** close table 5 and table 7 today after each placed an order; sign in at `/staff`.
  - **Steps:** 1. Open Sales. 2. Open today.
  - **Expected:** two visits are listed, table 5 and table 7, each with its opened and closed times and its total.

34 manual test cases in all, covering all 31 stories.
