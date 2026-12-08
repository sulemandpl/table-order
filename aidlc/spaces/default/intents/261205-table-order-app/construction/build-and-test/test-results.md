# Test Results: Table Order (Build and Test)

Run on 2026-12-06, on the merged app in the main folder (all four Bolts merged), Windows 11, Node 24.21.0, Playwright 1.65.2.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The commands in each Unit's `unit-test-instructions.md` and the Testing Contract in each `code-generation-plan.md`, under `construction/<unit>/code-generation/`; each Unit's `code-summary.md` for its earlier results.
- `build-instructions.md` and `integration-test-instructions.md` in this folder.

## Build

| Command | Exit | Result |
|---|---|---|
| `npx tsc --noEmit -p tsconfig.json` | 0 | no type errors (run again after this stage's test changes: 0) |
| `npm run build` | 0 | `dist/` built: 76 modules, `index.html`, CSS 29.55 kB, JS 243.04 kB |

## Unit and integration tests (Vitest)

The per-Unit commands (`npx vitest run test/<unit>`) are each a subset of `npm test`, so the project-wide command was run once instead of five times (no double counting).

| Command | Exit | Tests |
|---|---|---|
| `npm test` (`vitest run --coverage`) | 0 | **170 passed of 170**, 0 failed, 0 skipped |

Per Unit: U1 80, U2 34, U3 26, U4 30.

### Coverage (v8, `server/**/*.ts` and `client/src/**/*.ts`)

| Measure | Result | Floor |
|---|---|---|
| Lines | **95.76%** | 80% (`vitest.config.ts`, project-wide; unchanged) |
| Statements | 95.76% | none |
| Branches | 95.06% | none |
| Functions | 97.61% | none |

Report: `coverage/coverage-summary.json`; results: `test-results/unit.json`. Low files, as recorded by U1: `server/main.ts` (process entry, run by `npm start` and the browser tests) and `server/context.ts` (types only).

## Browser tests (Playwright, real browser engines)

| Browser | Command | Exit | Result | Time |
|---|---|---|---|---|
| Chromium (Playwright's build) | `npm run test:e2e` | 0 | **105 passed of 105** | 3.8 min |
| Google Chrome (installed) | `E2E_BROWSERS=chrome`, then `npx playwright test` | 0 | **105 passed of 105** | 2.4 min |
| WebKit (Safari's engine) | `E2E_BROWSERS=webkit`, then `npx playwright test` | 0 | **104 passed, 1 skipped** (the keyboard journey, see below) | 3.0 min |

Firefox was not installed or run (project rule). Per Unit (each browser): U1 25, U2 34, U3 28, U4 18, which includes the keyboard journey added here (kept in `e2e/u4-bill-and-close/` because the workshop dashboard counts browser tests Bolt by Bolt from each Unit's folder; Close table, U4's part, ends the journey).

Results: `test-results/e2e.json` (the Chromium run of `npm run test:e2e`, which the dashboard reads), with copies `test-results/e2e-chromium.json`, `e2e-chrome.json` and `e2e-webkit.json`.

The mockup match ran for all four Units in all three browsers and passed. The side-by-side screenshots of the final Chromium run are in `test-results/mockup-match/<unit>/`.

### Verification command

`npm test && npm run test:e2e` exits **0** on the merged app (NFR8), after this stage's changes.

## What this stage changed, and why

All changes are in test code or test configuration. No app source file was changed, and no threshold or time limit was lowered.

1. **WebKit and Google Chrome added as browser projects.** `playwright.config.ts` now reads `E2E_BROWSERS` (default `chromium`, so `npm run test:e2e` and the dashboard are unchanged). An unknown browser name fails at once.
2. **The keyboard-only test of the whole journey (NFR6).** New `e2e/u4-bill-and-close/keyboard-journey.spec.ts`. With Tab, Enter, Space and Escape only, no click: a diner at Table 8 adds Margherita Pizza, opens the Cart, raises the quantity to 2 and places the order. The kitchen moves it to Preparing and Completed, and the diner's My orders shows Completed. Staff open the bill ($24.00) and press Close table. Escape closes the dialog and gives the focus back, then the close is confirmed. The board shows Table 8 Free, and the diner phone shows "This table was closed" within 2 seconds. Every control is reached by pressing Tab. It passes in Chromium and Chrome.
3. **Flaky test fixed in the test code:** `e2e/u3-kitchen-board/availability.spec.ts`, "the switches work from the keyboard". In the first full Chromium run it pressed Tab before the panel's menu had loaded, so the first switch did not exist yet and the focus went elsewhere. It passed 3 of 3 times when run alone. The test now waits for the first switch to show before it tabs. The app is unchanged.
4. **A Chromium-only assumption fixed in the test code:** `e2e/u2-diner-screens/menu-cart.spec.ts`, ""+ Add" updates the card…". It checked that "+ Add" keeps the focus after a mouse click. WebKit (Safari) never focuses a button on a click, so the check failed there. The first add is now a key press on the focused button, so the check means the same in every browser: focus stays on "+ Add" after the item is added. The later adds still use the mouse.

### WebKit and the keyboard journey

In this WebKit build, Tab moves through buttons but never to a link: the category pills, "View cart" and the tab bar. A probe page confirmed that no key (Tab, Option+Tab, Ctrl+Tab, Meta+Tab) reaches a link. This is Safari's own setting ("Press Tab to highlight each item"), which is off by default and which a test cannot turn on. It is not a fault in the app: those controls are real links, and Tab reaches them in Chromium and Chrome. The journey is therefore skipped in WebKit with that reason, and runs in Chromium and Chrome. The U3 keyboard tests on buttons and switches pass in WebKit.

## Failures

None in the final runs. The first full Chromium run had 1 failure (the flaky test in item 3) and the first WebKit run had 2 (items 2 and 4). All three were in test code and were fixed inside this stage, within its two attempts. No bug in the app was found, so no "regression: …" test was needed.

## Target Verification Matrix

See `build-and-test-summary.md`, which carries the final matrix. Every applicable target is **Met**. The CI target is **N/A** because the plan runs no CI Pipeline.
