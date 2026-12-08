# Build and Test Summary: Table Order

**Result: build-ready and test-ready.** The merged app (U1 to U4) builds, type-checks and passes every test: 170 of 170 unit and integration tests at 95.76% line coverage; 105 of 105 browser tests in Chromium and in Google Chrome; 104 of 105 in WebKit, with 1 skipped for the reason in "Known limitations". `npm test && npm run test:e2e` exits 0.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Each Unit's `code-generation-plan.md` (its Testing Contract), `unit-test-instructions.md` and `code-summary.md`, under `construction/u1-walking-skeleton/`, `u2-diner-screens/`, `u3-kitchen-board/` and `u4-bill-and-close/` `code-generation/`.
- `inception/requirements-analysis/requirements.md` (NFR1 to NFR9), `inception/user-stories/stories.md` (manual test cases) and `inception/units-generation/unit-of-work-story-map.md`.
- Project rules in `aidlc/spaces/default/memory/project.md`.
- No `nfr-requirements/` or `nfr-design/` artifacts exist: this plan skips those stages, so the measurable targets come from the requirements, the Testing Contracts and the project rules.

## Prerequisites

Node 22.13 or later, `npm install`, `npx playwright install chromium webkit`, and Google Chrome installed. See `build-instructions.md`.

## Test types written

| Type | Where | Count |
|---|---|---|
| Unit and integration (Vitest, Supertest, real SQLite) | `test/<unit>/` | 170 |
| Browser, incl. the mockup match (Playwright) | `e2e/<unit>/` | 104 |
| Keyboard-only journey of the whole app (added here, kept with U4, the last Unit, so the dashboard counts it under Bolt 4) | `e2e/u4-bill-and-close/keyboard-journey.spec.ts` | 1 |
| Integration test instructions | `integration-test-instructions.md` | (this stage) |

Performance and security instruction files are not written: the Standard strategy asks only for integration instructions. The input and timing requirements (NFR1, NFR5, NFR9) are checked by the tests above.

## Coverage expectations

- Project: at least 80% lines over `server/**/*.ts` and `client/src/**/*.ts`. Actual: 95.76%.
- Per Unit: no separate coverage floor in any Testing Contract. Each Unit's logic modules are reported in its `code-summary.md` (U2 99.27%, U3 98.4% to 100%, U4 100% lines).

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| TC-COV | Testing Contract (each Unit); `vitest.config.ts` | at least 80% line coverage, project-wide | 95.76% lines | `npm test` exit 0; `coverage/coverage-summary.json` | build-and-test | Met |
| TC-GREEN | Testing Contract `scope_floor` | the existing suite stays green | 170/170 Vitest, 105/105 Playwright (Chromium) | `test-results/unit.json`, `test-results/e2e.json` | build-and-test | Met |
| TC-VOL | Testing Contract `strategy_volume` | 5 to 8 tests per component; unit plus integration for key boundaries | U1 80, U2 34, U3 26, U4 30 Vitest tests over their components; every C1 to C4 and C7 operation has an integration test | `integration-test-instructions.md`; each `code-summary.md` | build-and-test | Met |
| TC-CI | Testing Contract (org note on CI before merge) | run the tests in CI before merge | none | — | ci-pipeline | N/A: the plan runs no CI Pipeline |
| PR-E2E | project rule: Playwright per Unit | every Unit has browser tests for its main flows in `e2e/<unit>/` | 4 Units, 104 tests, all pass | `test-results/e2e.json` (real browser: Chromium) | build-and-test | Met |
| PR-BROWSERS | project rule: browsers at Build and Test | Chromium, installed Google Chrome and WebKit pass; no Firefox | Chromium 105/105; Chrome 105/105; WebKit 104 passed, 1 skipped | `test-results/e2e-chromium.json`, `e2e-chrome.json`, `e2e-webkit.json` | build-and-test | Met |
| NFR1 | requirements.md NFR1 | a new order and each change reach the screens it affects within 2 s, measured in the browser | all timed checks passed with the 2 s limit unchanged (orders, moves, sold out, cancel, close) | U1 `live.spec.ts`, U3 `board.spec.ts`, `moves.spec.ts`, U4 `close.spec.ts`, the keyboard journey (real browsers: Chromium, Chrome, WebKit) | build-and-test | Met |
| NFR2 | requirements.md NFR2 | a dropped screen reconnects and catches up within 2 s, no refresh | passed | U1 `live.spec.ts`, U3 `reconnect.spec.ts`, U2 reconnecting states (real browsers) | build-and-test | Met |
| NFR3 | requirements.md NFR3 | diner screens at 360 px and staff at 1024 px, no sideways scroll | passed | U1 `shell.spec.ts` (360 px), U2 `menu-cart.spec.ts` (360 px), U3 `board.spec.ts` (1024 px) (real browsers) | build-and-test | Met |
| NFR4 | requirements.md NFR4 | a placed order survives a server restart | passed | `test/u1-walking-skeleton/platform.test.ts` "keeps orders and sold-out marks across a restart of the server" (Node, real SQLite file) | build-and-test | Met |
| NFR5 | requirements.md NFR5 | invalid input refused with a clear message; menu text shown as text | passed: invalid table ids, order numbers, items, quantities, status moves and visit ids refused; markup names shown as the characters written | `tables.test.ts`, `menu.test.ts`, `ordering.test.ts`, U4 `api.test.ts` (Node); U3 `plain-text-and-motion.spec.ts` (real browser) | build-and-test | Met |
| NFR6 | requirements.md NFR6 | pass with a keyboard-only test of the whole journey | the journey passes with Tab, Enter, Space and Escape only | `e2e/u4-bill-and-close/keyboard-journey.spec.ts` (real browsers: Chromium and Chrome; skipped in WebKit, see Known limitations) | build-and-test | Met |
| NFR7 | requirements.md NFR7; project rule: mockup match | the five screens show their mockups' headings, labels, buttons, messages and status words | 34 mockup-match cases over Menu, Cart, My orders, Kitchen board and Table bill pass | `e2e/<unit>/mockup-match.spec.ts`; `test-results/mockup-match/<unit>/` (real browsers) | build-and-test | Met |
| NFR8 | requirements.md NFR8 | `npm test && npm run test:e2e` exits 0 on the finished app | exit 0 | this stage's final run | build-and-test | Met |
| NFR9 | requirements.md NFR9 | every screen shows within 1 s, measured in the browser | passed, the 1 s limit unchanged | U1 `shell.spec.ts` "each page shows within 1 second (NFR9)" (real browsers) | build-and-test | Met |

## Readiness

| Check | State |
|---|---|
| Build-ready | Yes: `tsc` and `vite build` exit 0 |
| Test-ready | Yes: every command passes and every applicable target is Met |
| Deployment-ready | Not in this plan: it ends at Build and Test (no CI Pipeline or Operation stages). The app runs locally with `npm start`. |

## Final hand check: the manual test cases

The steps for each case (Before, Steps, Expected) are in `inception/user-stories/stories.md`, right after each story. They are grouped by the Unit that finishes the story (`unit-of-work-story-map.md`):

- **U1 Walking skeleton:** MT5.1.1 The app starts and keeps its data across a restart.
- **U2 Diner screens:** MT1.1.1 Browse the menu by category; MT1.1.2 A table that does not exist; MT1.2.1 An item sells out while the menu is open; MT1.3.1 Build a cart with a live total; MT1.3.2 The 20 limit; MT1.4.1 Refresh keeps the cart; MT1.5.1 Place an order; MT1.6.1 An item sells out before I order; MT2.1.1 Status changes reach my phone; MT2.1.2 No orders yet; MT2.2.1 Cancel a Pending order; MT2.2.2 No cancel once the kitchen starts.
- **U3 Kitchen board:** MT3.1.1 A new order arrives on the board; MT3.2.1 Pending to Preparing to Completed; MT3.2.2 Two staff screens at once; MT3.3.1 Mark an item sold out and back.
- **U4 Bill and close:** MT4.1.1 Bill listed per order; MT4.2.1 Close a finished table; MT4.2.2 Cannot close with an open order; MT4.3.1 An open phone resets on close.

## Known limitations

- **WebKit and links:** Safari's Tab reaches links only when the user turns on "Press Tab to highlight each item". A test cannot set that preference, so the keyboard journey is skipped in WebKit and runs in Chromium and Chrome (see `test-results.md`).
- **Contrast and colour:** NFR6's pass criterion is the keyboard-only journey, which is Met. WCAG AA contrast and "status never by colour alone" have no automated contrast check. Every status shows a word or icon, which the mockup match checks. Contrast follows the approved refined mockups' tokens.
- **Dependency audit (from U1):** `npm audit --omit=dev` reports 2 findings in `react-router` 6 that do not affect this app (no server rendering, fixed internal routes, local use). The fix is the React Router 7 upgrade, which no plan names.
- The requirements trace marks NFR5 to NFR9 as carried by no story: see `cross-unit-traceability.md`. Each is verified directly in the matrix above.
