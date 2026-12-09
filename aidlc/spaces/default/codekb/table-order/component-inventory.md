# Component Inventory: table-order (v1)

Each heading below is a component name. "v1 Unit" is the Unit that built it.

## Server platform

- **Files**: `server/main.ts`, `server/server.ts`, `server/config.ts`, `server/app.ts`, `server/context.ts`, `server/db.ts`, `server/errors.ts`, `server/validation.ts`
- **Responsibility**: reads `PORT`, `E2E_PORT`, `DB_FILE`, `ENABLE_TEST_HOOKS`; opens the SQLite file (WAL, foreign keys, 5 s busy timeout) and `app_meta`; loads every component folder; creates storage, seeds once, creates the stream id; mounts routers under `/api`; the 404 and error handlers; serves the screens; clean shutdown
- **Depends on**: express, node:sqlite, every component through `ServerComponentModule`
- **v1 Unit**: U1

## Tables component

- **Files**: `server/components/tables/index.ts`
- **Responsibility**: the 10 tables and their visits; open on first order, one open visit per table, close once; 3 GET routes
- **Storage**: `tables`, `visits`, index `visits_one_open_per_table`, trigger `visits_closed_at_never_changes`
- **Depends on**: Server platform
- **Used by**: Ordering component, Billing component, Menu component, Test hooks
- **v1 Unit**: U1

## Menu component

- **Files**: `server/components/menu/index.ts`, `repository.ts`, `seed.ts`
- **Responsibility**: categories and items, the run-once seed (4 categories, 12 dishes), the sold-out mark and its event
- **Storage**: `categories`, `items`
- **Depends on**: Server platform, Live-updates component (publish), Tables component (`closeVisit` pass-through)
- **Used by**: Ordering component (`getItems`)
- **v1 Unit**: U1

## Ordering component

- **Files**: `server/components/ordering/index.ts`, `repository.ts`, `service.ts`
- **Responsibility**: place (idempotent), list a table's orders, cancel (Pending only), move forward one step, the board
- **Storage**: `orders`, `order_lines`, index `orders_by_visit`
- **Depends on**: Tables component, Menu component, Live-updates component
- **Used by**: Billing component (`listVisitOrders`)
- **v1 Unit**: U1

## Live-updates component

- **Files**: `server/components/live-updates/index.ts`, `events.ts`, `hub.ts`
- **Responsibility**: `publish` in the caller's transaction, broadcast after commit, the SSE endpoint, replay and reload on reconnect, 15 s keep-alive, one-hour pruning every minute
- **Storage**: `events` (AUTOINCREMENT sequence), index `events_by_created_at`; `streamId` in `app_meta`
- **Depends on**: Server platform
- **Used by**: Menu component, Ordering component, Billing component, Test hooks
- **v1 Unit**: U1

## Billing component

- **Files**: `server/components/billing/index.ts`, `service.ts`
- **Responsibility**: the bill of a table's open visit (computed, never stored) and Close table with its refusals
- **Storage**: none of its own
- **Depends on**: Tables component, Ordering component, Live-updates component
- **v1 Unit**: U4

## Test hooks

- **Files**: `server/testHooks.ts`
- **Responsibility**: close a visit and drop all streams for browser tests; mounted only with `ENABLE_TEST_HOOKS=1`, server then bound to 127.0.0.1
- **Depends on**: Tables component, Live-updates component
- **v1 Unit**: U1

## API client

- **Files**: `client/src/api/client.ts`
- **Responsibility**: `fetch` with JSON, a 10 s timeout, `ApiError` from the error body, `formatUsd`; `setFetch` for tests
- **Used by**: every shell and screen
- **v1 Unit**: U1

## Cart store

- **Files**: `client/src/cart/cartStore.ts`
- **Responsibility**: the per-table cart in `localStorage` (memory fallback), lines keyed by `itemId` with quantity 1 to 20, the submission key (cart locked while set), the visit it was built in, the closed-table notice; `useCart` hook
- **Used by**: Diner shell, Menu screen, Cart screen
- **v1 Unit**: U1

## Live client

- **Files**: `client/src/live/liveClient.ts`, `client/src/live/useLiveEvents.ts`
- **Responsibility**: one `EventSource` per target, retry every 1 s, apply each sequence once, resume with `after` and `streamId`, report `connected / ready / reconnecting / reconnects`; listens only to the 5 names in `LIVE_EVENT_TYPES`
- **Used by**: Diner shell, Staff shell
- **v1 Unit**: U1

## Diner shell

- **Files**: `client/src/shell/DinerShell.tsx`, `client/src/shell/ShellContext.tsx`, `client/src/shell/shell.css`
- **Responsibility**: the table check, header with table badge or live chip, reconnecting banner, bottom tab bar (Menu, Cart with badge, My orders), dock slot above it, "This table was closed" reset, the shared stream for screens (`HeaderSlot`, `useShellEvents`)
- **Depends on**: API client, Cart store, Live client
- **v1 Unit**: U1 (badge count fixed in U4)

## Staff shell

- **Files**: `client/src/shell/StaffShell.tsx`
- **Responsibility**: the staff header ("Table Order · Staff"), live state, back link on the bill, table check on the bill route, the staff stream for screens
- **Depends on**: API client, Live client, `ShellContext.tsx`
- **v1 Unit**: U1

## Menu screen

- **Files**: `client/src/screens/diner/MenuScreen.tsx`, `MenuScreen.css`, `parts/menuView.ts`, `parts/menuParts.tsx`, `parts/useMenu.tsx`, `parts/common.tsx`, `parts/format.ts`
- **Responsibility**: categories with item cards, sticky category pills that follow the scroll, "+ Add" with its states, live sold-out marks, the "View cart" summary bar
- **Depends on**: Diner shell, Cart store, API client
- **v1 Unit**: U2

## Cart screen

- **Files**: `client/src/screens/diner/CartScreen.tsx`, `CartScreen.css`, `parts/cartView.ts`, `parts/cartParts.tsx`, `parts/placeOrder.ts`
- **Responsibility**: lines with steppers, sold-out lines left out of the total, Place order with idempotent retry, every refusal turned into a notice, the placed panel
- **Depends on**: Diner shell, Cart store, API client, Menu screen's `useMenu`
- **v1 Unit**: U2

## My orders screen

- **Files**: `client/src/screens/diner/MyOrdersScreen.tsx`, `MyOrdersScreen.css`, `parts/ordersView.ts`, `parts/orderParts.tsx`
- **Responsibility**: the visit's orders newest first with status chip and 3-step progress, live updates merged safely with reloads, Cancel while Pending
- **Depends on**: Diner shell, API client
- **v1 Unit**: U2

## Kitchen board screen

- **Files**: `client/src/screens/staff/KitchenBoardScreen.tsx`, `KitchenBoardScreen.css`, `board/boardState.ts`, `board/moves.ts`, `board/format.ts`, `board/TableCard.tsx`, `board/OrderTicket.tsx`, `board/CountChips.tsx`, `board/Toast.tsx`
- **Responsibility**: 10 table cards with tickets newest first, "New" marks, Pending/Preparing counts, one forward move per ticket with conflict toasts, live updates with queued events during loads, a 30 s clock for "N min ago"
- **Depends on**: Staff shell, API client
- **v1 Unit**: U3

## Availability panel

- **Files**: `client/src/screens/staff/board/AvailabilityPanel.tsx`, `AvailabilityRow.tsx`, `availability.ts`
- **Responsibility**: the sold-out switches for every dish on the kitchen board
- **Depends on**: Staff shell, API client
- **v1 Unit**: U3

## Table bill screen

- **Files**: `client/src/screens/staff/TableBillScreen.tsx`, `TableBillScreen.css`, `bill/billView.ts`, `bill/closeTable.ts`, `bill/ConfirmDialog.tsx`, `bill/Notice.tsx`, `bill/OrderCard.tsx`, `bill/StillOpenBox.tsx`, `bill/TotalCard.tsx`
- **Responsibility**: the bill's four states, the still-open list, Close table with a confirm dialog and refusal notices
- **Depends on**: Staff shell, API client, Billing component (over HTTP)
- **v1 Unit**: U4

## Design tokens

- **Files**: `client/src/styles/tokens.css`
- **Responsibility**: colours, status colours, radii, spacing, shadows, frost, font, easing, and shared classes (buttons, chips, cards, skip link, `sr-only`); copied from v1's refined mockups; shared by diner and staff screens
- **v1 Unit**: U1

## Build and start scripts

- **Files**: `scripts/build-if-needed.mjs`, `scripts/start.mjs`, `scripts/e2e-server.mjs`, `vite.config.ts`
- **Responsibility**: build the screens only when stale, start the server through `tsx`, start a fresh-database server for browser tests
- **v1 Unit**: U1

## Unit and integration tests

- **Files**: `test/helpers/server.ts`, `test/u1-walking-skeleton/`, `test/u2-diner-screens/`, `test/u3-kitchen-board/`, `test/u4-bill-and-close/`, `vitest.config.ts`
- **Responsibility**: about 205 Vitest cases in 22 files: platform, DB, every API contract and race (Supertest), stream replay, cart store, live client, and every pure view/rule module
- **v1 Unit**: each Unit its own folder

## Browser tests

- **Files**: `e2e/u1-walking-skeleton/`, `e2e/u2-diner-screens/`, `e2e/u3-kitchen-board/`, `e2e/u4-bill-and-close/`, `playwright.config.ts`
- **Responsibility**: about 73 Playwright tests in 19 specs, including one mockup-match spec per Unit (screenshots to `test-results/mockup-match/<unit>/`) and a keyboard-only journey
- **v1 Unit**: each Unit its own folder
