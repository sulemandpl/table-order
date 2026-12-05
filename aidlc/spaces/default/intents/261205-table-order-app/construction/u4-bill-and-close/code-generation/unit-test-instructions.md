# Unit Test Instructions: U4 `u4-bill-and-close`

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The Testing Contract and the plan: `code-generation-plan.md`.
- Project rules: Playwright in `e2e/<unit>/`, ports and `DB_FILE` from the environment (this Bolt: `E2E_PORT` 6100), and the verification command.

## Framework Setup

- **Vitest** with v8 coverage and Supertest (U1's `vitest.config.ts`) for the billing, API and bill-screen logic tests.
- **Playwright** with Chromium (U1's `playwright.config.ts`) for the browser tests. Its `webServer` starts the app on `E2E_PORT` with a fresh database and `ENABLE_TEST_HOOKS=1`.
- No new package is installed.

## Commands For This Unit Only

Run each command from the project root (the Bolt's worktree while it is built), as a command of its own.

1. Billing, API and screen-logic tests:
   `npx vitest run test/u4-bill-and-close`
2. Browser tests, including the mockup match and the badge regression, with `E2E_PORT=6100` and this worktree's own database:
   `npx playwright test e2e/u4-bill-and-close`

The whole-app verification command is `npm test && npm run test:e2e`.

## Expected Coverage Targets

- **Volume:** 5 to 8 tests per component (Standard strategy): the billing service, the API, and the two screen-logic modules, plus browser tests for every main flow and the mockup match.
- **Floor:** the project-wide 80% line coverage in `vitest.config.ts`, checked on the full suite with `npm test`. Command 1 runs only this Unit's tests, so the threshold can report a shortfall there while every test passes; that is recorded, not a failed test. The threshold is never lowered.

## Mocking and Stubbing

- **Server tests:** a real SQLite file per test file from U1's `test/helpers/server.ts`. Nothing in the database is mocked. The defensive NO_ORDERS case sets up a visit row directly in its own test database.
- **Race tests:** a placement and a close sent together through Supertest; U1's write lock decides the order.
- **Screen-logic tests:** plain data in, plain data out; API answers as `ApiError`-shaped objects.
- **Browser tests:** the real server. Orders are placed from diner pages or through U1's order API, and moved through the staff API. No order is written to the database directly.

## Test Data

- The seed gives 10 tables, 4 categories and 12 items. Browser tests use a fresh database under `test-results/e2e-db/`, set by the environment.
