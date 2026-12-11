# Unit Test Instructions: U7 `u7-kitchen-extras`

## Test framework

- **Unit and integration tests:** Vitest 3, as set up by v1 (`vitest.config.ts`, Node environment, files `test/**/*.test.ts`). Client logic is tested as plain `.ts` modules; no browser is needed.
- **Browser tests:** Playwright (`playwright.config.ts`, Chromium by default; `E2E_BROWSERS=chromium,webkit` for the chime spec's Safari check). The test server is started by the config with test hooks on and a random staff PIN in `STAFF_PIN`.

No configuration changes in this Unit.

## How to run this Unit's tests

Unit and integration tests only (no coverage threshold applies to a Unit-scoped run):

```
npx vitest run test/u7-kitchen-extras
```

Browser tests, with Bolt 7's own port and database file:

```
E2E_PORT=5100 E2E_DB_FILE=test-results/e2e-db/u7.db npx playwright test e2e/u7-kitchen-extras
```

On PowerShell: `$env:E2E_PORT='5100'; $env:E2E_DB_FILE='test-results/e2e-db/u7.db'; npx playwright test e2e/u7-kitchen-extras`.

Both commands run before the first test is written (they find no tests yet and exit cleanly once the folders exist).

## Expected coverage targets

- The project-wide floor is 80% line coverage (`vitest.config.ts`), measured by Build and Test on the full suite with `npm test`. This Unit's command above does not judge it, and the threshold is never lowered.
- U7's own logic modules (`waitView.ts`, `arrivals.ts`, `chimeSetting.ts`, `boardCalls.ts`, `callsApi.ts`, `boardExtras.ts`) are each expected to be covered at 90% or more by their tests.

## Tests per component

| Component | File | Tests |
|---|---|---|
| Wait view | `test/u7-kitchen-extras/wait-view.test.ts` | 8 |
| Arrivals | `test/u7-kitchen-extras/arrivals.test.ts` | 7 |
| Chime setting | `test/u7-kitchen-extras/chime-setting.test.ts` | 6 |
| Board calls | `test/u7-kitchen-extras/board-calls.test.ts` | 8 |
| Calls API (integration) | `test/u7-kitchen-extras/calls-api.test.ts` | 3 |

## Mocking and stubbing

- No mocks of U5's server: integration tests start the real app with `test/helpers/server.ts` on a temporary database and sign in with `test/helpers/staff.ts`.
- Time is passed into the wait view, arrivals and the calls store as a parameter, so unit tests use fixed numbers. The calls store's reads are given a small fake reader in unit tests; browser storage is a plain in-memory stand-in that can be made to refuse.
- Browser tests use Playwright's `page.clock` to age tickets, and `page.emulateMedia({ reducedMotion: 'reduce' })` for the reduced-motion checks. The tone itself is not checked.

## Test data

- U5's seed menu loads in every fresh test database. Orders and calls are made through the real diner pages in the browser, and through the real API in integration tests.
- Browser tests use tables 5 and 6 and their own database file, so they never share data with other Bolts.
