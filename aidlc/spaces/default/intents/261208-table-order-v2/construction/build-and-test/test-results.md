# Test Results: Table Order v2

The run of 2026-12-11 on the whole app (v1's U1 to U4 with v2's U5 to U9), in the main folder, with nothing on port 3000.

## Sources

- Initial description: the v2 follow-up exercise built from `ideas/table-order-v2/IDEA.md`. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Each v2 Unit's `code-generation-plan.md`, `unit-test-instructions.md` and `code-summary.md` under `construction/u5-foundation/` to `u9-ratings-and-sales/` `code-generation/`.
- `build-instructions.md` and `integration-test-instructions.md` in this folder.
- Command output of this run: `test-results/unit.json`, `coverage/coverage-summary.json`, `test-results/e2e.json` (Chromium), `test-results/e2e-chrome.log`, `test-results/e2e-webkit.log`.

## Overall result

**Failed.** Build, unit and integration tests, and the browser tests in Chromium and Google Chrome all pass. In WebKit (Safari's engine) two tests fail, each pointing at a real behaviour of the code, and three Units' own coverage targets are short in three files. Details below; the failure is handled under "Failure handling".

## Build

| Step | Command | Exit | Result |
|---|---|---|---|
| Type check | `npx tsc --noEmit -p .` | 0 | no errors |
| Client bundle | `npm run build` | 0 | 136 modules; `dist/index.html`, CSS 66.93 kB, JS 351.94 kB |

## Unit and integration tests (Node)

| Command | Exit | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|---|
| `npm test` (`vitest run --coverage`, the whole project) | 0 | 529 | 529 | 0 | 0 |

The per-Unit commands in each `unit-test-instructions.md` (`npx vitest run test/u5-foundation` and so on) are subsets of this run, so they were not run again separately.

### Coverage (project, `coverage/coverage-summary.json`)

| Measure | Covered | Total | % | Floor |
|---|---|---|---|---|
| Lines | 6103 | 6499 | **93.90** | 80 (`vitest.config.ts`, all of `server/**/*.ts` and `client/src/**/*.ts`) |
| Statements | 6103 | 6499 | 93.90 | |
| Functions | 738 | 775 | 95.22 | |
| Branches | 2741 | 2946 | 93.04 | |

### Coverage of each Unit's own modules (target 90% lines, from each `unit-test-instructions.md`)

| Unit | File | Lines % | Target met |
|---|---|---|---|
| U6 | `client/src/allergies/allergyMatch.ts` | 100 | yes |
| U6 | `client/src/specials/specialView.ts` | 100 | yes |
| U6 | `client/src/specials/launchDraft.ts` | 100 | yes |
| U6 | `client/src/banners/bannerStack.ts` | 96.66 | yes |
| U6 | `client/src/specials/cartLineState.ts` | 100 | yes |
| U6 | `client/src/specials/specialsApi.ts` | **88.88** | **no** |
| U7 | `waitView.ts`, `arrivals.ts`, `chimeSetting.ts`, `callsApi.ts` (`client/src/kitchen/`) | 100 each | yes |
| U7 | `client/src/kitchen/boardCalls.ts` | 95.65 | yes |
| U7 | `client/src/kitchen/boardExtras.ts` | 93.12 | yes |
| U8 | `server/components/recovery/*` (6 files) | 94.89 to 100 | yes |
| U8 | `server/components/menu/categoryItems.ts` | 100 | yes |
| U8 | `client/src/recovery/lineWords.ts` | 100 | yes |
| U8 | `client/src/recovery/tableOffers.ts` | **63.38** | **no** |
| U8 | `client/src/recovery/boardOffers.ts` | **59.44** | **no** |
| U9 | `server/components/ratings/*`, `sales-report/*`, `tables/closedVisits.ts`, `billing/visitBill.ts` | 96.22 to 100 | yes |
| U9 | `client/src/ratings/phoneId.ts`, `ratingCard.ts`, `client/src/sales/salesView.ts` | 100 each | yes |

U5's test instructions set no per-file target beyond the project floor.

## Browser tests (real browser engines, Playwright)

| Browser | Command | Exit | Tests | Passed | Failed | Skipped |
|---|---|---|---|---|---|---|
| Chromium | `npm run test:e2e` | 0 | 241 | 241 | 0 | 0 |
| Google Chrome (installed) | `E2E_BROWSERS=chrome npx playwright test` | 0 | 241 | 241 | 0 | 0 |
| WebKit | `E2E_BROWSERS=webkit npx playwright test` | 1 | 241 | 234 | **5** | 2 |

The 2 WebKit skips are the two whole-journey keyboard tests (v1's `e2e/u4-bill-and-close/keyboard-journey.spec.ts` and v2's `e2e/u9-ratings-and-sales/keyboard-journey.spec.ts`), which skip WebKit by design.

Every mockup-match spec (`e2e/u5-foundation` to `u9-ratings-and-sales/mockup-match.spec.ts`) passed in all three browsers.

### The WebKit failures

| # | Test | What happened | Cause | Class |
|---|---|---|---|---|
| 1 | `e2e/u5-foundation/keyboard.spec.ts:33` order a burger with options, keyboard only | "The control was never reached with Tab" on the Cart tab | The Cart tab is a link; WebKit moves Tab to links only when Safari's "Press Tab to highlight each item" is on, which a test cannot set | Test scaffolding |
| 2 | `e2e/u6-diner-extras/keyboard.spec.ts:56` the special card by keyboard | `toBeFocused` failed on the "★ Special" pill | Same: the pill is a link | Test scaffolding |
| 3 | `e2e/u9-ratings-and-sales/keyboard.spec.ts:61` Sales and Ratings, keyboard only | "The control was never reached with Tab" on the Sales tab | Same: the staff tab is a link | Test scaffolding |
| 4 | `e2e/u5-foundation/options.spec.ts:52` Escape closes the options sheet | After Escape, focus is not back on "+ Add" (`Received: inactive`) | `client/src/screens/diner/parts/Sheet.tsx` line 38 remembers `document.activeElement` as the opener. In Safari a click does not focus a button, so the opener is the page body, and after closing the sheet the next Tab starts again from the top of the page | **Code (U5)** |
| 5 | `e2e/u7-kitchen-extras/calls.spec.ts:45` Done on the waiter call leaves the bill chip | A double-tap on the waiter call's Done sent **two** Done requests, for two different calls; the bill call was also marked done | `client/src/slots/board-table/10-u7-call-chips.tsx`: the first tap removes the waiter chip fast enough in WebKit that the bill chip's Done slides under the pointer, and the second tap lands on it. Each Done only guards its own button | **Code (U7)** |

Failures 4 and 5 repeat on every run in WebKit (`--repeat-each=2`, 4 of 4 failed) and pass on every run in Chromium and Chrome (`--repeat-each=3`, 12 of 12 passed).

### In-stage fix applied (attempt 1 of 2)

Failures 1 to 3 are a known limit of WebKit in tests, already handled the same way in both whole-journey keyboard tests. Each of the three tests now skips WebKit with that reason, in the test only (`e2e/u5-foundation/keyboard.spec.ts`, `e2e/u6-diner-extras/keyboard.spec.ts`, `e2e/u9-ratings-and-sales/keyboard.spec.ts`). Re-run in WebKit: they skip, and the rest of each file passes. They still run and pass in Chromium and Google Chrome. Keyboard access to links in Safari is therefore checked by hand only (Safari users press Option+Tab, or turn the setting on).

## Keyboard-only journey (NFR3)

`e2e/u9-ratings-and-sales/keyboard-journey.spec.ts`, written at this stage: a diner orders and calls the waiter; the kitchen answers the call and cooks the order; the diner dismisses the "ready" banner; staff close the table from its bill; the diner rates a dish; staff see it on Ratings and Sales. Every control is reached with Tab and pressed with Enter or Space. **Passed in Chromium and Google Chrome**; skipped in WebKit (see above).

## Failure handling

- **Rung 1 (in-stage):** failures 1 to 3 fixed in the test code, as above.
- **Rung 2 (classify):** failures 4 and 5, and the three short coverage targets, have their cause in what Code Generation produced (U5 and U7 source, U6 and U8 tests), not in this stage's set-up. Candidate fix, with its estimated impact, in the summary's Target Verification Matrix notes and below.
- **Rung 3:** not taken: Construction is set to "Review each checkpoint", so the team decides.
- **Rung 4:** the team was asked how to proceed and chose **"Accept failure"** (2026-12-11). The two WebKit behaviours and the three coverage gaps stay open and are recorded here; no loop-back was made.

### Accepted failures (open)

| Target | What stays open |
|---|---|
| T-BR5.4-FOCUS | In Safari, closing the options sheet does not give focus back to "+ Add" (U5 `client/src/screens/diner/parts/Sheet.tsx`). `e2e/u5-foundation/options.spec.ts:52` fails in WebKit. |
| T-NFR8-DONE | In Safari, a double-tap on a call's Done can also mark the table's other call done (U7 `client/src/slots/board-table/10-u7-call-chips.tsx`). `e2e/u7-kitchen-extras/calls.spec.ts:45` fails in WebKit. |
| T-U6-COV90 | `client/src/specials/specialsApi.ts` at 88.88% lines, below U6's 90%. |
| T-U8-COV90 | `client/src/recovery/tableOffers.ts` 63.38% and `boardOffers.ts` 59.44% lines, below U8's 90%. |

The candidate fix below stays available if the team wants it later.

Candidate fix:
- U5 `Sheet.tsx`: remember the button that opened the sheet (passed in by the Menu's "+ Add") instead of whatever had focus, so focus goes back to it in Safari too. Regression test "regression: Escape gives focus back to + Add in Safari" (the WebKit run of `options.spec.ts:52`).
- U7 `10-u7-call-chips.tsx`: after a Done in a table card, ignore further Done presses in that card for half a second, so the second tap of a double-tap cannot land on the next call. Regression test "regression: a double-tap on Done marks only that call done" (the WebKit run of `calls.spec.ts:45`, plus a unit test of the guard).
- U6 and U8: add the missing tests for `specialsApi.ts` (error answers), `tableOffers.ts` and `boardOffers.ts` (failed and retried answers, reload) to reach 90%.
- Estimated impact: effort about 45 minutes, including the reviews and a full re-run of all checks in three browsers; financial cost none; risk low (three small client changes and new tests, all of v1's and v2's tests re-run).

## Loop-Back Log

None yet.
