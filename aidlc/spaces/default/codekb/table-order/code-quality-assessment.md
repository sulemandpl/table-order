# Code Quality Assessment: table-order (v1)

Assessment from reading the code at commit `53854d7`. No test, build or program was run for this assessment, so pass/fail and coverage numbers are not stated here.

## Summary

| Area | Rating | Evidence |
|---|---|---|
| Naming clarity | good | domain words throughout (`getOrOpenVisit`, `compareAndSetStatus`, `ordersStillOpen`); every file opens with a purpose comment citing its rules |
| Function size | good | most functions are short; the largest units are React screens (`DinerShell.tsx` 333 lines, `KitchenBoardScreen.tsx` 242); no file over 400 lines |
| Error handling | good | one error shape; validation at every boundary; rollback on failure; after-commit listeners cannot fail a committed write; client turns every answer into a specific notice; failures are logged, none swallowed |
| Test presence | good | every server rule and every client pure module has tests; every Unit has browser tests and a mockup-match spec |
| Duplication | fair | `Order` / `OrderStatus` declared four to five times; two `timeAgo` functions with different wording (diner `format.ts`, board `format.ts`); two `money` wrappers |
| Dead code | good | no commented-out blocks; one oddity: `menu.closeVisit` duplicates `tables.closeVisit` |

## Tests

- **Unit and integration** (Vitest): 22 files, about 205 cases, under `test/u1-*` to `test/u4-*`. Server tests start a real app on its own database file (`test/helpers/server.ts`), use Supertest, and cover the documented races (`test/u1-walking-skeleton/api.test.ts:96-125`: a double placement with one key, a cancel against a move, two moves at once, a close against a placement).
- **Browser** (Playwright): 19 specs, about 73 tests, under `e2e/u1-*` to `e2e/u4-*`, including 4 mockup-match specs and a keyboard-only journey. One worker, no retries, 30 s per test, Chromium by default.
- **Coverage**: v8, `lines: 80` floor in `vitest.config.ts`. Only `server/**/*.ts` and `client/src/**/*.ts` are measured; `.tsx` components are left out, so React screens are covered only by the browser tests.
- **Regression tests** carry "regression:" names per the project rules, in 6 browser specs and 2 unit test files (for example the Cart badge fix, `e2e/u4-bill-and-close/cart-badge.spec.ts`).

## Linting, formatting, CI and documentation

- **Linting**: none. No ESLint, Prettier or other config, and no such dependency. `client/src/live/useLiveEvents.ts:21` carries an `eslint-disable-next-line react-hooks/exhaustive-deps` comment for a linter that is not installed. Type checking relies on `strict` TypeScript, but no script runs `tsc` (tsx and Vite strip types without checking).
- **Formatting**: consistent (2-space, single quotes, trailing commas) but not enforced by a tool.
- **CI/CD**: none. The project rule is to run `npm test && npm run test:e2e` by hand at each Unit checkpoint.
- **Documentation**: no README or run instructions in the repo; the run instructions, contracts (C1 to C7) and business rules live in the AI-DLC record of v1. In-code comments are clear and specific.

## Technical debt

| Debt | Where | Effect |
|---|---|---|
| No migration mechanism | `server/app.ts:64-84`; each `createTables` | `CREATE TABLE IF NOT EXISTS` never adds a column to an existing table; `schemaVersion` is written once and never read |
| Run-once seeds per component | `server/app.ts:74-82` (`seeded<Name>` in `app_meta`) | new seed data for an existing component never reaches an existing database |
| One line per dish per order | `ordering/repository.ts:41`, `ordering/service.ts:52`, `cartStore.ts:128-150` | blocks repeated dishes with different options |
| Fixed status set in a `CHECK` | `ordering/repository.ts:28` | a new status needs a table rebuild |
| Fixed table count in a `CHECK` and a constant | `tables/index.ts:12`, `validation.ts:4` | more tables need a rebuild |
| Only the last status time | `orders.status_changed_at` | no time-in-status history |
| No authentication | every staff route and `?scope=staff` stream | anyone on the network can move orders, mark dishes sold out and close tables |
| Duplicated client copies of server types | see `dependencies.md` | shape changes must be made in 4 to 5 places |
| Closed list of client event names | `live/liveClient.ts:4-10` | new server events are ignored by every screen until added |
| `mockupsDir()` picks the first intent folder with mockups | `e2e/u1-walking-skeleton/helpers.ts:63-74` | depends on folder listing order once v2 has its own refined mockups |
| `tsx` and `vite` needed at run time but listed as dev dependencies | `package.json` | a production-only install cannot start the app |

No TODO, FIXME or HACK markers; no hard-coded credentials or secrets; ports and the database file come from the environment.

## Risks for v2

Each v1 change in the approved scope (C1 to C7), what in v1 it collides with, and the risk.

1. **Database constraints that need a rebuild (C2, also any new status).** `order_lines UNIQUE (order_number, menu_item_id)` cannot be dropped in SQLite without recreating the table, and the project rule allows only new tables or new columns with defaults. Options: rebuild `order_lines` in a migration that copies every v1 row (data kept, but not "add only"), or keep `order_lines` for v1-shaped lines and add a new line table for optioned lines (two code paths for bills, tickets and reports). This needs a decision before Domain Design. A new order status (for example a "delayed" dish for Smart Order Recovery) hits the same wall on `orders.status`; a per-line or separate-table state avoids it.
2. **One-line-per-dish assumptions in code (C2).** `readLines` refuses a repeated `itemId` with "Each item may appear only once in an order"; `MAX_LINES = 12` counts "different items"; the cart merges by `itemId`; React keys use `line.itemId` on the ticket, My orders and the Cart, so two lines of the same dish would collide; `focusAfterRemoval` and `quantities` work by item id; `cartTotalCents` and `buildCartView` price a line from the menu only. Every one of these needs a line id and the line's own (optioned) price. The v1 test that asserts the duplicate refusal (`test/u1-walking-skeleton/ordering.test.ts:89`, `VALIDATION_FAILED` for `garden-soup` twice) becomes out of date and must be listed as "v1 tests changed".
3. **Placed orders are immutable (C4).** There is no route, service or event that changes a placed order's lines or subtotal; `order.placed` carries the whole order, and the board, My orders and the bill replace orders only on that event or a reload. A swap needs a new write path in one transaction (replace line, recompute subtotal, publish), a new event type added to `LIVE_EVENT_TYPES`, and reducers in `boardState.ts`, `ordersView.ts` and the bill screen. The bill total is computed from `subtotalCents`, so it follows automatically once the subtotal is right.
4. **Untimed status changes (C6, F3, F7).** Only `placed_at` and the latest `status_changed_at` are kept. Ticket timers can age from `placed_at`, and average order-to-Completed time works for Completed orders, but time spent in Preparing, or when a dish was marked delayed, is lost unless v2 adds a status-history table. The board re-renders its clock every 30 s (`TICK_MS`), so an amber/red change can lag up to 30 s.
5. **No auth anywhere (C5).** The PIN must guard `GET /api/board`, `POST /api/orders/:number/status`, `PUT /api/menu/items/:itemId/availability`, `GET /api/tables/:tableId/bill`, `POST /api/tables/:tableId/close` and the staff stream. `EventSource` cannot send an `Authorization` header, so the stream needs a cookie or a query token. v1's API tests, Playwright helpers (`moveOrder`, `setSoldOut`, `resetMenu`, `freeTable`) and the staff browser specs call these routes with no PIN; they must sign in first, which changes v1 tests.
6. **v1 browser tests that the new look makes out of date (C1).** `e2e/u1-walking-skeleton/mockup-match.spec.ts` and `e2e/u2-diner-screens/mockup-match.spec.ts` compare the screens with v1's mockups; `menu-cart.spec.ts`, `place-order.spec.ts`, `my-orders.spec.ts`, `cart-badge.spec.ts` and `keyboard-journey.spec.ts` assert v1 texts, roles and test ids. Keeping the `data-testid` values, headings and button words stable limits the damage; screens rebuilt on the design system need new v2 mockup-match specs, and the v1 ones need either updating (listed as "v1 tests changed") or pointing at v1's mockups explicitly. `mockupsDir()` should name v1's intent folder rather than take the first one found.
7. **Shared design tokens (C1).** `client/src/styles/tokens.css` is shared by the diner and staff screens, and the staff screens must keep v1's look. A design system that edits these tokens in place would restyle the kitchen board and bill; diner tokens need their own scope (for example a class on the diner shell or a separate file).
8. **Seeds for existing dishes (C3, F4, F5, F7).** Options, allergens and preparation times for the 12 existing dishes cannot go through `seedMenu`, because `seededMenu` is already set in every v1 database. A new component with its own seed key, or a versioned data step, is needed so v1 databases (including the copies in `data-v1/`) receive them.
9. **New live events ignored by default.** `LIVE_EVENT_TYPES` is a closed list and `boardState.applyEvent` / `applyOrderEvent` ignore unknown types. Every new event (order updated, waiter called, special dropped, order ready) must be added to the list and to the reducers, or screens silently miss it. Table-less events (`tableId: null`) reach every diner, which suits the chef's special.
10. **Additions on v1 screens (C7).** The ready banner, new-order alert, special and rating prompt add to `DinerShell.tsx`, `MyOrdersScreen.tsx`, `KitchenBoardScreen.tsx`, `MenuScreen.tsx` and the closed-table notice. These files hold most of v1's tested behaviour; additions should go through the shell slots (`HeaderSlot`, dock) and keep existing elements and test ids.
11. **Single connection, serialised writes.** All writes share one synchronous SQLite connection; new reports (F3) that scan all past visits inside a read transaction block writes while they run. Reports should be bounded (by day) and indexed (for example on `visits.closed_at`).
12. **Express 4 and async handlers.** If a v2 handler becomes `async` (for example hashing a PIN asynchronously), a rejected promise is not passed to the error handler in Express 4; wrap such handlers or keep them synchronous.
