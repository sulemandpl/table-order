# Unit Test Instructions: U8 `u8-order-recovery`

## Test framework

- **Unit and integration tests:** Vitest 3, as set up by v1 (`vitest.config.ts`, Node environment, files `test/**/*.test.ts`). Server tests use a temporary SQLite file per test file; client logic is tested as plain `.ts` modules.
- **Browser tests:** Playwright (`playwright.config.ts`, Chromium by default). The test server runs with `ENABLE_TEST_HOOKS=1`, so the recovery test clock route is available there and nowhere else.

No configuration changes in this Unit.

## How to run this Unit's tests

Unit and integration tests only (no coverage threshold applies to a Unit-scoped run):

```
npx vitest run test/u8-order-recovery
```

Browser tests, with Bolt 8's own port and database file:

```
E2E_PORT=6100 E2E_DB_FILE=test-results/e2e-db/u8.db npx playwright test e2e/u8-order-recovery
```

On PowerShell: `$env:E2E_PORT='6100'; $env:E2E_DB_FILE='test-results/e2e-db/u8.db'; npx playwright test e2e/u8-order-recovery`.

Both commands run before the first test is written (they find no tests yet and exit cleanly once the folders exist).

## Expected coverage targets

- The project-wide floor is 80% line coverage (`vitest.config.ts`), measured by Build and Test on the full suite with `npm test`. This Unit's command does not judge it, and the threshold is never lowered.
- U8's server files under `server/components/recovery/` and `server/components/menu/categoryItems.ts`, and its client logic modules (`lineWords.ts`, `tableOffers.ts`, `boardOffers.ts`), are each expected to be covered at 90% or more.

## Tests per component

| Component | File | Tests |
|---|---|---|
| Data model and repository | `test/u8-order-recovery/recovery-repo.test.ts` | 10 |
| Menu category read | `test/u8-order-recovery/category-items.test.ts` | 3 |
| Alternatives | `test/u8-order-recovery/alternatives.test.ts` | 8 |
| Offer states | `test/u8-order-recovery/offer-state.test.ts` | 8 |
| Phone offers | `test/u8-order-recovery/table-offers.test.ts` | 7 |
| Line words | `test/u8-order-recovery/line-words.test.ts` | 5 |
| Board offers | `test/u8-order-recovery/board-offers.test.ts` | 5 |
| Recovery API (integration) | `test/u8-order-recovery/recovery-api.test.ts` | about 20 |

## Mocking and stubbing

- No mocks of U5's server: integration tests start the real app with `test/helpers/server.ts` and sign in with `test/helpers/staff.ts`. Orders are placed through the real API.
- Time: the recovery part reads its own clock (`server/components/recovery/clock.ts`); tests move it with `setClockForTests` (unit and integration) or the test-only route (browser), then trigger a settle pass, instead of waiting 5 real minutes.
- Two answers at once are sent with `Promise.all` against the real server.

## Test data

- U5's seed menu loads in every fresh test database; tests use its Mains (for example Mushroom Risotto and its category) and Drinks.
- Each test makes its own orders on its own tables; browser tests use tables 3, 5 and 9 and their own database file, so they never share data with other Bolts.
