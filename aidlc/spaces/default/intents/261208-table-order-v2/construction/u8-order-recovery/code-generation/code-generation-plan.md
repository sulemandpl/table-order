# Code Generation Plan: U8 `u8-order-recovery` (Bolt 8)

## Summary

- Builds: Smart Order Recovery: staff mark a dish Unavailable or Delayed, each affected table gets an offer with safe alternatives, the diner swaps, removes or keeps waiting within 5 minutes, and the server settles offers nobody answers.
- Touches: new `server/components/recovery/` (table `recovery_offers`, data step `recovery:1`, Recovery API, events, settle check), new `server/components/menu/categoryItems.ts` plus one line in Menu's service list, new `client/src/recovery/`, files in the `ticket-line`, `board-top`, `app-overlay` and `my-orders-line` mount points; the chosen edits to U5's `billView.ts` and `OrderCard.tsx`.
- Tests: about 45 unit tests in 6 files, about 20 integration tests against the real server, 8 Playwright specs and a mockup-match spec for 6 states.

## Sources

- Design: `construction/u8-order-recovery/functional-design/` (`functional-spec.md` W1–W4, `rules.md` BR21–BR26, `entities.md`).
- Contracts C13, C14, C15, C16: `inception/contract-design/contract-summary.md`. ADR-011 (order lines change only through Ordering's `swapLine` and `removeLine`). Unit and story map: `inception/units-generation/`. Requirements: `inception/requirements-analysis/requirements.md`.
- Project rules: Testing Posture, Protecting v1 (database changes only add), Screen design.

## What this Unit builds on

U5's server components are found by folder discovery (`server/components/<name>/index.ts`), so the new Recovery part plugs in without editing `server/app.ts`. U5 provides `ordering.swapLine`, `ordering.removeLine`, status listeners, `menu.getItemFacts`, `menu.priceWithChoices`, `menu.setSoldOut`, the staff and table streams, and the pattern for a test-only clock route (`staff-access`, only with `ENABLE_TEST_HOOKS=1`).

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

All five testable layers apply to U8.

## Steps

### Step 1: Project structure
- [x] Create `server/components/recovery/` (`index.ts`, `repository.ts`, `alternatives.ts`, `service.ts`, `settle.ts`, `clock.ts`), `client/src/recovery/`, `test/u8-order-recovery/`, `e2e/u8-order-recovery/`. No new dependency; no change to `package.json` or any test or build configuration.
- Stories: all.

### Step 2: Verify the test runner
- [x] Run `npx vitest run test/u5-foundation/ordering-v2.test.ts` and `npx playwright test e2e/u5-foundation --list`; record the U8-scoped commands in `unit-test-instructions.md`.

### Step 3: Data model - implement
- [x] `server/components/recovery/repository.ts` `createTables`: table `recovery_offers` (id, order_number, line_id, table_id, visit_id, item_id, kind `unavailable|delayed`, state `open|swapped|removed|kept|closed`, settled_by, chosen_item_id, alternatives JSON, created_at, expires_at, settled_at) with an index on `(state, expires_at)` and a partial unique index allowing one open offer per line. Data step `recovery:1`: new table only, run once, no v1 or U5 data touched (BR21.1, BR26.1).
- Stories: US6.1–US6.5.

### Step 4: Data model - tests
- [x] `test/u8-order-recovery/recovery-repo.test.ts` (6 tests: the step creates the table once; re-running is a no-op; v1 and U5 seed data still load; one open offer per line enforced; states round-trip; overdue query by `expires_at`). Run it.

### Step 5: Repository and Menu read - implement
- [x] `server/components/recovery/repository.ts`: insert, read by id, list by visit, list open by order, list overdue, settle with a state guard (`WHERE state = 'open'`), upgrade delayed → unavailable in place with a fresh 5 minutes (BR21.1, BR23.1).
- [x] `server/components/menu/categoryItems.ts` (new): `listCategoryItemIds(tx, itemId)` → the ids in the dish's category. **Chosen U5 edit:** one line in `server/components/menu/index.ts`'s service list (C14), recorded in `code-summary.md` (BR21.4, BR26.1).
- Stories: US6.1, US6.2.

### Step 6: Repository - tests
- [x] `test/u8-order-recovery/recovery-repo.test.ts` adds 4 tests (settle guard leaves a settled offer unchanged; upgrade in place; list by visit; list open by order) and `test/u8-order-recovery/category-items.test.ts` (3 tests: same category, unknown dish, includes sold-out and special for the caller to filter). Run them.

### Step 7: Business logic - implement
- [x] `server/components/recovery/clock.ts`: `now()` with `setClockForTests(offsetMs)`, which works only when test hooks are on.
- [x] `server/components/recovery/alternatives.ts`: same category, not the marked dish, not special, not sold out, prep time no longer than the marked dish, options carried over by group and defaults for the rest, priced with `menu.priceWithChoices`, kept only if not dearer than the line's unit price; ordered quickest, cheapest, name; at most 10 (BR22.1).
- [x] `server/components/recovery/service.ts`:
  - `markDish(itemId, kind)` in one write transaction: unavailable sets sold out (BR21.3); one offer per active or changed line on Pending or Preparing orders, skipping lines with an open offer; delayed → unavailable upgrade; publishes `recovery.offered` (BR21.1, BR21.2).
  - `answer(offerId, { tableId, visitId, choice, itemId })`: checks table, open visit, open offer and the itemId (404 / 409 `OFFER_SETTLED` / 400); settles the offer first, then calls `swapLine` or `removeLine`, rolling back as a whole on `ITEM_SOLD_OUT` or a dearer price; "keep" only for delayed; publishes `recovery.settled` (BR23.1, BR23.2).
  - A status listener on Ordering: an order Completed or Cancelled closes its other open offers as `order-finished` (BR23.4).
- [x] `server/components/recovery/settle.ts`: every second and once at start-up before serving, settles overdue offers (unavailable → removed by `removeLine` reason `unavailable`; delayed → kept); `STATUS_CONFLICT` and `LINE_NOT_FOUND` close the offer as order-finished and are not retried; any other failure is logged by offerId and retried next second (BR23.3).
- [x] `client/src/recovery/lineWords.ts`: "⇄ Changed", "Removed: unavailable", "Removed by you", "Choose by m:ss" (BR25.5).
- [x] `client/src/recovery/tableOffers.ts`: the phone's offers: loaded for the visit, followed through `recovery.*`, soonest first, the phone's allergy filter and first 3 alternatives, "1 of 2" (BR22.2, BR25.1, BR25.2).
- [x] `client/src/recovery/boardOffers.ts`: the board's offers by line, for the "Asked table · m:ss" chip and the toast's table names (BR24.2, BR24.3).
- Stories: US6.1–US6.5.

### Step 8: Business logic - tests
- [x] `test/u8-order-recovery/alternatives.test.ts` (8 tests: category; slower left out; dearer with carried options left out; defaults for missing groups; sold out and special left out; order; 10 limit; none left).
- [x] `test/u8-order-recovery/offer-state.test.ts` (8 tests: every row of the state table in `functional-spec.md`).
- [x] `test/u8-order-recovery/table-offers.test.ts` (7 tests: load, offered, settled, soonest first, allergy filter, first 3, "1 of 2").
- [x] `test/u8-order-recovery/line-words.test.ts` and `board-offers.test.ts` (5 tests each). Run them.

### Step 9: API - implement
- [x] `server/components/recovery/index.ts` (`ServerComponentModule`): staff route `POST /api/recovery/marks { itemId, kind }` behind the staff sign-in; table routes `GET /api/tables/{tableId}/visits/{visitId}/offers` and `POST /api/offers/{id}/answer`; inputs validated at the boundary (C16); with `ENABLE_TEST_HOOKS=1` only, `POST /api/test/recovery/clock { offsetMs }` and `POST /api/test/recovery/settle-now`. Starts the settle check after the start-up pass.

### Step 10: API - tests (integration, real server, test clock)
- [x] `test/u8-order-recovery/recovery-api.test.ts` (about 20 tests): marking reaches two open orders and not a Completed one; unavailable sets sold out, delayed does not; same dish twice adds none; delayed then unavailable upgrades; swap; remove (last line cancels the order, one `recovery.settled`); keep; keep refused on unavailable; two answers at once give one swap and one `OFFER_SETTLED`; other table or old visit 404; swap refused sold out or dearer leaves the offer open; timeout for each kind with no phone open; start-up settles overdue offers; completed order closes its offer; totals never rise; marks without a sign-in `SIGN_IN_REQUIRED`; bad bodies 400. Run them.

### Step 11: Frontend behaviour - implement
- [x] `client/src/slots/ticket-line/10-u8-recovery-marks.tsx`: "⊘ Unavailable" and "⏳ Delayed" on lines of Pending and Preparing tickets (lit while marked, one request), "⏳ Asked table · m:ss", "⇄ Changed" (BR24.1, BR24.3).
- [x] `client/src/slots/board-top/20-u8-recovery-toasts.tsx`: the mark toast naming the tables, or saying no open order holds the dish (BR24.2).
- [x] `client/src/slots/app-overlay/20-u8-recovery-sheet.tsx`: the sheet over any tab, "A dish in order #16 is off", countdown, alternatives with "Swap →", "Remove this dish", "Keep waiting" for delayed, the no-alternatives text, "1 of 2", fold to the bar on ⌄, swipe down or Escape, "Someone at your table already chose" (BR25.1–BR25.3).
- [x] `client/src/slots/my-orders-line/10-u8-line-words.tsx`: "Choose by m:ss" opening the sheet on that offer, "⇄ Changed", "Removed: unavailable" (BR25.4, BR25.5).
- [x] **Chosen edits to U5 files [Q1], listed in `code-summary.md`:** `client/src/screens/staff/bill/billView.ts` adds the line's label to the row, and `client/src/screens/staff/bill/OrderCard.tsx` shows it (BR25.5).
- [x] Styles in `client/src/recovery/recovery.css`. Keyboard, 44 px, words not colour, reduced motion, `data-testid` on every control, focus trapped in the sheet and returned on fold (BR26.2).
- Stories: US6.1–US6.5.

### Step 12: Frontend behaviour - tests
- [x] `e2e/u8-order-recovery/helpers.ts` (orders on two tables, marking from the board, moving the recovery clock through the test route).
- [x] Specs: `mark.spec.ts` (two tables within 2 s; Menu "Sold out"; delayed stays orderable), `sheet.spec.ts` (allergy filtering, first 3, none-left text, several offers, fold and Escape), `swap.spec.ts` ("⇄ Changed" on ticket, My orders and bill; total never higher), `remove-keep.spec.ts` (remove, last line cancels, keep waiting), `two-phones.spec.ts` ("Someone at your table already chose"), `timeout.spec.ts` (5 minutes through the test clock, for both kinds), `keyboard.spec.ts`.
- [x] `e2e/u8-order-recovery/mockup-match.spec.ts`: kitchen board `marked`; Menu `recovery` and `recovery-delayed`; My orders `orders` and `chosen-elsewhere`; table bill `open`; screenshots to `test-results/mockup-match/u8-order-recovery/`. Left out and listed: board timers, call chips and chime (U7), the special card and ready banner (U6), ratings (U9).
- [x] Run U8's Playwright specs with `E2E_PORT=6100` and its own `E2E_DB_FILE`, then the whole suite (`npm test && npm run test:e2e`) so v1, U5, U6 and U7 tests stay green. Any v1 bill test the line labels touch is listed under "v1 tests changed" with the reason.

### Step 13: Environment and build configuration
- [x] No new environment variable, port or dependency; the test routes exist only with `ENABLE_TEST_HOOKS=1`. Confirm `npm run build` succeeds.

### Step 14: Documentation and traceability
- [x] Write `code-summary.md` (files created and changed, the exact U5 lines edited, "v1 tests changed", "Bugs found by the tests and fixed"), `source-manifest.json`, and `traceability.json` mapping US6.1–US6.5, their acceptance criteria and BR21–BR26 to code and tests.

## Story traceability

| Story | Steps |
|---|---|
| US6.1 Mark a dish | 3–6, 7–12 |
| US6.2 Alternatives | 5–12 |
| US6.3 Swap | 7–12 |
| US6.4 Remove or keep waiting | 7–12 |
| US6.5 Two phones or nobody | 7–12 |
