# Code Generation Plan: U6 `u6-diner-extras` (Bolt 6)

## Summary

- Builds: allergy marks and the unsafe-dish warning, the chef's special card and "★ Special" pill, the "No longer available" Cart line, the ready banner, and the staff Specials screen.
- Touches: new `client/src/specials/`, `client/src/banners/`, `client/src/allergies/allergyMatch.ts`, files in the `menu-top`, `menu-card`, `cart-add-notice` and `app-overlay` mount points, `client/src/screens/staff/tabs/02-specials.ts` with `client/src/screens/staff/specials/`; small chosen edits to U5's `MenuScreen.tsx`, `cartView.ts`, `cartParts.tsx` and `CartScreen.tsx`.
- Tests: about 40 unit tests in 6 files, 6 integration tests against U5's real Specials routes, 7 Playwright specs and a mockup-match spec for 11 mockup states.

## Sources

- Design: `construction/u6-diner-extras/functional-design/` (`functional-spec.md` W1–W8, `rules.md` BR12–BR16, `entities.md`).
- Contracts C9, C11, C13, C15: `inception/contract-design/contract-summary.md`. Unit and story map: `inception/units-generation/`. Requirements: `inception/requirements-analysis/requirements.md`.
- Project rules: Testing Posture (Playwright per Unit, mockup match, ports and database from the environment), Protecting v1, Screen design.

## What this Unit builds on

U5 already serves everything on the server side: the menu's `special` field (C9), `GET/POST/DELETE /api/specials…` (C11), portions taken in the place-order transaction, the 1-second end check and the `special.*` events (C13). U6 adds **no route, table or event**. Every server behaviour it needs is exercised through U5's routes.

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

Layers that do not apply to U6: **Data model / database** and **Repository** (U6 adds no table, column or data step), and **API / endpoint** on the server (U6 adds no route). Their place is taken by the client's thin API layer for the Specials screen (Step 6), tested against U5's real routes.

## Steps

### Step 1: Project structure
- [x] Create the folders `client/src/specials/`, `client/src/banners/`, `client/src/screens/staff/specials/`, `test/u6-diner-extras/`, `e2e/u6-diner-extras/`. No new dependency; no change to `package.json`, `vite.config.ts`, `vitest.config.ts` or `playwright.config.ts`.
- Stories: all.

### Step 2: Verify the test runner
- [x] Run `npx vitest run test/u5-foundation` and `npx playwright test e2e/u5-foundation --list` to confirm the runners work as they stand; record the U6-scoped commands in `unit-test-instructions.md`.

### Step 3: Business logic: allergies (BR12) - implement
- [x] `client/src/allergies/allergyMatch.ts` (new): `allergyMatches(itemAllergens, profile)` → matching names, lower case, alphabetical, no duplicates (BR12.1, BR12.2); `markText(matches)` → "Contains eggs, milk" or null; `unsafeDishes(lines, menuItems, profile)` → one entry per unsafe dish on the Menu and not sold out, in cart order, named once (BR12.4); `warningNotice(unsafe)` → the C15 notice with title "This order has something you're allergic to", items "Iced Coffee contains milk", `cancelLabel` "Go back", `confirmLabel` "Order anyway".
- Stories: US4.2, US4.3.

### Step 4: Business logic: allergies - tests
- [x] `test/u6-diner-extras/allergy-match.test.ts`: no allergies → no matches; one match; several, alphabetical and lower case; case-insensitive names; duplicate lines named once; sold-out and missing dishes skipped; `action: 'add'` answers null; notice wording (8 tests). Run it.

### Step 5: Business logic: special, banner and Specials draft (BR13–BR15) - implement
- [x] `client/src/specials/specialView.ts` (new): `runningSpecial(menu, now)` → the dish with `special`, `left > 0` and `endsAt` ahead, or null (BR13.1, BR13.4); `countdownText(msLeft)` → m:ss / h:mm:ss, with the minutes label for screen readers changing once a minute (BR13.2; 0:00, 0:59, 59:59, 1:00:00); `applyPortions(special, event)` ignoring older runs (BR13.3); `portionsText(left)` "🍽 <n> left".
- [x] `client/src/specials/launchDraft.ts` (new): the draft's defaults (first special dish, 30 minutes, 10 portions; BR15.2), `validateDraft` with "The time must be 5 to 120 minutes." and "The portions must be 1 to 99." (BR15.3), `launchLabel(name)` "★ Launch <name>", `alreadyRunningText(running, picked)` (AC5.1.4).
- [x] `client/src/banners/bannerStack.ts` (new): a store with `push(orderNumber, now)` ignoring a number already seen for the page's life (BR14.1), newest on top (BR14.2), `expire(now)` after 8 seconds, `dismiss(number)`, and `subscribe` for React; the clock is passed in so tests control it.
- [x] `client/src/specials/cartLineState.ts` (new): `missingFromMenu(line, menuState)` → true only when the menu has loaded and holds no dish with the line's itemId (BR13.9); `specialRefusalText(error, items)` naming the dish for `SPECIAL_NOT_RUNNING` ("Truffle Tagliatelle is no longer available.") and passing the server's message through for `NOT_ENOUGH_PORTIONS` (BR13.8).
- Stories: US5.1–US5.4, US7.1.

### Step 6: Business logic and client API - tests
- [x] `test/u6-diner-extras/special-view.test.ts` (8 tests: running or not, ended by time, 0 left, countdown edges, older-run portions ignored, portions text).
- [x] `test/u6-diner-extras/launch-draft.test.ts` (7 tests: defaults, each range edge 4/5/120/121 and 0/1/99/100, label, already-running text).
- [x] `test/u6-diner-extras/banner-stack.test.ts` (7 tests: push, same number twice, again after it expired, newest on top, 8-second expiry with a fake clock, dismiss one keeps others, subscribe notified).
- [x] `test/u6-diner-extras/cart-line-state.test.ts` (6 tests: menu loading, read failed, dish present, dish missing, ordinary sold-out dish is not "missing", refusal texts).
- [x] `client/src/specials/specialsApi.ts` (new): `getSpecials`, `launchSpecial`, `endSpecial` through U5's `client/src/api/client.ts`, returning typed results with the server's error code and message (BR15.4, BR15.6, BR15.7).
- [x] `test/u6-diner-extras/specials-api.test.ts` (6 integration tests against a real server from `test/helpers/server.ts`, signed in with `test/helpers/staff.ts`): launch 201; out-of-range answered 400 by the server; `SPECIAL_ALREADY_RUNNING`; end 200; `SPECIAL_NOT_RUNNING` on end; without a sign-in `SIGN_IN_REQUIRED`. Run all U6 unit and integration tests.

### Step 7: Frontend behaviour - implement
- [x] `client/src/slots/menu-card/10-u6-allergy-mark.tsx`: "🛡 Contains …" from `useAllergies()` (BR12.1–BR12.3, BR12.6); renders nothing without a match.
- [x] `client/src/slots/cart-add-notice/10-u6-allergy-warning.tsx`: exports `check` built on Step 3 (BR12.4, BR12.5); `default` renders nothing.
- [x] `client/src/specials/useRunningSpecial.ts`: the hook U5's Menu calls once: running special from the menu, ticking each second, following `special.portions_changed` and `special.ended` through U5's live client (BR13.1–BR13.4, BR13.7).
- [x] `client/src/slots/menu-top/10-u6-special-card.tsx`: the card (picture, name, description, price, allergy mark, countdown, portions, "+ Add" calling `onAdd`), under the sticky pills; polite announcement on end and focus moved to the first category pill (BR13.2, BR13.5, W5).
- [x] `client/src/slots/app-overlay/10-u6-ready-banner.tsx`: hears `order.status_changed` COMPLETED for this table, pushes into the stack, vibrates 200 ms where it can, sits under the header and never over the tab bar, Dismiss button, reduced motion respected (BR14.1–BR14.5).
- [x] `client/src/screens/staff/tabs/02-specials.ts` (label "★ Specials", path `/staff/specials`, order 2) and `client/src/screens/staff/specials/SpecialsScreen.tsx` + `SpecialsScreen.css`: Loading, Choosing, Launching, Running, Ending and LoadFailed states; live numbers from the staff stream; "End special now" with the "Keep running"/"End it" dialog (BR15.1–BR15.7).
- [x] **Chosen edits to U5 files [Q2], each listed in `code-summary.md`:**
  - `client/src/screens/diner/MenuScreen.tsx`: call `useRunningSpecial(menu)` once, pass `{ tableId, special, onAdd }` to the `menu-top` mount point, and lead the pill bar with "★ Special" while it runs (BR13.1, BR13.5, BR13.6).
  - `client/src/screens/diner/parts/cartView.ts` and `client/src/screens/diner/parts/cartParts.tsx`: a line whose dish is missing from a loaded menu reads "No longer available", is left out of the total and offers only "Remove" (BR13.9).
  - `client/src/screens/diner/CartScreen.tsx`: on `SPECIAL_NOT_RUNNING` show the text from `specialRefusalText` (BR13.8).
- All controls keyboard-reachable, 44 px touch areas, words not colour, `data-testid` on every interactive element, motion off under reduced motion (BR16.2). Stories: US4.2, US4.3, US5.1–US5.4, US7.1.

### Step 8: Frontend behaviour - tests
- [x] `e2e/u6-diner-extras/helpers.ts`: launching and ending a special through the staff screen, completing an order on the board.
- [x] `e2e/u6-diner-extras/allergies.spec.ts`: Milk set on "My allergies" → marks; warning at Place order with Go back (nothing sent, focus back) and Order anyway (US4.2, US4.3).
- [x] `e2e/u6-diner-extras/special-launch.spec.ts`: launch on `/staff/specials`, card on `/table/5` within 2 s, "★ Special" pill scrolls to it; out-of-range messages; already-running from a second browser context (US5.1, US5.2).
- [x] `e2e/u6-diner-extras/special-portions.spec.ts`: portions drop on two tables; too many refused with the server's message; last portions end it (US5.3).
- [x] `e2e/u6-diner-extras/special-end.spec.ts`: "End special now" → card gone, Cart line "No longer available" and excluded from the total; countdown reaching 0:00 hides the card (browser clock advanced with Playwright's `page.clock`) (US5.4).
- [x] `e2e/u6-diner-extras/ready-banner.spec.ts`: board completes an order → banner on Menu and on My orders, tab bar visible, Dismiss; reload shows no old banner (US7.1).
- [x] `e2e/u6-diner-extras/keyboard.spec.ts`: the warning dialog, the special card and the Specials screen by keyboard only.
- [x] `e2e/u6-diner-extras/mockup-match.spec.ts`: Menu `menu`, `two-allergens`, `special`, `ready`; Cart `allergy-warning`, `special-ended`, `special-refused`; Specials `choose`, `range`, `running`, `busy`; screenshots to `test-results/mockup-match/u6-diner-extras/`. Left out and listed: "End special now" (not in the mockup [Q1]) and parts owned by U5, U7, U8 and U9.
- [x] Run U6's Playwright specs with `E2E_PORT=4100` and its own `E2E_DB_FILE`, then the whole suite (`npm test && npm run test:e2e`) so v1 and U5 tests stay green.

### Step 9: Environment and build configuration
- [x] None needed: no new environment variable, port or dependency. The staff PIN still comes only from `STAFF_PIN`. Confirm `npm run build` succeeds.

### Step 10: Documentation and traceability
- [x] Write `code-summary.md` (files created and changed, the exact U5 lines edited, "v1 tests changed" — expected none, "Bugs found by the tests and fixed"), `source-manifest.json`, and `traceability.json` mapping AC4.2.1–AC7.1.3 to code and tests.

## Story traceability

| Story | Steps |
|---|---|
| US4.2 Allergy marks | 3, 4, 7, 8 |
| US4.3 Unsafe-dish warning | 3, 4, 7, 8 |
| US5.1 Launch a special | 5, 6, 7, 8 |
| US5.2 Special on the Menu | 5, 6, 7, 8 |
| US5.3 Portions | 5, 6, 7, 8 |
| US5.4 Special ends | 5, 6, 7, 8 |
| US7.1 Ready banner | 5, 6, 7, 8 |
