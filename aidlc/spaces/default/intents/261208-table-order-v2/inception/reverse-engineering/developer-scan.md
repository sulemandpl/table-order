# Developer Code Scan: table-order (v1, as signed off)

Scan of the project-root repo `table-order` at commit `53854d7f38bc8ae0bc3f34913d621ed0bdf13d8d`, full breadth, Standard depth, for the piece of work "Table Order v2". The scan only read the code: no test, build or program of the project was run.

## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - `package.json`, `package-lock.json` (locked versions only), `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `.gitignore` (the app's own part)
  - `scripts/` (build-if-needed.mjs, start.mjs, e2e-server.mjs)
  - `server/` (main.ts, server.ts, config.ts, app.ts, context.ts, db.ts, errors.ts, validation.ts, testHooks.ts)
  - `server/components/` (tables, menu, ordering, live-updates, billing: every file)
  - `client/index.html`, `client/src/main.tsx`, `client/src/App.tsx`
  - `client/src/api/`, `client/src/cart/`, `client/src/live/`, `client/src/shell/` (every file)
  - `client/src/screens/diner/parts/` (cartView.ts, format.ts, menuView.ts, ordersView.ts, placeOrder.ts), `client/src/screens/diner/MenuScreen.tsx`
  - `client/src/screens/staff/board/` (boardState.ts, moves.ts, format.ts, OrderTicket.tsx), `client/src/screens/staff/bill/billView.ts`, the first 100 lines of `client/src/screens/staff/KitchenBoardScreen.tsx`
  - `client/src/styles/tokens.css` (tokens block), `test/helpers/server.ts`, `e2e/u1-walking-skeleton/helpers.ts`, the header of `e2e/u2-diner-screens/mockup-match.spec.ts` and `test/u1-walking-skeleton/api.test.ts`
- **Skimmed only**:
  - `client/src/screens/diner/` (CartScreen.tsx, MyOrdersScreen.tsx, the `*.css` files and the `parts/*.tsx` components): imports, API calls and React keys only
  - `client/src/screens/staff/` (TableBillScreen.tsx, the `*.css` files, `bill/*.tsx`, `bill/closeTable.ts`, `board/AvailabilityPanel.tsx`, `board/AvailabilityRow.tsx`, `board/availability.ts`, `board/CountChips.tsx`, `board/TableCard.tsx`, `board/Toast.tsx`): imports, API calls and React keys only
  - `test/` (22 test files): file names, sizes, test counts and framework imports
  - `e2e/` (19 spec files and 4 helper files): file names, sizes, test counts and the shared helpers
- **Left out**:
  - `node_modules/` (dependencies; ignored by `.gitignore`)
  - `dist/` (build output; ignored)
  - `coverage/` (coverage output; ignored)
  - `test-results/` (test output; ignored)
  - `data/` (the SQLite database; ignored)
  - `data-v1/` (copies of SQLite databases `*.db`, `*.db-wal`, `*.db-shm`; ignored by the `*.db*` patterns)
  - `.claude/`, `.aidlc/`, `aidlc/` and AI-DLC's marked block of `.gitignore` (AI-DLC's own install and workspace)
  - `aidlc-dashboard/` (the workshop dashboard, not the app), `ideas/`, `V2 Scope/` (excluded by the brief)

### Packages Found
- `table-order` (root, single package) — web application (Node.js server plus React single-page app) — TypeScript — diners order from their table; staff run the kitchen board, mark items sold out, see a table's bill and close the table
- `server/` — Express API, SQLite storage and Server-Sent Events, run by `tsx` straight from TypeScript (no server compile step)
- `client/` — React 18 single-page app built by Vite into `dist/`, which the server serves
- `test/` — Vitest unit and integration tests (Supertest for HTTP)
- `e2e/` — Playwright browser tests, including one mockup-match spec per v1 Unit
- `scripts/` — Node ESM launchers: build the screens when stale, start the app, start the app for browser tests

### Build System
- **Type**: npm (single package, ESM, `"type": "module"`), Node `>=22.13` (needs `node:sqlite`); Vite 6 for the client; `tsx` runs the server; TypeScript `noEmit` (type information only)
- **Config Files**: `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`
- **Build Dependencies**: `npm start` → `scripts/start.mjs` → `scripts/build-if-needed.mjs` (runs `vite build` when `dist/index.html` is older than `client/` or `vite.config.ts`) → `tsx server/main.ts`. `npm run test:e2e` → Playwright `webServer` → `scripts/e2e-server.mjs` (fresh DB file, build if needed, `ENABLE_TEST_HOOKS=1`, `PORT=E2E_PORT`). `npm test` → `vitest run --coverage`.

### APIs Discovered
- REST/JSON — `server/components/*/index.ts`, mounted under `/api` — 13 routes (tables 3, menu 2, ordering 5, billing 2, live-updates 1 SSE)
- Server-Sent Events — `GET /api/events` (`server/components/live-updates/`) — 5 event types plus 2 control events (`stream.hello`, `stream.reload`)
- Test-only REST — `server/testHooks.ts`, `/api/test/*` — 2 routes, mounted only with `ENABLE_TEST_HOOKS=1`, loopback only
- Screen routes — `server/app.ts` `SCREEN_ROUTES` — 5 page routes plus `/` → `/staff`, all serving `dist/index.html`
- Internal service API — `server/context.ts` `Services` — `tables` (6 functions), `menu` (2), `ordering` (1), `liveUpdates` (1 plus 2 platform-only), `billing` (2)

### Frameworks & Libraries
- express — 4.22.3 (range ^4.21.2) — HTTP server and routing
- react / react-dom — 18.3.1 — screens
- react-router-dom — 6.30.6 — client routing
- node:sqlite (Node built-in, `DatabaseSync`) — Node >=22.13 (machine has 24.21.0) — storage
- vite — 6.4.6, @vitejs/plugin-react — 4.7.0 — client build
- tsx — 4.23.15 — runs the server's TypeScript
- typescript — 5.9.3 — type checking only (`noEmit`)
- vitest — 3.2.7, @vitest/coverage-v8 — 3.2.7 — unit/integration tests and coverage
- supertest — 7.3.2 — HTTP tests against the in-process app
- @playwright/test — 1.65.2 — browser tests (Chromium by default; Chrome and WebKit via `E2E_BROWSERS`)

### Test Coverage
- **Test Directories**: `test/u1-walking-skeleton/`, `test/u2-diner-screens/`, `test/u3-kitchen-board/`, `test/u4-bill-and-close/`, `test/helpers/`; `e2e/u1-walking-skeleton/`, `e2e/u2-diner-screens/`, `e2e/u3-kitchen-board/`, `e2e/u4-bill-and-close/`
- **Test Frameworks**: Vitest (about 205 `it`/`test` cases in 22 files), Supertest, Playwright (about 73 tests in 19 specs, 4 of them mockup-match specs)
- **Coverage Config**: present: `vitest.config.ts`, v8 provider, `include: server/**/*.ts, client/src/**/*.ts` (`.tsx` is not measured), `thresholds.lines: 80`, `json-summary` to `coverage/`; results to `test-results/unit.json` and `test-results/e2e.json`

### Code Quality Indicators
- **Linting**: none configured: no ESLint or Prettier config or dependency; one `eslint-disable-next-line react-hooks/exhaustive-deps` comment in `client/src/live/useLiveEvents.ts:21` refers to a linter that is not installed. `tsconfig.json` has `strict: true`.
- **CI/CD**: none: no pipeline files (`.github/`, etc.); the project rule runs `npm test && npm run test:e2e` by hand at each Unit checkpoint
- **Documentation**: no README; every source file opens with a one- or two-line comment naming its purpose and the business rules (BR…) and contracts (C1 to C7) it implements; doc comments on most exported functions are clear and specific

### Technical Debt Signals
- No TODO, FIXME or HACK markers; no `ts-ignore`.
- No schema migration mechanism: `createTables` uses `CREATE TABLE IF NOT EXISTS` only, and `app_meta.schemaVersion` is written as `'1'` once and never read (`server/app.ts:14,73`). New columns on existing tables will not appear in an existing database without new code.
- Run-once seeding keyed per component (`seeded<Name>` in `app_meta`, `server/app.ts:74-82`): new seed data for an existing component (for example options or allergens for the 12 existing dishes) will never run on an existing database.
- `order_lines` has `UNIQUE (order_number, menu_item_id)` (`server/components/ordering/repository.ts:41`) and `readLines` refuses a repeated `itemId` (`server/components/ordering/service.ts:52`); SQLite cannot drop a constraint without rebuilding the table.
- `orders.status` has a `CHECK` on the 4 statuses and `tables.id` a `CHECK (id BETWEEN 1 AND 10)` (`ordering/repository.ts:28`, `tables/index.ts:12`): new statuses or tables need a table rebuild.
- Only the last status time is kept (`orders.status_changed_at`); there is no status history.
- No authentication or authorisation anywhere; every staff route and the staff stream are open to anyone on the network.
- The `Order` type is declared four times (`server/context.ts`, `client/src/screens/diner/parts/ordersView.ts`, `client/src/screens/staff/board/boardState.ts`, `client/src/screens/staff/bill/billView.ts`) and `OrderStatus` five times; no shared client/server types package.
- `menu.closeVisit` duplicates `tables.closeVisit` (`server/components/menu/index.ts:32`, kept for a contract listing).
- Express 4 does not catch rejected promises from `async` handlers; every v1 handler is synchronous, so this holds only while handlers stay synchronous.
- `e2e/u1-walking-skeleton/helpers.ts:63-74` `mockupsDir()` returns the first intent folder under `aidlc/spaces/*/intents/` that has `inception/refined-mockups/mockups/menu.html`; it depends on directory listing order once v2 also has refined mockups.

## Handoff Summary
- **Intent-relevant finding**: v1's data model and client state assume one line per dish per order and an immutable order once placed: `order_lines UNIQUE (order_number, menu_item_id)` (`server/components/ordering/repository.ts:41`), the duplicate-item refusal in `readLines` (`server/components/ordering/service.ts:52`), the cart keyed by `itemId` (`client/src/cart/cartStore.ts:128-150`), and React list keys `line.itemId` (`client/src/screens/staff/board/OrderTicket.tsx:52`, `client/src/screens/diner/parts/orderParts.tsx:61`, `client/src/screens/diner/CartScreen.tsx:189`). Changes C2 (same dish twice with different options) and C4 (swap a dish on a placed order) need a line identity of their own and, for the constraint, a table rebuild that the "add tables or columns only" rule does not allow without a decision.
- **Risks / follow-up**:
  - No auth exists; Staff PIN (C5) must guard the 5 staff-only routes (`GET /api/board`, `POST /api/orders/:number/status`, `PUT /api/menu/items/:itemId/availability`, `GET /api/tables/:tableId/bill`, `POST /api/tables/:tableId/close`) plus `GET /api/events?scope=staff`, which `EventSource` cannot send headers to (cookie or query token needed).
  - The client subscribes only to the 5 v1 event names in `LIVE_EVENT_TYPES` (`client/src/live/liveClient.ts:4-10`); any new event type (order updated, waiter call, special, rating) is silently dropped until added there.
  - Status changes keep only `status_changed_at`; F3 (average time to Completed) can use `placed_at` and the Completed time, but no per-step history exists, and the board's clock ticks every 30 s (`KitchenBoardScreen.tsx:19`).
  - The new look (C1) will make the u1/u2 mockup-match specs and many u2 browser assertions out of date; those specs read v1's mockups through `mockupsDir()`.
  - No migration runner, no linter, no CI, no README.
