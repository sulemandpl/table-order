# Unit Test Instructions: U5 `u5-foundation`

## Sources

- The code plan `code-generation-plan.md` (Testing Contract: test-after, Standard strategy) and the design in `construction/u5-foundation/functional-design/`.
- Project Testing Posture: Playwright in `e2e/<unit>/`, mockup match, ports and database from the environment, the 80% line floor never lowered.

## Framework and configuration

- **Unit and integration:** vitest 3 (`vitest.config.ts`, Node environment, `test/**/*.test.ts`), with supertest against the Express app from `test/helpers/server.ts`, as in v1.
- **Browser:** Playwright (`playwright.config.ts`), Chromium by default; Build and Test adds the installed Google Chrome and WebKit. Firefox is never installed or tested.
- **The staff PIN:** never written in a file. `test/helpers/server.ts` gives each test server a random 6-digit `STAFF_PIN`; `playwright.config.ts` makes one when it loads and passes it to the web server and the tests through the environment. Tests sign in with `test/helpers/staff.ts`.
- **Ports and database:** `E2E_PORT` (default 3100) and `E2E_DB_FILE` for the browser tests; each integration test server uses its own temporary database file under `test-results/`. Nothing uses port 3000.

## How to run this Unit's tests

Unit and integration tests, this Unit only (no coverage threshold in this run):

```bash
npx vitest run test/u5-foundation
```

Browser tests, this Unit only:

```bash
npx playwright test e2e/u5-foundation
```

One file while working, for example:

```bash
npx vitest run test/u5-foundation/upgrade.test.ts
```

These commands run before the first test is written, on the existing runner (Step 2 of the plan checks them).

## Expected coverage targets

- The project-wide floor is 80% of lines (`vitest.config.ts`). Build and Test checks it on the full suite with `npm test`; a Unit-scoped run does not judge it, and it is never lowered.
- Standard strategy: 5 to 8 tests per component. Planned: Platform and the upgrade 8, Menu 5 + 7 (pricing), Ordering 6 + 8, StaffAccess 5 + 8 + 5 (stream), Specials 5 + 7, Calls 5 + 6, LiveUpdates 5, Billing 5, the contract tests, and the client stores and views 33, about 75 + contract tests in all.
- Every C8 to C12 operation and every error code listed for it has a test, and every v1 staff route is checked for `SIGN_IN_REQUIRED` (C15 ownership rule).
- Every test covers the happy path and at least two error or edge cases per component.

## Mocking and stubbing

- No mocks for SQLite: each test opens a real temporary database, as v1's tests do.
- Time: StaffAccess and Specials read the clock through the test hook clock offset (only with `ENABLE_TEST_HOOKS=1`), so the 30-second wait, the 12-hour expiry and a special's end are tested without waiting. Pure client views take `now` as an argument.
- Connection address: integration tests set the address through supertest's local connection (127.0.0.1); every test that enters wrong PINs calls `resetSignInAttempts()` when it ends.
- Browser storage: Playwright starts each test with fresh storage unless a test sets it on purpose (the allergy reload test).

## Test data

- **v1 database fixture:** `test/u5-foundation/fixtures/v1-schema.sql` holds v1's tables as signed off and a small set of v1 visits, orders and lines. The upgrade tests build a v1 database from it, open it with v2 and compare every bill with v1's.
- **Optional real copy:** when `data-v1/checkpoint-u4.db` exists, one upgrade test copies it under `test-results/` and opens the copy; the original is never opened for writing.
- **Menu:** v1's seed plus the dish facts, options and special dishes in `server/components/menu/dishFacts.ts`.
- **Browser tests** set up state through the screens or the test hooks, never by editing the database.

## Assumptions & Open Questions

None.
