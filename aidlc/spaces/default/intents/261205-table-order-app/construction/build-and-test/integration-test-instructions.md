# Integration Test Instructions: Table Order

How to run the tests that cross a boundary: HTTP API to SQLite, the live event stream to the screens, and one Unit's screen to another Unit's server component. The Standard test strategy asks for this file.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Each Unit's `unit-test-instructions.md`, `code-generation-plan.md` (Testing Contract) and `code-summary.md` under `construction/<unit>/code-generation/`.
- Contracts C1 to C7 in `inception/contract-design/contract-summary.md`.

## Framework setup

- **Vitest** with Supertest and v8 coverage (`vitest.config.ts`): server integration tests run the real Express app on a real SQLite file per test file (`test/helpers/server.ts`). Nothing in the database is mocked.
- **Playwright** (`playwright.config.ts`): the browser tests start their own server (`scripts/e2e-server.mjs`) on `E2E_PORT` with a fresh `E2E_DB_FILE` and `ENABLE_TEST_HOOKS=1`, and drive real browser engines.

## The boundaries and where they are tested

| Boundary | Contract | Tests |
|---|---|---|
| Menu API to SQLite (list, sold-out marks) | C1 | `test/u1-walking-skeleton/menu.test.ts`, `api.test.ts` |
| Ordering API to SQLite (place, idempotency key, cancel, status moves) | C2, C3 | `test/u1-walking-skeleton/ordering.test.ts`, `api.test.ts` |
| Tables and visits | C2 | `test/u1-walking-skeleton/tables.test.ts`, `db.test.ts` |
| Live stream (hello, replay, reload, keep-alive) | C4 | `test/u1-walking-skeleton/stream.test.ts`, `live-updates.test.ts`, `live-client.test.ts` |
| Component loading and config | C5 | `test/u1-walking-skeleton/platform.test.ts` (now lists `billing` too) |
| Billing API (bill, Close table refusals) on U1's services | C7 | `test/u4-bill-and-close/api.test.ts`, `billing.test.ts` |
| Diner screens (U2) to U1's API and stream | C1 to C4, C6 | `e2e/u2-diner-screens/*.spec.ts` |
| Kitchen board (U3) to U1's API and stream; a move seen on the diner phone | C1, C3, C4, C6 | `e2e/u3-kitchen-board/*.spec.ts` |
| Table bill (U4) to Billing; the diner phone resetting on close | C4, C6, C7 | `e2e/u4-bill-and-close/*.spec.ts` |
| The whole journey across all four Units, keyboard only | all | `e2e/u4-bill-and-close/keyboard-journey.spec.ts` (added in this stage) |

## How to run

Each command from the project root, as a command of its own:

- Server and logic tests, with coverage: `npm test`
- Browser tests in Chromium: `npm run test:e2e`
- One Unit's browser tests: `npx playwright test e2e/<unit>`
- The other browsers: set `E2E_BROWSERS=chrome` or `E2E_BROWSERS=webkit` (or `chromium,chrome,webkit`), then `npx playwright test`

The browser tests run one at a time (`workers: 1`) because they share one server and one database.

## Coverage targets

- Project-wide line coverage of `server/**/*.ts` and `client/src/**/*.ts` at least 80% (`vitest.config.ts`). It is never lowered.
- Every C1 to C4 and C7 operation and every error code has an integration test (each Unit's Testing Contract).

## Test data

- The seed gives 10 tables, 4 categories and 12 items. It runs once per database file.
- Browser state is set up through the real API, or through the test hooks (`POST /api/test/tables/:id/close-visit`, `POST /api/test/streams/drop`) that exist only with `ENABLE_TEST_HOOKS=1`. Nothing edits the database directly.
- Each spec uses its own tables and frees them before and after (the keyboard journey uses Table 8).
