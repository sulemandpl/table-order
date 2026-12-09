# Code Structure: table-order

## Layout

```
table-order/
  package.json, package-lock.json      npm, ESM, Node >=22.13
  tsconfig.json                        strict, noEmit, Bundler resolution, react-jsx
  vite.config.ts                       client/ -> dist/, /api proxy for `npx vite`
  vitest.config.ts                     test/**/*.test.ts, v8 coverage, 80% lines
  playwright.config.ts                 e2e/, E2E_PORT, E2E_DB_FILE, E2E_BROWSERS
  scripts/                             start.mjs, e2e-server.mjs, build-if-needed.mjs
  server/                              Express + node:sqlite + SSE (run by tsx)
    main.ts  server.ts  config.ts  app.ts  context.ts  db.ts  errors.ts  validation.ts  testHooks.ts
    components/
      tables/       index.ts
      menu/         index.ts  repository.ts  seed.ts
      ordering/     index.ts  repository.ts  service.ts
      live-updates/ index.ts  events.ts  hub.ts
      billing/      index.ts  service.ts
  client/
    index.html
    src/
      main.tsx  App.tsx
      api/client.ts
      cart/cartStore.ts
      live/liveClient.ts  live/useLiveEvents.ts
      shell/DinerShell.tsx  StaffShell.tsx  ShellContext.tsx  shell.css
      styles/tokens.css
      screens/diner/   MenuScreen.tsx  CartScreen.tsx  MyOrdersScreen.tsx  (+ .css)
                       parts/ cartView.ts menuView.ts ordersView.ts placeOrder.ts format.ts
                              cartParts.tsx menuParts.tsx orderParts.tsx common.tsx useMenu.tsx
      screens/staff/   KitchenBoardScreen.tsx  TableBillScreen.tsx  (+ .css)
                       board/ boardState.ts moves.ts availability.ts format.ts
                              AvailabilityPanel.tsx AvailabilityRow.tsx CountChips.tsx OrderTicket.tsx TableCard.tsx Toast.tsx
                       bill/  billView.ts closeTable.ts ConfirmDialog.tsx Notice.tsx OrderCard.tsx StillOpenBox.tsx TotalCard.tsx
  test/        helpers/server.ts, u1-walking-skeleton/ (11 tests + fixtures), u2-diner-screens/ (4 + fixtures),
               u3-kitchen-board/ (3 + fixtures), u4-bill-and-close/ (4 + fixtures)
  e2e/         u1-walking-skeleton/ (4 specs + helpers), u2-diner-screens/ (4 + helpers),
               u3-kitchen-board/ (6 + helpers), u4-bill-and-close/ (5 + helpers)
```

Generated or local folders not part of the source: `node_modules/`, `dist/`, `coverage/`, `test-results/`, `data/`, `data-v1/` (all git-ignored).

## Organisation by v1 Unit

The code was built in four Units, and folder and test names follow them:

| Unit | Owns |
|---|---|
| U1 `u1-walking-skeleton` | the whole `server/` platform and the tables, menu, ordering and live-updates components; `client/src/api`, `cart`, `live`, `shell`, `styles`, `App.tsx`; `scripts/`; `test/helpers`; the configs |
| U2 `u2-diner-screens` | `client/src/screens/diner/` |
| U3 `u3-kitchen-board` | `client/src/screens/staff/KitchenBoardScreen.*`, `screens/staff/board/` |
| U4 `u4-bill-and-close` | `server/components/billing/`, `client/src/screens/staff/TableBillScreen.*`, `screens/staff/bill/`; the Cart badge fix in `DinerShell.tsx` |

Source comments cite the v1 business rules (`BR…`), workflows (`W…`) and contracts (`C1` menu, `C2` tables, `C3` ordering, `C4` live events, `C5` server module contract, `C6` client contract, `C7` billing). The contracts themselves are in the v1 record (`aidlc/spaces/default/intents/261205-table-order-app/`), not in the code.

## File classification

| Category | Files |
|---|---|
| Configuration | `server/config.ts`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `tsconfig.json`, `package.json` |
| Platform / middleware | `server/app.ts` (component loader, JSON body limit, 404, error handler, screen routes), `server/server.ts`, `server/main.ts`, `server/testHooks.ts` |
| Model / contract types | `server/context.ts` (`Order`, `MenuItem`, `Table`, `LiveEvent`, `Services`, `ServerComponentModule`), `server/errors.ts` (`ErrorCode`, `AppError`) |
| Repository / DAO | `server/db.ts` (`Database`, `Tx`), `menu/repository.ts`, `ordering/repository.ts`, `live-updates/events.ts`, the storage functions in `tables/index.ts` |
| Service / use case | `ordering/service.ts`, `billing/service.ts`, `menu/index.ts` `setAvailability`, `live-updates/hub.ts` |
| Controller / handler | the `router(ctx)` of each component `index.ts` |
| Utility / validation | `server/validation.ts`, `client/src/screens/*/format.ts` |
| Migration / seed | `menu/seed.ts`, `seedTables` in `tables/index.ts`; DDL in each `createTables` (no migration files) |
| Client state and rules (pure) | `cart/cartStore.ts`, `live/liveClient.ts`, `parts/*View.ts`, `parts/placeOrder.ts`, `board/boardState.ts`, `board/moves.ts`, `board/availability.ts`, `bill/billView.ts`, `bill/closeTable.ts` |
| UI components | `shell/*.tsx`, `screens/**/*.tsx` |
| Static / styles | `client/index.html`, `styles/tokens.css`, `shell/shell.css`, `screens/**/*.css` |
| Test | `test/**`, `e2e/**` |
| Build scripts | `scripts/*.mjs` |

## Code patterns

- **Component module contract** (`ServerComponentModule`): storage, seed, services, router in one folder; services built before routers; services take the caller's `Tx`.
- **Transaction-scoped work**: every route handler opens exactly one `withReadTransaction` or `withWriteTransaction` and calls pure-ish service functions with the `Tx`; events are published inside and broadcast after commit.
- **Validation at the boundary**: `parseTableId`, `parseOrderNumber`, per-route body readers (`readKey`, `readLines`, `readVisitId`, `readCloseBody`); refusals are `AppError` with a stable `code`.
- **Compare-and-set** for concurrent status changes and the sold-out mark.
- **Pure view functions plus thin React components** on the client: `buildCartView`, `statusView`, `applyOrderEvent`, `buildBoard`, `applyEvent`, `buildBillView`, each unit-tested.
- **Shell slots**: `HeaderSlot name="actions" | "below" | "dock"` portals screen controls into the shell; `useShellEvents` shares the shell's single stream with the screen.
- **External store hook**: `useCart` with `useSyncExternalStore` over a `CartStore` that persists to `localStorage` (memory fallback).
- **Stable test ids**: components carry `data-testid` attributes that the Playwright specs use (for example `tab-cart`, `ticket-<n>`, `move-<n>`, `cart-count`).
- **Naming**: camelCase for code, kebab-case folders, SQL in snake_case, cents as integers (`priceCents`, `subtotalCents`).

## Size

About 13,400 lines of hand-written source, configs and tests: server about 1,800, client about 5,200, unit/integration tests about 3,000, browser tests about 3,100, configs and scripts about 260 (counted with `wc -l` over tracked files). The largest files are `e2e/u2-diner-screens/mockup-match.spec.ts` (374), `client/src/shell/DinerShell.tsx` (333), `client/src/styles/tokens.css` (273); no source file exceeds 400 lines.
