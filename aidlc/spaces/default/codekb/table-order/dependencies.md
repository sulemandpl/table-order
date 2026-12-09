# Dependencies: table-order

## External runtime dependencies (`dependencies`)

| Package | Locked | Used in | Notes |
|---|---|---|---|
| express | 4.22.3 | `server/app.ts`, every component `index.ts`, `server/testHooks.ts` | Express 4 catches errors thrown synchronously in a handler but not rejected promises; every v1 handler is synchronous |
| react | 18.3.1 | `client/src/**` | |
| react-dom | 18.3.1 | `client/src/main.tsx`, `shell/ShellContext.tsx` (`createPortal`) | |
| react-router-dom | 6.30.6 | `App.tsx`, shells, screens (`Link`, `useParams`, `useNavigate`) | |

Node built-ins used: `node:sqlite`, `node:crypto` (`randomUUID`), `node:fs`, `node:path`, `node:url`, `node:http`, `node:net`, `node:child_process` (scripts).

## External development dependencies (`devDependencies`)

| Package | Locked | Purpose |
|---|---|---|
| @playwright/test | 1.65.2 | browser tests |
| @types/express, @types/node, @types/react, @types/react-dom, @types/supertest | see `technology-stack.md` | types |
| @vitejs/plugin-react | 4.7.0 | JSX for Vite |
| @vitest/coverage-v8 | 3.2.7 | coverage |
| supertest | 7.3.2 | HTTP tests |
| tsx | 4.23.15 | runs the server (also needed at run time by `npm start`, though listed as a dev dependency) |
| typescript | 5.9.3 | types only |
| vite | 6.4.6 | client build (also run by `npm start` through `build-if-needed.mjs`) |
| vitest | 3.2.7 | tests |

No external service, API key, or network dependency at run time. Every package is on a current major line; express 4 has a newer major (5) that v1 does not use.

## Internal dependencies: server

Adjacency list (who imports or calls whom):

```
server/main.ts                    -> config.ts, server.ts
server/server.ts                  -> app.ts, config.ts
server/app.ts                     -> config.ts, db.ts, context.ts, errors.ts, testHooks.ts, components/* (dynamic import)
server/testHooks.ts               -> context.ts, errors.ts, validation.ts; services.tables, services.liveUpdates
server/validation.ts              -> errors.ts
components/tables/index.ts        -> db.ts, context.ts, errors.ts, validation.ts
components/menu/index.ts          -> repository.ts, context.ts, db.ts, errors.ts, validation.ts; services.liveUpdates, services.tables
components/menu/repository.ts     -> seed.ts, db.ts, context.ts
components/ordering/index.ts      -> repository.ts, service.ts, validation.ts
components/ordering/service.ts    -> repository.ts, context.ts, errors.ts, validation.ts; services.menu, services.tables, services.liveUpdates
components/live-updates/index.ts  -> events.ts, hub.ts, context.ts, errors.ts, validation.ts
components/live-updates/hub.ts    -> events.ts, db.ts
components/billing/index.ts       -> service.ts, context.ts, errors.ts, validation.ts
components/billing/service.ts     -> context.ts, errors.ts; services.tables, services.ordering, services.liveUpdates
```

Cross-component calls go only through `ctx.services` (never a direct import between component folders). No circular imports.

```mermaid
flowchart LR
  Billing["billing"] --> Tables["tables"]
  Billing --> Ordering["ordering"]
  Billing --> Live["live-updates"]
  Ordering --> Tables
  Ordering --> Menu["menu"]
  Ordering --> Live
  Menu --> Live
  Menu --> Tables
  Hooks["testHooks"] --> Tables
  Hooks --> Live
```

<!-- Text fallback: billing uses tables, ordering and live-updates; ordering uses tables, menu and live-updates; menu uses live-updates and tables; the test hooks use tables and live-updates. Tables and live-updates use no other component. -->

## Internal dependencies: client

```
main.tsx                       -> App.tsx, styles/tokens.css
App.tsx                        -> shell/DinerShell, shell/StaffShell, every screen
shell/DinerShell.tsx           -> api/client, cart/cartStore, live/useLiveEvents, live/liveClient (types), shell/ShellContext
shell/StaffShell.tsx           -> api/client, live/useLiveEvents, shell/ShellContext, DinerShell (ScreenProps type)
live/useLiveEvents.ts          -> live/liveClient
screens/diner/*Screen.tsx      -> cart/cartStore, api/client, shell/ShellContext, DinerShell (type), parts/*
screens/diner/parts/*View.ts   -> cart/cartStore (types, MAX_QUANTITY), format.ts, live/liveClient (types)
screens/staff/KitchenBoard...  -> api/client, shell/ShellContext, board/*
screens/staff/TableBill...     -> api/client, shell/ShellContext, bill/*
screens/staff/board/*.ts       -> api/client (ApiError, formatUsd), live/liveClient (types)
screens/staff/bill/*.ts        -> api/client (ApiError, formatUsd)
```

Staff screens import the `ScreenProps` type from `DinerShell.tsx`. Diner and staff screens never import each other. No circular imports.

## Client to server contract dependencies

The client re-declares the server's shapes rather than importing them:

| Shape | Server | Client copies |
|---|---|---|
| `Order`, `OrderLine` | `server/context.ts` | `screens/diner/parts/ordersView.ts`, `screens/staff/board/boardState.ts`, `screens/staff/bill/billView.ts` |
| `OrderStatus` and its words and icons | `server/context.ts` | the three files above (`statusView`, `STATUS_WORDS` / `STATUS_ICONS`, `statusChip`) and `board/OrderTicket.tsx` (`STATUS_CLASS`) |
| `MenuItem`, `Category` | `server/context.ts`, `menu/repository.ts` | `screens/diner/parts/menuView.ts`, `screens/staff/board/availability.ts` (`MenuItemDto`, `CategoryDto`) |
| live event names | `LiveEventType` in `server/context.ts` (open union) | `LIVE_EVENT_TYPES` in `live/liveClient.ts` (closed list) |
| error codes | `ErrorCode` in `server/errors.ts` | string literals in `placeOrder.ts`, `ordersView.ts`, `moves.ts`, `closeTable.ts` |

A v2 change to any of these shapes (for example options on an order line, a new status or event) has to be made in every copy.

## Test dependencies on other parts of the repository

- `test/helpers/server.ts` uses the real `server/config.ts`, `app.ts`, `server.ts`.
- Every `e2e/*/helpers.ts` re-exports from `e2e/u1-walking-skeleton/helpers.ts`.
- The mockup-match specs read v1's approved mockups from the AI-DLC record through `mockupsDir()` (the first `aidlc/spaces/*/intents/*/inception/refined-mockups/mockups/` that holds `menu.html`).
