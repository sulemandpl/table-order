# Unit Test Instructions: U9 `u9-ratings-and-sales`

## Test framework

- **Unit and integration tests:** Vitest 3, as set up by v1 (`vitest.config.ts`, Node environment, files `test/**/*.test.ts`). Server tests use a temporary SQLite file per test file; client logic is tested as plain `.ts` modules.
- **Browser tests:** Playwright (`playwright.config.ts`, Chromium by default). The test server runs as in v1 and U5; U9 adds no test-only route.

No configuration changes in this Unit.

## How to run this Unit's tests

Unit and integration tests only (no coverage threshold applies to a Unit-scoped run):

```
npx vitest run test/u9-ratings-and-sales
```

Browser tests, with Bolt 9's own port and database file:

```
E2E_PORT=7100 E2E_DB_FILE=test-results/e2e-db/u9.db npx playwright test e2e/u9-ratings-and-sales
```

On PowerShell: `$env:E2E_PORT='7100'; $env:E2E_DB_FILE='test-results/e2e-db/u9.db'; npx playwright test e2e/u9-ratings-and-sales`.

Both commands run before the first test is written (they find no tests yet and exit cleanly once the folders exist).

## Expected coverage targets

- The project-wide floor is 80% line coverage (`vitest.config.ts`), measured by Build and Test on the full suite with `npm test`. This Unit's command does not judge it, and the threshold is never lowered.
- U9's server files under `server/components/ratings/`, `server/components/sales-report/`, `server/components/tables/closedVisits.ts` and `server/components/billing/visitBill.ts`, and its client logic modules (`phoneId.ts`, `ratingCard.ts`, `salesView.ts`), are each expected to be covered at 90% or more.

## Tests per component

| Component | File | Tests |
|---|---|---|
| Data model and repository | `test/u9-ratings-and-sales/ratings-repo.test.ts` | 9 |
| Closed visits (Tables C14) | `test/u9-ratings-and-sales/closed-visits.test.ts` | 6 |
| Visit bill (Billing C14) | `test/u9-ratings-and-sales/visit-bill.test.ts` | 5 |
| Local days and clock | `test/u9-ratings-and-sales/local-day.test.ts` | 6 |
| Ranking | `test/u9-ratings-and-sales/ranking.test.ts` | 7 |
| Sales figures | `test/u9-ratings-and-sales/sales-figures.test.ts` | 8 |
| Rating card | `test/u9-ratings-and-sales/rating-card.test.ts` | 5 |
| Sales view | `test/u9-ratings-and-sales/sales-view.test.ts` | 5 |
| Ratings API (integration) | `test/u9-ratings-and-sales/ratings-api.test.ts` | about 12 |
| Sales API (integration) | `test/u9-ratings-and-sales/sales-api.test.ts` | about 10 |

## Mocking and stubbing

- No mocks of U5's server: integration tests start the real app with `test/helpers/server.ts` and sign in with `test/helpers/staff.ts`. Orders are placed, completed and tables closed through the real API.
- Time: Ratings and SalesReport read `now()` from `server/components/sales-report/localDay.ts`; tests move it with `setClockForTests`, which works only under `NODE_ENV=test`. Visits on earlier days are seeded straight into the test database with known `opened_at` and `closed_at`, never in the app's own database.
- Daylight-saving days are tested by giving `localDay.ts` a time zone through `process.env.TZ` in that test file only.
- The browser's crypto and storage are stubbed in `rating-card.test.ts` to check the phone id and the "this page only" case.

## Test data

- U5's seed menu loads in every fresh test database; tests use its Mains and Drinks.
- Each test makes its own orders on its own tables; browser tests use tables 4, 6 and 8 and their own database file, so they never share data with other Bolts.
