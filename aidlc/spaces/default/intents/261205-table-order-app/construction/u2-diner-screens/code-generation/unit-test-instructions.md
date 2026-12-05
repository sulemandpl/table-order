# Unit Test Instructions: U2 `u2-diner-screens`

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The Testing Contract and the plan: `code-generation-plan.md`.
- Project rules: Playwright in `e2e/<unit>/`, ports and `DB_FILE` from the environment (this Bolt: `E2E_PORT` 4100), and the verification command.

## Framework Setup

- **Vitest** (U1's `vitest.config.ts`) for the screen-logic tests, in the Node environment.
- **Playwright** with Chromium (U1's `playwright.config.ts`) for the browser tests. Its `webServer` starts the app on `E2E_PORT` with a fresh `DB_FILE` and `ENABLE_TEST_HOOKS=1`.
- No new package is installed.

## Commands For This Unit Only

Run each command from the project root (the Bolt's worktree while it is built in parallel), as a command of its own.

1. Screen-logic tests:
   `npx vitest run test/u2-diner-screens`
2. Browser tests, including the mockup match, with `E2E_PORT=4100` and this worktree's own `DB_FILE`:
   `npx playwright test e2e/u2-diner-screens`

The whole-app verification command, used at the checkpoint after the merge, is `npm test && npm run test:e2e`.

## Expected Coverage Targets

- **Volume:** 5 to 8 tests per logic module (Standard strategy), plus browser tests for every main flow and the mockup match.
- **Floor:** the project-wide 80% line coverage in `vitest.config.ts`, checked on the full suite with `npm test`. Command 1 runs only this Unit's tests, so the threshold can report a shortfall there while every test passes; that is recorded, not a failed test. The threshold is never lowered.

## Mocking and Stubbing

- **Logic tests:** plain data in, plain data out; API answers are written as `ApiError`-shaped objects. Time ago uses a fixed "now".
- **Browser tests:** the real server. Sold-out marks and status moves are set through the staff API; a lost connection at placing is made with Playwright's `page.route` abort.

## Test Data

- The seed gives 10 tables, 4 categories and 12 items. Browser tests use a fresh database under `test-results/e2e-db/`, set by `DB_FILE`.
