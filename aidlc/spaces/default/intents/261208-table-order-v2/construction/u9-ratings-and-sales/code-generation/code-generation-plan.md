# Code Generation Plan: U9 `u9-ratings-and-sales` (Bolt 9)

## Summary

- Builds: Ratings and Sales: diners rate each dish with a smiley after their table closes, staff see today's best and worst dishes live, and the owner sees the last 30 days of takings, best sellers and order times, with each day's visits.
- Touches: new `server/components/ratings/` (table `dish_ratings`, data step `ratings:1`, Ratings API, `ratings.saved`), new `server/components/sales-report/` (Sales API, `localDay.ts`), new `server/components/tables/closedVisits.ts` and `server/components/billing/visitBill.ts` plus one line in each service list, new `client/src/ratings/` and `client/src/sales/`, the `after-close` mount point, two staff tab files with their screens, and the one chosen route change in `client/src/App.tsx`.
- Tests: about 45 unit tests in 6 files, about 22 integration tests against the real server, 5 Playwright specs and a mockup-match spec for 7 states.

## Sources

- Design: `construction/u9-ratings-and-sales/functional-design/` (`functional-spec.md` W1–W4, `rules.md` BR27–BR31, `entities.md`), with the team's answers [Q1]–[Q6] in `functional-design-questions.md`.
- Contracts C13 (`ratings.saved`), C14 (Tables and Billing additions, owned by U9), C15 (`after-close`, staff tabs), C17 (Ratings API), C18 (Sales API): `inception/contract-design/contract-summary.md`. Unit and story map: `inception/units-generation/`. Requirements FR3.1–FR3.4, FR11.1–FR11.4, NFR1, NFR3, NFR6, NFR7: `inception/requirements-analysis/requirements.md`.
- Mockups: `inception/refined-mockups/mockups/my-orders.html` (`closed-rate`, `rated`), `sales.html` (`days`, `day`, `no-visits`), `ratings.html` (`ratings`, `not-enough`).
- Project rules: Testing Posture, Protecting v1 (database changes only add), Screen design.

## What this Unit builds on

U5's server components are found by folder discovery (`server/components/<name>/index.ts`), so Ratings and SalesReport plug in without editing `server/app.ts`. U5 provides `ordering.listVisitOrders`, `menu.getItemFacts`, the staff stream and its event names, the `after-close` mount point in `client/src/shell/DinerShell.tsx` with `{ tableId, closedVisitId }`, staff tab discovery in `client/src/screens/staff/tabs/`, and `test/helpers/server.ts` and `test/helpers/staff.ts`. U8's `server/components/recovery/clock.ts` is the pattern for a clock tests can move. U9 changes no file of U6, U7 or U8.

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

All five testable layers apply to U9.

## Steps

### Step 1: Project structure
- [x] Create `server/components/ratings/` (`index.ts`, `repository.ts`, `service.ts`, `ranking.ts`), `server/components/sales-report/` (`index.ts`, `service.ts`, `figures.ts`, `localDay.ts`), `client/src/ratings/`, `client/src/sales/`, `client/src/screens/staff/sales/`, `client/src/screens/staff/ratings/`, `test/u9-ratings-and-sales/`, `e2e/u9-ratings-and-sales/`. No new dependency; no change to `package.json` or any test or build configuration.
- Stories: all.

### Step 2: Verify the test runner
- [x] Run `npx vitest run test/u8-order-recovery/recovery-repo.test.ts` and `npx playwright test e2e/u8-order-recovery --list`; record the U9-scoped commands in `unit-test-instructions.md`.

### Step 3: Data model - implement
- [x] `server/components/ratings/repository.ts` `createTables`: table `dish_ratings` (visit_id, table_id, item_id, phone_id, rating `happy|neutral|unhappy`, saved_at, saved_date) with primary key `(visit_id, item_id, phone_id)` and an index on `saved_date`. Data step `ratings:1`: new table only, run once, no v1 or U5 data touched (BR27.3, BR31.1).
- Stories: US10.1, US10.2.

### Step 4: Data model - tests
- [x] `test/u9-ratings-and-sales/ratings-repo.test.ts` (5 tests: the step creates the table once; re-running is a no-op; v1, U5 and U8 seed data still load; one row per (visit, dish, phone); a bad rating value is refused by the table).

### Step 5: Repository and the C14 read answers - implement
- [x] `server/components/ratings/repository.ts`: save or replace a rating with `saved_at` and `saved_date`; read one phone's ratings for a visit; count distinct phone ids on a visit; list ratings whose `saved_date` is a given day, with counts per dish (BR27.3, BR28.1).
- [x] `server/components/tables/closedVisits.ts` (new): `listClosedVisits(tx, fromIso, toIso)` (visits closed in `[from, to)`, by closedAt; open visits never returned) and `isLatestVisit(tx, tableId, visitId)`. **Chosen U5 edit:** one line adding both to the service list in `server/components/tables/index.ts` (C14), recorded in `code-summary.md` (BR27.1, BR29.1).
- [x] `server/components/billing/visitBill.ts` (new): `getVisitBill(tx, visitId)` → `{ lines, totalCents }` for an open or closed visit, with the table bill's rules (active and changed lines of orders not cancelled). **Chosen U5 edit:** one line in the service list in `server/components/billing/index.ts` (C14), recorded in `code-summary.md` (BR27.2, BR29.2).
- Stories: US10.1, US11.1, US11.2.

### Step 6: Repository - tests
- [x] `test/u9-ratings-and-sales/ratings-repo.test.ts` adds 4 tests (replace keeps one row and moves `saved_date`; one phone's ratings for a visit; distinct phone count; today's counts leave out other days).
- [x] `test/u9-ratings-and-sales/closed-visits.test.ts` (6 tests: range is `[from, to)`; open visit left out; ordered by closedAt; latest visit true; older visit false; another table's visit false).
- [x] `test/u9-ratings-and-sales/visit-bill.test.ts` (5 tests: closed visit total; removed lines left out; cancelled order left out; changed line priced as changed; matches the open table bill for the same visit). Run them.

### Step 7: Business logic - implement
- [x] `server/components/sales-report/localDay.ts`: `localDate(iso)`, `dayRange(date)` (local midnight to the next local midnight, from the calendar date, so daylight-saving days are 23 or 25 hours), `lastDays(n)`, `isRealDate(text)`, and `now()` with `setClockForTests(offsetMs)` working only when `NODE_ENV` is `test` (BR31.3, NFR7).
- [x] `server/components/ratings/ranking.ts`: counts and score `happy/total − unhappy/total`; ranked = total ≥ 2; best by score, then total, then name; worst by score low to high, then total, then name; 3 each; `enoughRatings` = at least 2 ranked (BR28.1, BR28.2).
- [x] `server/components/ratings/service.ts`:
  - `listForPhone(tableId, visitId, phoneId)`: BR27.1 check (visit of this table, closed, still the latest, else `RATING_NOT_ALLOWED`; bad table follows v1's `TABLE_NOT_FOUND`); rows from `billing.getVisitBill` grouped by itemId in bill order, named with `menu.getItemFacts` or the line's itemName, with this phone's rating or null (BR27.2).
  - `rate(tableId, visitId, itemId, { phoneId, rating })`: BR27.1, then validation (`VALIDATION_FAILED`), the dish on the list and at most 12 phone ids per visit (`RATING_NOT_ALLOWED`); save or replace; publish `ratings.saved { itemId, date }` on the staff stream (BR27.3).
  - `today()`: today's counts with names and the ranking (BR28.1, BR28.2).
- [x] `server/components/sales-report/figures.ts`: from one day's visits, bills and orders: visits, `takingsCents`, `topDishes` (by quantity, then takings, then name; 3), `avgMinutesToCompleted` (mean of statusChangedAt − placedAt over Completed orders, a negative gap counted as 0, rounded to the minute; null when none), `allCancelled` (BR29.2).
- [x] `server/components/sales-report/service.ts`: `days()` (30 local days newest first, in one read transaction, empty days listed) and `day(date)` (BR29.4 validation; visits by closedAt with table, openedAt, closedAt, totalCents) (BR29.1, BR29.3, BR29.4).
- [x] `client/src/ratings/phoneId.ts`: 22 URL-safe characters from the browser's crypto random values, kept under `table-order:phone-id`, used for this page only when the browser refuses to keep it (BR27.5).
- [x] `client/src/ratings/ratingCard.ts`: the card's states (Loading, Offered, Saving, Gone), the tap at once with the earlier choice put back on a failed save, "Thanks! <n> of <m> dishes rated." (BR27.4).
- [x] `client/src/sales/salesView.ts`: money as `$0.00`, "n/a", "—", "— (every order was cancelled)", day labels such as "Tue 8 Dec", the chart's bar heights and today's bar (BR29.2, BR30.3).
- Stories: US10.1, US10.2, US11.1, US11.2.

### Step 8: Business logic - tests
- [x] `test/u9-ratings-and-sales/local-day.test.ts` (6 tests: local date at 23:59 and 00:00; a 23-hour and a 25-hour day; 30 days newest first; real and unreal dates; the clock moves only under `NODE_ENV=test`).
- [x] `test/u9-ratings-and-sales/ranking.test.ts` (7 tests: score; the 2-rating floor; ties by count then name; exactly 2 ranked dishes in both lists; fewer than 2 gives not enough; 3 each; an unhappy-only dish).
- [x] `test/u9-ratings-and-sales/sales-figures.test.ts` (8 tests: takings in whole cents; best-seller ties; average rounding; n/a; a day with no visits; all cancelled; a negative gap counts as 0; removed lines left out of best sellers).
- [x] `test/u9-ratings-and-sales/rating-card.test.ts` and `sales-view.test.ts` (5 tests each). Run them.

### Step 9: API - implement
- [x] `server/components/ratings/index.ts` (`ServerComponentModule`): table routes `GET /api/tables/{tableId}/visits/{visitId}/ratings?phoneId=` and `PUT /api/tables/{tableId}/visits/{visitId}/ratings/{itemId}`; staff route `GET /api/ratings/today` behind the staff sign-in; inputs validated at the boundary (C17).
- [x] `server/components/sales-report/index.ts` (`ServerComponentModule`): staff routes `GET /api/sales/days` and `GET /api/sales/days/{date}` behind the staff sign-in (C18, with the additive `allCancelled` field).
- Stories: US10.1, US10.2, US11.1, US11.2.

### Step 10: API - tests (integration, real server, test clock)
- [x] `test/u9-ratings-and-sales/ratings-api.test.ts` (about 12 tests): list after close; removed and cancelled left out; the same dish on two lines is one row; rate and replace; reload shows this phone's choices; open visit, older visit, other table and dish not on the visit `RATING_NOT_ALLOWED`; bad phone id or smiley 400; a 13th phone id refused; `ratings.saved` on the staff stream; today against yesterday; `GET /api/ratings/today` without a sign-in `SIGN_IN_REQUIRED`.
- [x] `test/u9-ratings-and-sales/sales-api.test.ts` (about 10 tests): 30 days newest first with empty days; a closed visit counted on its closing day; an open table not counted; takings match the bills; best sellers; average and n/a; all cancelled; a day's visits; an outside or unreal date 400; both routes without a sign-in `SIGN_IN_REQUIRED`. Visits on known days are seeded in the test database and the clock moved with `setClockForTests`. Run them.

### Step 11: Frontend behaviour - implement
- [x] `client/src/slots/after-close/10-u9-rating-smileys.tsx`: each dish with "😊 Happy", "😐 Neutral", "☹️ Unhappy" as buttons with `aria-pressed`, "Thanks! <n> of <m> dishes rated.", the error message on a failed save, no smileys when not allowed (BR27.4, BR31.2).
- [x] `client/src/screens/staff/tabs/03-sales.ts` ("Sales", `/staff/sales`, order 3) and `client/src/screens/staff/sales/SalesScreen.tsx`: "Takings by day" chart with today highlighted and described as an image whose figures are in the table, "Day by day" table (Day, Visits, Takings, Best sellers, Avg. order to Completed) with the Day cell linking to the day; the day page with each visit's table, opened, closed and total, "There were no visits that day", "← All days"; errors with "Try again" or "← All days" (BR30.1–BR30.3).
- [x] `client/src/screens/staff/tabs/04-ratings.ts` ("Ratings", `/staff/ratings`, order 4) and `client/src/screens/staff/ratings/RatingsScreen.tsx`: "👍 Best today", "👎 Worst today" with scores as percentages, "Every rated dish today" with counts, "Not enough ratings yet"; reads on open, on `ratings.saved` for today and on `stream.reload` (BR30.4).
- [x] **Chosen edit to U5's `client/src/App.tsx` [Q1], listed in `code-summary.md`:** each staff tab route other than the Kitchen board also matches `<path>/*`, so `/staff/sales/<date>` opens the Sales screen; `/staff`, `/staff/tables/<id>` and every exact tab path stay as they were (BR30.2).
- [x] Styles in `client/src/ratings/ratings.css` and `client/src/sales/sales.css`, using the staff and diner tokens. Keyboard, 44 px, words not colour, header cells, reduced motion, `data-testid` on every control (BR31.2).
- Stories: US10.1, US10.2, US11.1, US11.2.

### Step 12: Frontend behaviour - tests
- [x] `e2e/u9-ratings-and-sales/helpers.ts` (an order placed, completed and the table closed through the real screens; a second phone; staff sign-in).
- [x] Specs: `rate.spec.ts` (rate after closing, change a rating, reload keeps it, a new visit hides the smileys), `ratings-screen.spec.ts` (updates within 2 s when a phone rates; not enough ratings), `sales.spec.ts` (today's row after a table closes; the chart and table), `sales-day.spec.ts` (a day opens at its address and "← All days" goes back; an unreal date), `keyboard.spec.ts` (smileys, Sales rows and Ratings by keyboard only).
- [x] `e2e/u9-ratings-and-sales/mockup-match.spec.ts`: My orders `closed-rate` and `rated`; Sales `days`, `day` and `no-visits`; Ratings `ratings` and `not-enough`; screenshots to `test-results/mockup-match/u9-ratings-and-sales/`. Left out and listed: U6's ★ Specials tab and the chart's exact bar heights (its figures are checked in the table).
- [x] Run U9's Playwright specs with `E2E_PORT=7100` and its own `E2E_DB_FILE`, then the whole suite (`npm test && npm run test:e2e`) so v1, U5, U6, U7 and U8 tests stay green. Any v1 or U5 test the route change touches is listed under "v1 tests changed" with the reason.

### Step 13: Environment and build configuration
- [x] No new environment variable, port or dependency; `setClockForTests` works only under `NODE_ENV=test`. Confirm `npm run build` succeeds.

### Step 14: Documentation and traceability
- [x] Write `code-summary.md` (files created and changed, the exact U5 lines edited in `tables/index.ts`, `billing/index.ts` and `App.tsx`, "v1 tests changed", "Bugs found by the tests and fixed"), `source-manifest.json`, and `traceability.json` mapping US10.1, US10.2, US11.1, US11.2, their acceptance criteria and BR27–BR31 to code and tests.

## Story traceability

| Story | Steps |
|---|---|
| US10.1 Rate the meal | 3–6, 7–12 |
| US10.2 Today's ratings | 3–4, 7–12 |
| US11.1 The last 30 days | 5–12 |
| US11.2 A day's visits | 5–12 |
