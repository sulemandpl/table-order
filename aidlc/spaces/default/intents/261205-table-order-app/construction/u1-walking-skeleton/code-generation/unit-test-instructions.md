# Unit Test Instructions: U1 `u1-walking-skeleton`

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The Testing Contract and the plan: `code-generation-plan.md`.
- Project rules: Playwright in `e2e/<unit>/`, ports and `DB_FILE` from the environment, and the verification command.

## Framework Setup

- **Vitest**, with v8 coverage and Supertest, for unit and integration tests. It is configured in `vitest.config.ts`.
- **Playwright**, with Chromium, for browser tests. It is configured in `playwright.config.ts`. Its `webServer` starts the app on `E2E_PORT` with a fresh `DB_FILE` and `ENABLE_TEST_HOOKS=1`.
- Setup, once: `npm install`, then `npx playwright install chromium`.

## Commands For This Unit Only

Run each command from the project root, as a command of its own.

1. Unit and integration tests:
   `npx vitest run test/u1-walking-skeleton`
2. Browser tests, including the mockup match:
   `npx playwright test e2e/u1-walking-skeleton`

The first command is runnable from Step 2 of the plan, when the runner is bootstrapped.

The whole-app verification command, used at the checkpoint, is `npm test && npm run test:e2e`.

## Expected Coverage Targets

- **Volume:** 5 to 8 tests per component (Standard strategy). Integration tests cover every C1 to C4 operation and every error code.
- **Floor:** the project-wide 80% line coverage is set in `vitest.config.ts`. Build and Test checks it on the full suite with `npm test`.
  - Command 1 runs only this Unit's tests, so the threshold can fail there while every test passes. That is recorded with the test results, and it is not a failed test.
  - The threshold is never lowered.

## Mocking and Stubbing

- **Server tests:** use a real SQLite file per test file, created by `test/helpers/server.ts`. Nothing in the database is mocked.
- **Time-based rules** (pruning after 1 hour, the 15-second keep-alive): use Vitest fake timers.
- **Live client tests:** use a fake EventSource. **Cart store tests:** use an in-memory storage object.
- **Browser tests:** use the real server. The closed-table state is set up with the test hook (`POST /api/test/tables/:tableId/close-visit`), which exists only when `ENABLE_TEST_HOOKS=1`.

## Test Data

- The run-once seed gives 10 tables, 4 categories and 12 items. Each test file starts from a fresh database file under `test-results/db/`.
- Browser tests use `test-results/e2e-db/`, which is deleted before each run.
- Parallel Bolts set their own `E2E_PORT` and `DB_FILE`.
