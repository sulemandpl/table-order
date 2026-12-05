# Code Generation Plan: U4 `u4-bill-and-close`

## Summary

- Builds: the Billing server module (the bill of a table's open visit, and Close table with its checks in one write-locked transaction and the `table.closed` event) and the staff Table bill screen at `/staff/tables/:id` with its confirmation dialog. First, it fixes the Cart tab badge carried over from Bolts 2 and 3.
- Touches: the new folder `server/components/billing/`, `client/src/screens/staff/TableBillScreen.tsx` and its `.css`, the new folder `client/src/screens/staff/bill/`, `test/u4-bill-and-close/` and `e2e/u4-bill-and-close/`. For the badge fix only: `client/src/shell/DinerShell.tsx` (U1) and one regression test. `package.json` is not changed.
- Tests: about 30 Vitest tests (billing service, API with Supertest, bill-screen logic) in `test/u4-bill-and-close/`, and Playwright browser tests (the bill, disabled close, cancel the dialog, a real close resetting a diner phone, plus the mockup match) in `e2e/u4-bill-and-close/`.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Design: `functional-design/entities.md`, `rules.md` (BR1.1 to BR4.2) and `functional-spec.md` for this Unit.
- Contracts C3, C4, C5, C6 and C7: `contract-summary.md`. The Unit's scope: `unit-of-work.md` and `unit-of-work-story-map.md` (U4 finishes US4.1, US4.2 and US4.3).
- The refined mockup `table-bill.html` and `interaction-spec.md` (ConfirmDialog, Notice).
- U1's services and shell: `construction/u1-walking-skeleton/code-generation/code-summary.md` (`tables.getCurrentVisitId`, `tables.closeVisit`, `ordering.listVisitOrders`, `liveUpdates.publish`, `withWriteTransaction`, `withReadTransaction`, `HeaderSlot`, `useShellEvents`).
- The carried-over finding: the Cart tab badge counts a sold-out line (5 where `cart.html` shows 4), from U2's review (`construction/u2-diner-screens/code-generation/reviews/review-02.md`, R-04), recorded at the sign-off of Bolts 2 and 3.
- Project rules: Playwright tests and the mockup match, ports and `DB_FILE` from the environment, and the verification command.

## Tech Choices

| Need | Choice | Why |
|---|---|---|
| Server module | `server/components/billing/` with `index.ts` (services and router) on U1's mount contract (C5) | U1's platform mounts every component folder at start-up; no U1 server file changes |
| Transactions | U1's `withReadTransaction` for the bill, `withWriteTransaction` (`BEGIN IMMEDIATE`) for the close | The write lock serialises a close against a placement (BR2.2) |
| Screen | React 18 on U1's staff shell (`HeaderSlot`, `useShellEvents`) | Contract C6: one stream per page |
| Screen logic | Pure TypeScript in `bill/billView.ts` and `bill/closeTable.ts` | Testable in Vitest's Node environment with no new package, and inside the coverage set |
| Browser tests | Playwright with Chromium, on `E2E_PORT` | The project rule; WebKit and Chrome are added at Build and Test |

No secrets are needed. The browser tests read `E2E_PORT` and `DB_FILE` from the environment.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "org",
  "ordering": "implement each applicable testable layer, then write and run that layer's tests.",
  "scope": "dpl-workshop",
  "test_strategy": "standard",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "project",
      "text": "These notes add to the methodology the framework sets; they don't change it.\n- **Browser tests:** besides unit and integration tests, every Unit adds Playwright tests in `e2e/<unit>/` for its main flows. The walking skeleton installs Playwright with Chromium.\n- **Verification command:** `npm test && npm run test:e2e`.\n  - `npm test` writes `test-results/unit.json` and `coverage/coverage-summary.json`.\n  - `npm run test:e2e` writes `test-results/e2e.json`.\n  - The workshop dashboard reads these files.\n- **Mockup match:**\n  - Every Unit adds `e2e/<unit>/mockup-match.spec.ts`. For each refined mockup the Unit builds, it sets up the same state and checks that the screen shows the mockup's headings, labels, buttons, messages and status words.\n  - It saves the mockup and app screenshots side by side in `test-results/mockup-match/<unit>/`.\n  - Parts that a later Unit owns are left out of the comparison and listed.\n- **Browsers checked at Build and Test:**\n  - Chromium, the installed Google Chrome, and WebKit (Safari's engine).\n  - Firefox is not installed or tested.\n  - Build and Test also adds a keyboard-only test of the whole journey, for NFR6.\n- **Ports and database:** every port and the SQLite database file come from environment variables, so Bolts built in parallel never share either:\n  - `PORT`, default 3000: the app the team uses, in the main folder only.\n  - `E2E_PORT`, default 3100: the browser tests. Specs that need their own server use `E2E_PORT` + 100 and + 200 (3200 and 3300 by default).\n  - `DB_FILE`: the database file.\n  - Each parallel Bolt runs its tests with its own `E2E_PORT`: 4100, 5100, 6100 and 7100, in batch order. It also uses its own `DB_FILE` inside its worktree.\n- **A flaky test** is fixed in the test code; a threshold is never lowered.\n- **Manual test cases (written at User Stories, run at each Unit's sign-off).** (Added by the facilitator on 2026-11-24.)\n  - **How many:** every story gets 1 manual test case, and a second one only for an error or edge case that matters to the user. Never more than 2 per story.\n  - **Where:** in `stories.md`, right after the story's acceptance criteria, under a line \"Manual test cases:\". Each test case is a bullet item, never a heading, so story counts stay right.\n  - **Numbering:** `MT<story number>.<n>`, so US1.1's test cases are MT1.1.1 and MT1.1.2.\n  - **What each one holds:**\n    - a short title and the acceptance criteria it covers;\n    - **Before:** the starting state, set up by hand in the browser (for example \"place an order from `/table/5` first\"). Never by editing the database or calling the API;\n    - **Steps:** at most 6 numbered steps, one action each, with the real page (`/table/<id>` or `/staff`);\n    - **Expected:** what the person sees on screen when it passes.\n  - **Written for a person:** no code and no tools besides the browser. Phone width means the browser's device mode.\n  - **Questions:** writing them adds no questions; User Stories still asks none. At the User Stories gate the AI says how many manual test cases it wrote.\n  - **Which Unit runs them:** the Unit that finishes the story, from the Units Generation story map. A story split across Units is tested at the last of them.\n  - **At each Unit's sign-off:**\n    - In step 4 of the Unit checkpoint routine, the AI's step-by-step test instructions are that Unit's manual test cases, each with its ID, Before, Steps and Expected. For the parallel Bolts, they come grouped by Unit.\n    - The team runs each one in the browser, then replies \"Approve\" when all pass, or \"Request Changes\" naming the failed IDs and what they saw.\n    - A failed manual test case is handled like a bug the tests caught: fixed, given its own \"regression: …\" automated test, and listed in the Unit's `code-summary.md`. The AI runs the checkpoint routine again, then asks the team to rerun the failed test cases.\n  - **Build and Test:** its test instructions list every manual test case, grouped by Unit, as the final hand check of the whole app."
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
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
  "input_sha256": "sha256:199613a3caee81ccc0ee0ef2314db2582a535568a49cff44c2465ab97016374e",
  "contract_sha256": "sha256:6e042d69cc94d678b3db0029e1065ab4f399944dec047bb082d8edfa475c7ba1"
}
```

The methodology is test-after: implement each layer, then write and run its tests. U4 stores nothing new (`entities.md`), so the data model and repository layers are U1's and are not touched; U4's testable layers are its billing logic, its API and its screen. The 80% line threshold in `vitest.config.ts` stays as it is and is checked on the full suite by `npm test`.

## Steps

### Step 1: The carried-over Cart badge fix (R-04 from U2's review)

- [ ] `client/src/shell/DinerShell.tsx`: the Cart tab badge counts only the lines whose item is not sold out, so it matches the Cart's "Total · N items" and `cart.html`. The shell reads the sold-out set from `GET /api/menu` on opening and on every `stream.reload`, and updates it on `item.availability_changed`. While the menu is not yet loaded the badge counts every line, as today.
- [ ] Browser test "regression: the Cart badge leaves out a sold-out line, as the Cart's total does" in `e2e/u4-bill-and-close/cart-badge.spec.ts`, checked to fail before the fix. Update U2's mockup-match note that listed this difference.

### Step 2: Structure and test runner (all U4 stories)

- [ ] Create `server/components/billing/`, `client/src/screens/staff/bill/`, `test/u4-bill-and-close/` and `e2e/u4-bill-and-close/`.
- [ ] The runners are U1's. Confirm `npx vitest run test/u4-bill-and-close` and `npx playwright test e2e/u4-bill-and-close` start with this Bolt's `E2E_PORT` (6100) and its own `DB_FILE`.

### Step 3: Billing logic: implement (US4.1, US4.2; BR1.1 to BR2.5)

- [ ] `server/components/billing/service.ts`:
  - `getBill(tx, tableId)`: the open visit's orders from U1's `listVisitOrders`; cancelled orders left off; oldest first; `totalCents`, `openOrders`, `orderCount` and `canClose`; a free table gives `visitId` null and an empty bill (BR1.1 to BR1.4);
  - `closeTable(tx, tableId, visitId)`: in this order, TABLE_CLOSED when `visitId` is not the open visit; ORDERS_STILL_OPEN with `details.openOrders`; NO_ORDERS (defensive); otherwise U1's `closeVisit` and `liveUpdates.publish(tx, { type: 'table.closed', tableId, data: { visitId, closedAt } })`, answering `{ tableId, visitId, closedAt }` (BR2.1, BR2.4).
- [ ] The new error codes `ORDERS_STILL_OPEN` and `NO_ORDERS` (409) through U1's `AppError`, as contract C7 lists them.

### Step 4: Billing logic: write and run its tests

- [ ] `test/u4-bill-and-close/billing.test.ts` (8 tests): the bill per order with subtotals and total; a cancelled order left off but counted; open orders listed and `canClose` false; a free table; every refusal in its order; NO_ORDERS with a visit row set up directly in the test database; an all-cancelled close at $0.00; `table.closed` published in the same transaction, and nothing on a refusal or a rollback.

### Step 5: API: implement (contract C7; BR1.4, BR2.3)

- [ ] `server/components/billing/index.ts`: the services and the router, mounted by U1's platform: `GET /api/tables/:tableId/bill` in a read transaction, and `POST /api/tables/:tableId/close` with `{ visitId }` in a write transaction. The table id is checked first (TABLE_NOT_FOUND), then the body (VALIDATION_FAILED), before the write lock.

### Step 6: API: write and run its tests

- [ ] `test/u4-bill-and-close/api.test.ts` (7 tests, Supertest): the bill's success shape; TABLE_NOT_FOUND for 0, 11 and "abc"; VALIDATION_FAILED for a missing or non-string `visitId`; a close's success shape; ORDERS_STILL_OPEN with `details.openOrders`; the close racing a placement in both orders (the placement first gives ORDERS_STILL_OPEN naming it; the close first gives the placement TABLE_CLOSED); `table.closed` reaching a diner stream within 2 seconds.

### Step 7: Bill screen logic: implement (BR3.1 to BR3.6)

- [ ] `client/src/screens/staff/bill/billView.ts`: from a bill, the screen state (open orders, nothing to close, ready to close, all cancelled at $0.00), the status words ("Pending · still open", "Preparing · still open"), the "Still open" lines ("Order #17 is Pending"), the disabled-close sentences, and the dialog text "Close Table <n>?" and "The bill of $x.xx is archived and Table <n> is reset for the next diner. Phones open at the table are cleared.".
- [ ] `client/src/screens/staff/bill/closeTable.ts`: every answer of the close turned into the next state: 200 → back to `/staff`; ORDERS_STILL_OPEN → "Table <n> wasn't closed" naming each order with its status from the reloaded bill; TABLE_CLOSED, NO_ORDERS or another failure → the server's sentence; always a reload after a refusal.

### Step 8: Bill screen logic: write and run its tests

- [ ] `test/u4-bill-and-close/bill-view.test.ts` (7 tests): each of the four states; money in "$x.xx"; the "Still open" lines; the dialog text; names holding markup stay plain text.
- [ ] `test/u4-bill-and-close/close-table.test.ts` (6 tests): 200; ORDERS_STILL_OPEN naming a new order with its reloaded status; TABLE_CLOSED; NO_ORDERS; no answer; a second press while "Closing…" is ignored.

### Step 9: Bill screen: implement (US4.1, US4.2; BR3.1 to BR4.2; contract C6)

- [ ] `client/src/screens/staff/bill/`: `OrderCard` (Item, Qty, Price, Amount, "Subtotal"), `TotalCard` (each order's number and subtotal, "Table total", "Cancelled orders are left off the bill."), `StillOpenBox`, `ConfirmDialog` (focus trap, Escape cancels, focus back to "Close table"), `Notice` (role="alert").
- [ ] `TableBillScreen.tsx`: loads the bill at once and on every `stream.reload` and every order or `table.closed` event for this table; skeleton cards with `aria-busy` while loading; "We couldn't load the bill" with "Try again"; "No orders this visit", "Table <n> is free. Its bill fills in as soon as a diner orders." and "Back to the kitchen board"; "Every order is finished."; "Close table" with "Closing…" while the request is out.
- [ ] `TableBillScreen.css`: U1's tokens only; rounded cards with soft shadows; tabular figures for money; gentle transitions, all motion off under reduced motion.
- [ ] `data-testid` on every interactive element.

### Step 10: Bill screen: write and run its browser tests

- [ ] `e2e/u4-bill-and-close/bill.spec.ts`: the bill of a table with two orders and one cancelled; "Close table" disabled with the "Still open" box while an order is open; a free table; the dialog's Cancel and Escape leave the table open.
- [ ] `e2e/u4-bill-and-close/close.spec.ts`: a real close returns to `/staff`, where the card shows Free; an open diner phone at that table resets to "This table was closed" with an empty cart within 2 seconds, and a refresh shows it empty; a placement that lands while the dialog is open gives "Table <n> wasn't closed" naming the new order.
- [ ] `e2e/u4-bill-and-close/mockup-match.spec.ts`: for each state of `table-bill.html`, set up the same state through the real app, check the mockup's headings, labels, buttons, messages and status words, and save the mockup and app screenshots side by side in `test-results/mockup-match/u4-bill-and-close/`. Nothing on this screen belongs to a later Unit.
- [ ] Run `npx playwright test e2e/u4-bill-and-close` with this Bolt's `E2E_PORT` and `DB_FILE` until every test passes, and look at every screenshot pair.

### Step 11: Environment and build

- [ ] No configuration changes. Run `npm run build`, then the whole suite `npm test && npm run test:e2e` through the swarm check, so U1, U2 and U3 stay green.

### Step 12: Documentation and traceability

- [ ] Write `code-summary.md`: what was built, the test results, the badge fix, and "Bugs found by the tests and fixed" (each with its "regression: …" test).
- [ ] Write `source-manifest.json` and `traceability.json` for this Unit.

## Story Traceability

| Story | Steps |
|---|---|
| US4.1 | 3, 4, 5, 6, 7, 8, 9, 10 (the bill, cancelled orders left off, still open) |
| US4.2 | 3, 4, 5, 6, 7, 8, 9, 10 (Close table, its refusals, the race) |
| US4.3 | 3, 4, 6, 10 (`table.closed` resets the diner phones, through U1's shell) |
| Carried-over finding R-04 | 1 (the Cart badge) |

## Assumptions & Open Questions

- The badge fix changes one U1 file, `DinerShell.tsx`. This follows the team's rule that a code review finding left open goes into the next Bolt's code plan as its first step. Every other U4 change stays in U4's own folders.
- The badge counts the same lines as the Cart's "Total · N items", as `cart.html` draws it. The Menu's "View cart" bar keeps counting the cart's lines as BR1.6 of U2 says.
