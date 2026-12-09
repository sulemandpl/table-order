# Code Generation Plan: U5 `u5-foundation` (Bolt 5, v2's walking skeleton)

## Summary

- Builds: v2's foundation: the v1 data upgrade, dish facts and options, the new order lines, the staff PIN, the Specials and Calls server parts, the new live events, and the restyled diner screens with the options, My allergies and 🛎 sheets, the PIN screen and the mount points.
- Touches: `server/` (platform, menu, ordering, billing, live-updates, tables, and the new staff-access, specials and calls components), `client/src/` (shells, diner screens, staff shell, slots, stores, styles), `test/u5-foundation/`, `e2e/u5-foundation/`, `playwright.config.ts`, `scripts/e2e-server.mjs`, and the v1 tests a chosen change makes out of date.
- Tests: about 75 unit and integration tests across 11 components, plus 8 Playwright spec files (options, PIN, sign-out, allergies, calls, keyboard, reduced motion, mockup match). v1's tests stay in the suite.

## Sources

- The design for this Unit: `construction/u5-foundation/functional-design/functional-spec.md`, `rules.md` (BR1.1 to BR11.1), `entities.md`, and the answers in `functional-design-questions.md` [Q1] to [Q5].
- The contracts C8 to C15 (`inception/contract-design/contract-summary.md`), the Unit definition (`inception/units-generation/unit-of-work.md`), the requirements (`inception/requirements-analysis/requirements.md`) and the refined mockups (`inception/refined-mockups/mockups/`).
- Bolt plan: the v1 data upgrade comes first and is checked against a v1 database before anything is built on it (`inception/delivery-planning/bolt-plan.md`, Delivery Planning Q2).
- Project rules: ports and the database file from `PORT`, `E2E_PORT` and `DB_FILE`; the PIN never in code or committed tests; screens served with `sendFile('index.html', { root })`; v1's tests stay; the 80% line floor is never lowered.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "org",
  "ordering": "implement each applicable testable layer, then write and run that layer's tests.",
  "scope": "dpl-workshop",
  "test_strategy": "standard",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "project",
      "text": "These notes add to the methodology the framework sets; they don't change it.\n- **Browser tests:** besides unit and integration tests, every Unit adds Playwright tests in `e2e/<unit>/` for its main flows. The walking skeleton installs Playwright with Chromium.\n- **Verification command:** `npm test && npm run test:e2e`.\n  - `npm test` writes `test-results/unit.json` and `coverage/coverage-summary.json`.\n  - `npm run test:e2e` writes `test-results/e2e.json`.\n  - The workshop dashboard reads these files.\n- **Mockup match:**\n  - Every Unit adds `e2e/<unit>/mockup-match.spec.ts`. For each refined mockup the Unit builds, it sets up the same state and checks that the screen shows the mockup's headings, labels, buttons, messages and status words.\n  - It saves the mockup and app screenshots side by side in `test-results/mockup-match/<unit>/`.\n  - Parts that a later Unit owns are left out of the comparison and listed.\n- **Browsers checked at Build and Test:**\n  - Chromium, the installed Google Chrome, and WebKit (Safari's engine).\n  - Firefox is not installed or tested.\n  - Build and Test also adds a keyboard-only test of the whole journey, for NFR6.\n- **Ports and database:** every port and the SQLite database file come from environment variables, so Bolts built in parallel never share either:\n  - `PORT`, default 3000: the app the team uses, in the main folder only.\n  - `E2E_PORT`, default 3100: the browser tests. Specs that need their own server use `E2E_PORT` + 100 and + 200 (3200 and 3300 by default).\n  - `DB_FILE`: the database file.\n  - Each parallel Bolt runs its tests with its own `E2E_PORT`: 4100, 5100, 6100 and 7100, in batch order. It also uses its own `DB_FILE` inside its worktree.\n- **In v2,** the verification command runs v1's tests and v2's together, so every Bolt also proves v1 still works.\n- **A flaky test** is fixed in the test code; a threshold is never lowered.\n- **Manual test cases (written at User Stories, run at each Unit's sign-off).** (Added by the facilitator on 2026-11-24.)\n  - **How many:** every story gets 1 manual test case, and a second one only for an error or edge case that matters to the user. Never more than 2 per story.\n  - **Where:** in `stories.md`, right after the story's acceptance criteria, under a line \"Manual test cases:\". Each test case is a bullet item, never a heading, so story counts stay right.\n  - **Numbering:** `MT<story number>.<n>`, so US1.1's test cases are MT1.1.1 and MT1.1.2.\n  - **What each one holds:**\n    - a short title and the acceptance criteria it covers;\n    - **Before:** the starting state, set up by hand in the browser (for example \"place an order from `/table/5` first\"). Never by editing the database or calling the API;\n    - **Steps:** at most 6 numbered steps, one action each, with the real page (`/table/<id>` or `/staff`);\n    - **Expected:** what the person sees on screen when it passes.\n  - **Written for a person:** no code and no tools besides the browser. Phone width means the browser's device mode.\n  - **Questions:** writing them adds no questions; User Stories still asks none. At the User Stories gate the AI says how many manual test cases it wrote.\n  - **Which Unit runs them:** the Unit that finishes the story, from the Units Generation story map. A story split across Units is tested at the last of them.\n  - **At each Unit's sign-off:**\n    - In step 4 of the Unit checkpoint routine, the AI's step-by-step test instructions are that Unit's manual test cases, each with its ID, Before, Steps and Expected. For the parallel Bolts, they come grouped by Unit.\n    - The team runs each one in the browser, then replies \"Approve\" when all pass, or \"Request Changes\" naming the failed IDs and what they saw.\n    - A failed manual test case is handled like a bug the tests caught: fixed, given its own \"regression: …\" automated test, and listed in the Unit's `code-summary.md`. The AI runs the checkpoint routine again, then asks the team to rerun the failed test cases.\n  - **Build and Test:** its test instructions list every manual test case, grouped by Unit, as the final hand check of the whole app."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:5537e3b4d8ed47b0d6524e985a48cbfa61e11e35f4b98a2b8592e5e51ac2e331",
  "contract_sha256": "sha256:9eae6ccaa5388866dfb1aa732b9ac3d6450b5af6e7816313de8c37eac6473ebd"
}
```

## Steps

Methodology: test-after. Each layer is built, then its tests are written and run with the Unit-scoped command in `unit-test-instructions.md`. Stop the app on port 3000 before the build starts; start it again only after this Unit's tests pass (project rules).

### Step 1: Structure and configuration
- [x] Create the new component folders `server/components/staff-access/`, `server/components/specials/` and `server/components/calls/`, each with `index.ts` following v1's component module shape (C5), plus `dataSteps` and `staffRouter` support in the module type (C14).
- [x] `server/config.ts`: read `STAFF_PIN` (raw, validated later by StaffAccess) beside `PORT`, `E2E_PORT` and `DB_FILE`. Nothing logs it.
- [x] Create the client folders `client/src/slots/` (one subfolder per C15 slot, each with a `.gitkeep`), `client/src/allergies/`, `client/src/screens/staff/tabs/`, and the file `client/src/styles/diner-tokens.css`.
- Stories: all U5 stories (groundwork). Rules: BR11.1.

### Step 2: Test runner and test setup
- [x] Confirm `vitest` and Playwright run as in v1 (`npx vitest run test/u1-walking-skeleton/platform.test.ts`).
- [x] `playwright.config.ts`: give the web server a random 6-digit `STAFF_PIN` made when the config loads (never written to a file), and pass it to the tests through the environment. `scripts/e2e-server.mjs` passes `STAFF_PIN` on to the app.
- [x] `test/helpers/staff.ts`: `signIn(page | request, pin = process.env.STAFF_PIN)` and `resetSignInAttempts()` (C15). `test/helpers/server.ts`: set a random `STAFF_PIN` per test server when none is set.
- [x] Record the Unit-scoped commands in `unit-test-instructions.md` (already written; check they run).
- Rules: BR1.2, BR1.11.

### Step 3: Data model and the data upgrade - implement (first, per Delivery Planning Q2)
- [x] `server/db.ts` and `server/app.ts`: the step pass (BR2.1): steps run component by component in the order tables, menu, specials, ordering, then the rest by name; each step in its own write transaction with its `step:<component>:<n>` key written to AppMeta in the same transaction; a failing step rolls back and stops start-up naming the step.
- [x] `server/main.ts` start-up order (W1): resolve the PIN before opening the database; then storage, v1 seed, step pass, timers, listen.
- [x] Menu `menu:1` (BR2.3): add the `allergens`, `prep_minutes` and `is_special` columns with defaults to `menu_items`; create `option_groups` and `option_choices`; fill the facts and options of v1's 12 dishes and add the three special dishes, from one data table in `server/components/menu/dishFacts.ts` (the values in `entities.md`, [Q5]).
- [x] Ordering `ordering:1` (BR2.4): create `order_lines_v2` (with `line_id`, `price_cents`, `unit_price_cents`, `position`, `special_run_id`, `state`, `removed_reason`, `replaced_by_line_id`, `changed_at`, `removed_at`) and `line_options`; copy every row of v1's `order_lines` once, `line_id` `v1-<id>`, positions by v1 row id within each order. v1's `order_lines` is never written again.
- [x] Storage for the new components: `staff_sessions`, `sign_in_attempts`, `special_runs`, `table_calls`; LiveUpdates' events table gains a `staff_only` column with default 0 (BR9.1).
- Stories: US2.1. Rules: BR2.1 to BR2.5, BR9.1.

### Step 4: Data model and the data upgrade - write and run tests
- [x] `test/u5-foundation/upgrade.test.ts` (8 tests): build a v1 database from `test/u5-foundation/fixtures/v1-schema.sql` (v1's tables as signed off, with v1 orders and lines across 3 visits), open it with v2, and check: every bill equals v1's; v1's `order_lines` rows are unchanged; the 12 dishes have their facts and options; the special dishes exist and are hidden; a second start changes nothing; a failing step rolls back and stops start-up; an empty database gets 10 tables, 4 categories, 12 dishes, the facts and the specials; positions follow v1 row ids. When `data-v1/checkpoint-u4.db` exists, one more test opens a copy of it made under `test-results/` (the original is never opened for writing) and compares its bills.
- [x] Run the Unit-scoped command; all pass.
- Stories: US2.1 (AC2.1.1 to AC2.1.5).

### Step 5: Repositories - implement
- [x] Menu repository: dish facts, option groups and choices; special dishes left out of `GET /api/menu` unless their run is running; `getItemFacts`.
- [x] Ordering repository: read and write `order_lines_v2` and `line_options` only; lines returned in the BR3.10 shape (v1's `itemName` and `unitPriceCents` kept, C10's fields added).
- [x] StaffAccess repository (sessions by token hash; attempts by address), Specials repository (runs, at most one running), Calls repository (one open call per visit and type).
- [x] LiveUpdates: the `staff_only` flag on save and in the stream filter, live and on catch-up (BR9.1).
- Rules: BR3.10, BR6.2, BR7.1, BR9.1.

### Step 6: Repositories - write and run tests
- [x] `test/u5-foundation/menu-repo.test.ts` (5), `ordering-repo.test.ts` (6), `staff-repo.test.ts` (5), `specials-repo.test.ts` (5), `calls-repo.test.ts` (5), `live-filter.test.ts` (5: a diner stream still gets `item.availability_changed` and every `special.*`, never `ratings.saved`, live or on catch-up; a staff stream gets all).
- [x] Run the Unit-scoped command; all pass.

### Step 7: Business logic - implement
- [x] StaffAccess service: PIN resolution (BR1.1), constant-time compare, sign-in (BR1.3), `requireStaff` (BR1.4), wrong-PIN wait per connection address (BR1.5), sign-out (BR1.6), stream re-check hook (BR1.7), cleanup timer (BR1.10), test hooks behind `ENABLE_TEST_HOOKS=1` (BR1.11).
- [x] Menu service: `priceWithChoices` with defaults when no choices are sent (BR3.1, BR3.2), `setSoldOut` (BR8.5).
- [x] Ordering service: place order with options, repeated dishes, limits, copied names and prices, special portions in the transaction (BR3.1 to BR3.6, BR6.3); `swapLine` (BR8.2), `removeLine` (BR8.3), `onStatusChange` for every status change, cancels included (BR8.4), `listOpenOrdersWithItem`, `listVisitOrders` (BR8.5).
- [x] Specials service: launch (BR6.1), `takePortions` (BR6.3), the 1-second end check and staff end (BR6.4), portions back to the same run only (BR6.5).
- [x] Calls service: open (BR7.1), Done (BR7.3), `endForVisit` (BR7.4), list.
- [x] Billing: options and line states on the bill, totals from active and changed lines (BR10.1, BR3.11); Close table ends open calls in its transaction (BR7.4).
- [x] Every new change saves its event in its own transaction (NFR8).
- Stories: US1.1, US1.3 to US1.5, US3.1 to US3.3, US8.1. Rules: BR1.x, BR3.x, BR6.x, BR7.x, BR8.x, BR10.1.

### Step 8: Business logic - write and run tests
- [x] `test/u5-foundation/staff-access.test.ts` (8: the three PIN cases, the PIN scan of code, committed tests and log, constant-time path, sign-in replaces the old one, 12-hour expiry with the clock hook, wait after 5 and reset), `pricing.test.ts` (7: AC3.1.3's 2,700 cents, invalid choice, missing one-choice group, defaults when no choices are sent, several-choice none, duplicate choice, dish without groups), `ordering-v2.test.ts` (8: two lines of one dish, limits, copied prices unaffected by a later menu change, swap rules including dearer, sold out, special and carried choices, remove and cancel-by-last-line, status listeners on every change and rollback when one throws), `specials.test.ts` (7: ranges, one at a time, hidden until running, portions and refusals, ending at 0 and at endsAt, portions back only to the same run), `calls.test.ts` (6: open, repeat, both types, Done and repeat Done, end at close, TABLE_CLOSED and TABLE_NOT_FOUND), `billing-v2.test.ts` (5: options on the bill, removed lines at $0.00 out of the total, swapped line shown once, cancelled orders, v1 bill unchanged).
- [x] Run the Unit-scoped command; all pass.

### Step 9: API and live stream - implement
- [x] C8 `/api/staff/session` GET, POST, DELETE; the `staff_session` cookie (HTTP-only, SameSite=Strict, Path=/, 12 hours).
- [x] `requireStaff` on v1's staff routes (sold-out mark, board, status moves, bill, close) and on `?scope=staff`; each component's `staffRouter` mounted under `/api` behind it.
- [x] C9 menu fields; C10 order body `{ itemId, quantity, choiceIds }` and the new error codes; C11 `/api/specials`, `/api/specials/run`; C12 `/api/tables/{tableId}/calls`, `/api/calls`, `/api/calls/{callId}/done`.
- [x] C13: every v2 event name registered; staff streams re-check at each 15-second keep-alive and send `staff.signed_out` before closing; Sign out closes the browser's staff streams.
- [x] Screen routes keep `res.sendFile('index.html', { root: distDir })` (project rules).
- Stories: US1.2, US1.3, US8.1. Rules: BR1.4, BR1.6, BR1.7, BR7.5, BR7.6, BR9.1.

### Step 10: API and live stream - write and run tests
- [x] `test/u5-foundation/contracts.test.ts` (provider tests, C15 ownership rule): every C8 to C12 operation and every error code listed for it; every v1 staff route and the staff stream answer `SIGN_IN_REQUIRED` without a sign-in; `GET /api/staff/session` never answers 401; the cookie's attributes.
- [x] `test/u5-foundation/staff-stream.test.ts` (5): stream refused without sign-in; `staff.signed_out` on Sign out; on expiry at the next keep-alive (clock hook); `call.opened` reaches a signed-in staff stream within 2 seconds (BR7.6); diner stream unaffected.
- [x] Run the Unit-scoped command; all pass.

### Step 11: Frontend - implement
- [x] Diner design system: `client/src/styles/diner-tokens.css` (colours, type scale, spacing, radius, shadows, components) from the approved `design-system.css`; diner screens use only it; staff screens keep `tokens.css` (BR5.1).
- [x] Restyled Menu, Cart and My orders with the fixed bottom tab bar and Cart count, sticky category pills with the filled pill on scroll, "View cart" and "Place order" above the bar, loading skeleton and reconnecting banner (BR5.2, BR5.3), all from the mockups.
- [x] Options sheet: one-choice groups on their first choice, several-choice groups empty, quantity, live price on "Add <n> to cart" (BR3.7); "+ Add" adds dishes without options at once (BR3.4).
- [x] `cartStore.ts`: lines keyed by `cartLineId` with `choiceIds`; plain dishes add to their line; 12 lines and quantity 20 limits with "An order holds at most 12 lines"; v1 carts read and given ids (BR3.4, BR3.5, BR3.9). Place order sends `choiceIds`.
- [x] Lines on My orders, the kitchen ticket and the bill show options under the name joined by " · ", and line states per BR3.11.
- [x] `allergyStore.ts` (`table-order:allergies`, `useAllergies()`, `unsafeAllergens()`), the floating 🛎 button and the "How can we help?" sheet, the My allergies sheet (two-column grid of the 14, count, Clear all, Save) (BR4.1, BR4.2).
- [x] Calls on the 🛎 sheet: "Call the waiter", "Ask for the bill", "Staff are on the way", "✓ Waiting" disabled while open; kept in step from events and `GET /api/tables/{id}/calls` (BR7.2).
- [x] `Slot.tsx` with `import.meta.glob` discovery in file-name order and the ten slots placed (C15, BR11.1); `cart-add-notice` as a gate.
- [x] Staff: the PIN screen (pin, typing, wrong, locked with countdown, expired states), Sign out in the staff header, the tab bar built from `screens/staff/tabs/` with Kitchen; `client.ts` and `useLiveEvents.ts` send the staff shell to the PIN screen on `SIGN_IN_REQUIRED`, `staff.signed_out`, or a failed staff stream with `signedIn: false` (BR1.8).
- [x] Every new control has a `data-testid`, works by keyboard with a 44 px target, sheets trap focus and close on Escape; motion stops under reduced motion (BR5.4).
- Stories: US1.2, US1.4, US1.5, US2.2, US3.1 to US3.3, US4.1, US8.1. Rules: BR1.8, BR3.4 to BR3.11, BR4.x, BR5.x, BR7.2, BR11.1.

### Step 12: Frontend - write and run tests
- [x] Unit tests: `test/u5-foundation/cart-store-v2.test.ts` (7), `allergy-store.test.ts` (5), `options-view.test.ts` (6), `lines-view.test.ts` (5), `slots.test.ts` (5), `staff-session-client.test.ts` (5).
- [x] Playwright in `e2e/u5-foundation/`: `options.spec.ts` (two burgers two ways, price updates, plain dish adds at once, 13th line refused), `pin.spec.ts` (PIN screen, wrong PINs and the wait, reset with the hook after), `sign-out.spec.ts`, `allergies.spec.ts` (kept after a reload and a closed table), `calls.spec.ts` (call, repeat, both calls), `keyboard.spec.ts` (order and follow by keyboard only; PIN screen and Sign out by keyboard), `motion.spec.ts` (reduced motion stops every animation), `mockup-match.spec.ts`.
- [x] Mockup match: for menu `options`, `service`, `called`, `allergies`, `loading`, `reconnecting` and `menu` with no allergies set; cart `cart`, `line-limit`, `empty`, `placed`; my-orders `orders` (U5's lines), `empty`, `reconnecting`; staff-pin `pin`, `typing`, `wrong`, `locked`, `expired`; kitchen board and table bill for option lines. Screenshots side by side in `test-results/mockup-match/u5-foundation/`. Left out and listed: allergy marks, the special card and pill, the ready banner, the allergy warning and special states in the Cart, recovery states, rating states, board timers, chime, call chips and marks (U6 to U9).
- [x] Run the Unit-scoped Playwright command; all pass. Look at every screenshot pair and fix any difference U5 owns.

### Step 13: v1 tests and environment
- [x] Update only the v1 tests a chosen change makes out of date: staff routes and the staff stream now need a sign-in (C5), carts keyed by line id (C2), restyled diner labels and styles (C1), option lines on the board and bill (F4). List each with its reason under "v1 tests changed" in `code-summary.md`.
- [x] `package.json`: no new dependency is needed; keep the scripts.
- [x] Run the whole verification command `npm test && npm run test:e2e`; all pass with v1's tests included, and the 80% line floor holds (never lowered).
- Stories: US2.1 (AC2.1.6). Rules: BR2.6.

### Step 14: Documentation and traceability
- [x] Short header comments on each new component file naming its contract (C8 to C15) and rules.
- [x] `code-summary.md`, `source-manifest.json` and `traceability.json` for this Unit.

## Story-to-step map

| Story | Steps |
|---|---|
| US1.1 Start the app with a staff PIN | 3, 7, 8 |
| US1.2 Sign in to the staff screens | 9, 10, 11, 12 |
| US1.3 Staff actions are refused without sign-in | 7, 9, 10 |
| US1.4 Wrong PINs make the device wait | 7, 8, 11, 12 |
| US1.5 Sign out | 7, 9, 11, 12 |
| US2.1 Upgrade v1's data without losing anything | 3, 4, 13 |
| US2.2 Order on diner screens with the new look | 11, 12 |
| US3.1 Choose options for a dish | 7, 8, 11, 12 |
| US3.2 Order the same dish twice with different options | 7, 8, 11, 12 |
| US3.3 See the options on the ticket and the bill | 5, 7, 11, 12 |
| US4.1 Set my allergies once | 11, 12 |
| US8.1 Call the waiter or ask for the bill | 5, 7, 9, 10, 11, 12 |

## Assumptions & Open Questions

None.
