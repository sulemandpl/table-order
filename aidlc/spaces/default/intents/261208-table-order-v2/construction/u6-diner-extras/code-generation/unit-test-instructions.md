# Unit Test Instructions: U6 `u6-diner-extras`

## Test framework

- **Unit and integration tests:** Vitest 3, as set up by v1 (`vitest.config.ts`, Node environment, files `test/**/*.test.ts`). Client logic is tested as plain `.ts` modules; no browser is needed.
- **Browser tests:** Playwright (`playwright.config.ts`, Chromium by default). The test server is started by the config from `scripts/e2e-server.mjs` with test hooks on and a random staff PIN in `STAFF_PIN`.

No configuration changes in this Unit.

## How to run this Unit's tests

Unit and integration tests only (no coverage threshold applies to a Unit-scoped run):

```
npx vitest run test/u6-diner-extras
```

Browser tests, with Bolt 6's own port and database file:

```
E2E_PORT=4100 E2E_DB_FILE=test-results/e2e-db/u6.db npx playwright test e2e/u6-diner-extras
```

On PowerShell: `$env:E2E_PORT='4100'; $env:E2E_DB_FILE='test-results/e2e-db/u6.db'; npx playwright test e2e/u6-diner-extras`.

Both commands run before the first test is written (they find no tests yet and exit cleanly once the folders exist).

## Expected coverage targets

- The project-wide floor is 80% line coverage (`vitest.config.ts`), measured by Build and Test on the full suite with `npm test`. This Unit's command above does not judge it, and the threshold is never lowered.
- U6's own logic modules (`allergyMatch.ts`, `specialView.ts`, `launchDraft.ts`, `bannerStack.ts`, `cartLineState.ts`, `specialsApi.ts`) are each expected to be covered at 90% or more by their tests.

## Tests per component

| Component | File | Tests |
|---|---|---|
| Allergy matches and warning | `test/u6-diner-extras/allergy-match.test.ts` | 8 |
| Special view | `test/u6-diner-extras/special-view.test.ts` | 8 |
| Launch draft | `test/u6-diner-extras/launch-draft.test.ts` | 7 |
| Banner stack | `test/u6-diner-extras/banner-stack.test.ts` | 7 |
| Cart line state | `test/u6-diner-extras/cart-line-state.test.ts` | 6 |
| Specials API (integration) | `test/u6-diner-extras/specials-api.test.ts` | 6 |

## Mocking and stubbing

- No mocks of U5's server: integration tests start the real app with `test/helpers/server.ts` on a temporary database and sign in with `test/helpers/staff.ts`.
- Time is passed into the special view and the banner stack as a parameter, so tests use fixed numbers instead of fake timers. Browser tests use Playwright's `page.clock` to move the phone's clock.
- Every test makes its own data; no test depends on another's order.

## Test data

- U5's seed menu, with its special dishes, loads in every fresh test database.
- Allergy profiles are set through the real "My allergies" sheet in the browser, and passed in as plain values in unit tests.
- Browser tests use tables 5 and 6 and their own database file, so they never share data with other Bolts.
