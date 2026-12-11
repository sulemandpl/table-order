# Code Generation Plan: U7 `u7-kitchen-extras` (Bolt 7)

## Summary

- Builds: ticket wait timers (amber "Waiting long", red "Late"), the new-order outline and chime with a remembered mute switch, and call chips with Done and a calling ring on the kitchen board.
- Touches: new `client/src/kitchen/` (board store, wait, chime, calls), files in the `board-top` and `board-table` mount points; the chosen edits to U5's `OrderTicket.tsx` and `TableCard.tsx`.
- Tests: about 32 unit tests in 5 files, 3 integration tests against U5's real Calls route, 6 Playwright specs and a mockup-match spec for 2 board states.

## Sources

- Design: `construction/u7-kitchen-extras/functional-design/` (`functional-spec.md` W1–W4, `rules.md` BR17–BR20, `entities.md`).
- Contracts C12, C13, C15: `inception/contract-design/contract-summary.md`. Unit and story map: `inception/units-generation/`. Requirements: `inception/requirements-analysis/requirements.md`.
- Project rules: Testing Posture (Playwright per Unit, mockup match, ports and database from the environment), Protecting v1, Screen design.

## What this Unit builds on

U5 already serves the Calls API (`GET /api/calls`, Done), ends calls when a table closes, and publishes `order.placed`, `call.opened` and `call.done` on the staff stream (C12, C13). U7 adds **no route, table or event**.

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

Layers that do not apply to U7: **Data model / database**, **Repository** and server **API / endpoint** (U7 adds no table, data step or route). Their place is taken by the client's thin Calls API layer (Step 4), tested against U5's real route.

## Steps

### Step 1: Project structure
- [x] Create `client/src/kitchen/`, `test/u7-kitchen-extras/`, `e2e/u7-kitchen-extras/`. No new dependency; no change to `package.json` or any test or build configuration.
- Stories: all.

### Step 2: Verify the test runner
- [x] Run `npx vitest run test/u3-kitchen-board` and `npx playwright test e2e/u3-kitchen-board --list` to confirm the runners work as they stand; record the U7-scoped commands in `unit-test-instructions.md`.

### Step 3: Business logic - implement
- [x] `client/src/kitchen/waitView.ts` (new): `waitMinutes(placedAt, now)` in whole minutes, never below 0 (BR17.1); `waitLevel(minutes, status)` → `none` under 10, `long` from 10, `late` from 20, `none` for Completed or Cancelled (BR17.2); `waitText` "⏳ Waiting long · <n> min" / "⏰ Late · <n> min" (BR17.3).
- [x] `client/src/kitchen/arrivals.ts` (new): remembers order numbers seen; `noteArrival(number, now)` only for `order.placed` events heard while the board is open, never for orders loaded or reloaded (BR18.1); 10-second highlight expiry (BR18.2); one chime per burst within the same second (BR18.3).
- [x] `client/src/kitchen/chimeSetting.ts` (new): mute saved in the browser under `table-order:chime-muted`, read back on load, working for the page only when storage is refused (BR18.5); "sound allowed" set by the first click or key press, or at once after a sign-in (BR18.4).
- [x] `client/src/kitchen/boardCalls.ts` (new): the board's open calls: load from `GET /api/calls`, `call.opened` adds or replaces, `call.done` removes, waiter before bill per table, events heard during a read are queued and applied after it, a failed read retried after 5 seconds, a fresh read on `stream.reload` (BR19.1, BR19.2, BR19.4).
- [x] `client/src/kitchen/callsApi.ts` (new): `listCalls`, `markCallDone` through U5's `client/src/api/client.ts`; a 404 counts as done (BR19.3).
- [x] `client/src/kitchen/boardExtras.ts` (new): the single board store combining the four above, started once by the `board-top` filler, with `subscribe` for React; the clock is passed in so tests control it.
- Stories: US7.2, US8.2, US9.1.

### Step 4: Business logic and client API - tests
- [x] `test/u7-kitchen-extras/wait-view.test.ts` (8 tests: 0, 9, 10, 19, 20, 25 minutes; negative age counts as 0; Completed and Cancelled show nothing).
- [x] `test/u7-kitchen-extras/arrivals.test.ts` (7 tests: loaded orders not outlined; new order outlined; repeat event ignored; catch-up events outlined once; reload adds none; expiry after 10 s; one chime for a burst).
- [x] `test/u7-kitchen-extras/chime-setting.test.ts` (6 tests: default on; mute saved and read back; storage refused; sound not allowed after reload; allowed after first input; allowed at once after sign-in).
- [x] `test/u7-kitchen-extras/board-calls.test.ts` (8 tests: load; opened adds; repeated opened replaces; done by staff; done on close; waiter before bill; events during a read applied after it; failed read retried after 5 s).
- [x] `test/u7-kitchen-extras/calls-api.test.ts` (3 integration tests against a real server from `test/helpers/server.ts`, signed in with `test/helpers/staff.ts`): Done 200; Done again 200; unknown call 404. Run all U7 unit and integration tests.

### Step 5: Frontend behaviour - implement
- [x] `client/src/slots/board-top/10-u7-chime.tsx`: starts the board store once; the switch "🔔 Chime on" / "🔕 Chime muted" (aria-pressed, 44 px); the hint "Click anywhere to turn the chime on" until sound is allowed; plays a short Web Audio tone, resuming the audio context on the first input (BR18.3–BR18.5).
- [x] `client/src/slots/board-table/10-u7-call-chips.tsx`: one chip per open call, "🛎 Waiter" then "🧾 Bill", each with Done (disabled while sending, one request per press); a failed Done keeps the chip and shows "Couldn't mark the call done. Try again." in U5's toast; calls announced politely (BR19.2, BR19.3, BR18.6).
- [x] **Chosen edits to U5 files [Q1], each listed in `code-summary.md`:**
  - `client/src/screens/staff/board/OrderTicket.tsx`: the wait text replaces v1's time in the ticket's top row from 10 minutes, with the amber or red ticket class (BR17.2, BR17.3); the 10-second arrival outline from the store, still under reduced motion (BR18.2).
  - `client/src/screens/staff/board/TableCard.tsx`: the calling ring while the table has an open call, still under reduced motion (BR19.2, BR19.4).
  - Styles in `client/src/kitchen/kitchen-extras.css`, imported by the two fillers.
- [x] New orders keep v1's own announcement; U7 announces only calls (BR18.6). All controls keyboard-reachable, 44 px, words not colour, `data-testid` on every interactive element (BR20.3). Stories: US7.2, US8.2, US9.1.

### Step 6: Frontend behaviour - tests
- [x] `e2e/u7-kitchen-extras/helpers.ts`: placing an order and calling the waiter from `/table/<id>`, closing a table from its bill, setting the browser clock with Playwright's `page.clock`.
- [x] `e2e/u7-kitchen-extras/timers.spec.ts`: tickets 9, 11 and 21 minutes old show v1's time, amber "Waiting long" and red "Late"; Completed shows no timer (US9.1).
- [x] `e2e/u7-kitchen-extras/new-order.spec.ts`: a new order is outlined, then plain after 10 s; orders on the board at load are not; reduced motion has no animation (US7.2).
- [x] `e2e/u7-kitchen-extras/chime.spec.ts`: mute survives a reload; the hint shows after a reload and goes after a click; in Chromium and WebKit (US7.2).
- [x] `e2e/u7-kitchen-extras/calls.spec.ts`: call from `/table/5`, chip and ring within 2 s; Done on the waiter call leaves the bill chip; closing the table clears the chips; reduced motion still ring (US8.1 board side, US8.2).
- [x] `e2e/u7-kitchen-extras/keyboard.spec.ts`: the mute switch and Done by keyboard only.
- [x] `e2e/u7-kitchen-extras/mockup-match.spec.ts`: kitchen board `board` and `muted`; screenshots to `test-results/mockup-match/u7-kitchen-extras/`. Left out and listed: `marked` (owned by U8), the tone itself, and the sound hint (not in the mockup).
- [x] Run U7's Playwright specs with `E2E_PORT=5100` and its own `E2E_DB_FILE`, then the whole suite (`npm test && npm run test:e2e`) so v1, U5 and U6 tests stay green. Any v1 board test the ticket or card change touches is listed under "v1 tests changed" with the reason.

### Step 7: Environment and build configuration
- [x] None needed: no new environment variable, port or dependency. Confirm `npm run build` succeeds.

### Step 8: Documentation and traceability
- [x] Write `code-summary.md` (files created and changed, the exact U5 lines edited, "v1 tests changed", "Bugs found by the tests and fixed"), `source-manifest.json`, and `traceability.json` mapping US7.2, US8.2, US9.1 and their acceptance criteria, and BR17–BR20, to code and tests.

## Story traceability

| Story | Steps |
|---|---|
| US7.2 New-order alert | 3, 4, 5, 6 |
| US8.1 Call the waiter (board side) | 3, 4, 5, 6 |
| US8.2 Calls on the board | 3, 4, 5, 6 |
| US9.1 Ticket timers | 3, 4, 5, 6 |
