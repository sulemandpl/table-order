# Code Generation Plan: U3 `u3-kitchen-board`

## Summary

- Builds: the staff Kitchen board (10 table cards, tickets newest first, the "★ New" highlight on every Pending order, count chips, forward-only moves with "Moving…" and the "already moved" toast) and its Menu availability side panel with "Saving…" switches, inside U1's staff shell.
- Touches: only U3's files: `client/src/screens/staff/KitchenBoardScreen.tsx` and its `.css`, the new folder `client/src/screens/staff/board/`, `test/u3-kitchen-board/` and `e2e/u3-kitchen-board/`. No file of U1 changes, and `package.json` is not changed.
- Tests: about 25 Vitest tests of the board's logic in `test/u3-kitchen-board/`, and Playwright browser tests (live arrival, moves, two boards racing, sold-out reaching a diner, reconnect, 1024 px, plus the mockup match) in `e2e/u3-kitchen-board/`.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The answer to this Unit's design question: every Pending order is highlighted as New. [Q1]
- Design: `functional-design/rules.md` (BR1.1 to BR4.3), `functional-spec.md` and `frontend-components.md` for this Unit.
- Contracts C1, C3, C4 and C6: `contract-summary.md`. The Unit's scope: `unit-of-work.md` and `unit-of-work-story-map.md` (U3 finishes US3.1 to US3.3).
- The refined mockup `kitchen-board.html` and `interaction-spec.md`.
- U1's shell and API client: `construction/u1-walking-skeleton/code-generation/code-summary.md`.
- Project rules: Playwright tests and the mockup match, ports and `DB_FILE` from the environment (this Bolt uses `E2E_PORT` 5100).

## Tech Choices

| Need | Choice | Why |
|---|---|---|
| Screen | React 18 function components on U1's staff shell (`HeaderSlot name="actions"`, `useShellEvents`, `useShellLive`) | Contract C6: one stream per page |
| Board logic | Pure TypeScript modules in `board/` (`boardState.ts`, `moves.ts`, `availability.ts`) | Testable in Vitest's Node environment with no new package, and inside the coverage set (`client/src/**/*.ts`) |
| Component tests | None with a DOM: the rendered board is proved by Playwright | Adding jsdom or Testing Library would change `package.json`, which U2 builds in parallel; the logic modules carry the rules instead |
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

The methodology is test-after: implement each layer, then write and run its tests. U3 is a screen-only Unit, so the data model, repository and API layers are U1's and are not touched here; U3's testable layers are its board logic (business logic on the client) and its rendered board (frontend behavior). The 80% line threshold in `vitest.config.ts` stays as it is and is checked on the full suite by `npm test`.

## Steps

### Step 1: Structure (all U3 stories)

- [ ] Create `client/src/screens/staff/board/` and the test folders `test/u3-kitchen-board/` and `e2e/u3-kitchen-board/`.
- [ ] Read U1's shell exports (`ShellContext.tsx`), the API client and the design tokens, and use them as they are.

### Step 2: Test runner (all U3 stories)

- [ ] The runners are U1's (`vitest.config.ts`, `playwright.config.ts`). Confirm `npx vitest run test/u3-kitchen-board` and `npx playwright test e2e/u3-kitchen-board` start with `E2E_PORT=5100` and this worktree's own `DB_FILE`.

### Step 3: Board logic: implement (US3.1 to US3.3; BR1.x, BR2.x, BR3.x)

- [ ] `board/format.ts`: money as "$x.xx", time ago.
- [ ] `board/boardState.ts`: build the 10 cards in table order from `GET /api/board`, tickets newest first by number; "★ New" and the card ring for every Pending order; each card's total and the "⏳ N Pending" / "🍳 N Preparing" counts; apply `order.placed`, `order.status_changed` and `order.cancelled` to exactly one ticket; `table.closed` empties the event's table to Free; an event naming an unknown order asks for a reload (BR1.1 to BR1.6).
- [ ] `board/moves.ts`: the one forward move per status ("Start preparing →", "Mark completed ✓", none for Completed and Cancelled); turn every answer of `POST /api/orders/:number/status` into the next state: 200 → new status; STATUS_CONFLICT → `details.currentStatus` and the toast "Order #<n> was already moved", or "Order #<n> was cancelled by the diner" when it is Cancelled; anything else → the server's sentence and a reload (BR2.1 to BR2.4).
- [ ] `board/availability.ts`: group the 12 items by category; a toggle's "Saving…" state; success sets "Available" or "⊘ Sold out"; failure puts the switch back with the server's sentence under the item; `item.availability_changed` sets one item (BR3.1 to BR3.3).

### Step 4: Board logic: write and run its tests

- [ ] `test/u3-kitchen-board/board-state.test.ts` (8 tests): 10 cards in order, Free tables, newest first, every Pending order New, counts, a live placement on a Free table, a live move removes New, `table.closed` by `tableId`, an unknown order asks for a reload.
- [ ] `test/u3-kitchen-board/moves.test.ts` (7 tests): the forward move per status, 200, STATUS_CONFLICT "already moved", STATUS_CONFLICT on a cancelled order, another refusal reloads, no answer reloads, a name holding markup stays plain text.
- [ ] `test/u3-kitchen-board/availability.test.ts` (6 tests): grouping, Saving…, success both ways, failure puts the switch back with the error, a live change, a second toggle while saving is ignored.
- [ ] Run `npx vitest run test/u3-kitchen-board` until every test passes.

### Step 5: Board: implement (US3.1 to US3.3; BR1.x to BR4.x; contract C6)

- [ ] `board/`: `CountChips`, `TableCard`, `OrderTicket`, `AvailabilityPanel`, `AvailabilityRow`, `Toast`.
- [ ] `KitchenBoardScreen.tsx`: loads the board at once and on every `stream.reload`; skeleton cards while loading; "We couldn't load the board" with "Try again"; the count chips and the "Menu availability" button in the header's actions slot; "Moving…" on a ticket while its request is out; the 6-second toast at the bottom right; the polite announcement "New order #<n> at Table <t>"; "Open bill" links to `/staff/tables/:id` (U4 builds that screen).
- [ ] The 400 px panel beside the board, not dimming it; focus to its heading on open; Escape or ✕ closes it and returns focus to "Menu availability"; "We couldn't load the menu" with "Try again".
- [ ] The `.css` file: U1's tokens only; rounded cards with soft shadows; the New ticket's soft terracotta glow (twice) and the card's 3 px ring; Cancelled grey and struck through; four cards per row at 1024 px with no sideways scroll; all motion off under reduced motion.
- [ ] `data-testid` on every interactive element.

### Step 6: Board: write and run its browser tests

- [ ] `e2e/u3-kitchen-board/board.spec.ts`: 10 cards with Free tables; an order placed from a diner page appears highlighted within 2 seconds; the counts; 1024 px with four cards per row and no sideways scroll.
- [ ] `e2e/u3-kitchen-board/moves.spec.ts`: Pending to Preparing to Completed; two boards racing on one order, the loser sees "Order #<n> was already moved"; a diner's cancel shows on the board live.
- [ ] `e2e/u3-kitchen-board/availability.spec.ts`: marking an item sold out shows "⊘ Sold out" and reaches an open diner menu within 2 seconds; marking it available again.
- [ ] `e2e/u3-kitchen-board/reconnect.spec.ts`: the stream dropped and restored catches up a move made in between.
- [ ] `e2e/u3-kitchen-board/mockup-match.spec.ts`: for each state of `kitchen-board.html` (the board with New, Preparing, Completed and Cancelled tickets, the panel, the toast), set up the same state, check the mockup's headings, labels, buttons, messages and status words, and save the mockup and app screenshots side by side in `test-results/mockup-match/u3-kitchen-board/`. The Table bill behind "Open bill" is U4's and is left out.
- [ ] Run `npx playwright test e2e/u3-kitchen-board` with `E2E_PORT=5100` and this worktree's `DB_FILE` until every test passes, and look at every screenshot pair.

### Step 7: Environment and build

- [ ] No configuration changes. Run `npm run build` to confirm the board compiles, then `npx vitest run test/u3-kitchen-board` and `npx playwright test e2e/u3-kitchen-board` once more.

### Step 8: Documentation and traceability

- [ ] Write `code-summary.md`: what was built, the test results, and "Bugs found by the tests and fixed" (each with its "regression: …" test).
- [ ] Write `source-manifest.json` and `traceability.json` for this Unit.

## Story Traceability

| Story | Steps |
|---|---|
| US3.1 | 3, 4, 5, 6 (the board, New highlight, live arrival, counts, reconnect) |
| US3.2 | 3, 4, 5, 6 (forward moves, Moving…, the "already moved" toast) |
| US3.3 | 3, 4, 5, 6 (Menu availability panel, Saving…, live to diners) |

## Assumptions & Open Questions

- The rendered board is tested in the browser rather than with a DOM test library, so `package.json` stays unchanged while U2 is built in parallel. The rules live in the `board/*.ts` logic modules, which the Vitest tests cover.
- Orders for the board's browser tests are placed through U1's order API or a diner page; nothing is written to the database directly.
