# API Documentation: table-order (v1)

All routes are mounted under `/api` by `server/app.ts`. Requests and answers are JSON (body limit 100 kB). No route needs authentication. ETags are off.

## Error shape (all routes)

```json
{ "error": { "code": "TABLE_NOT_FOUND", "message": "We couldn't find this table.", "details": { } } }
```

| Code | HTTP | Raised by |
|---|---|---|
| `VALIDATION_FAILED` | 400 | any malformed body, order number, stream query, or invalid JSON |
| `TABLE_NOT_FOUND` | 404 | `parseTableId` (anything but a whole number 1 to 10) |
| `ITEM_NOT_FOUND` | 404 | unknown menu item (details `itemIds` on placement) |
| `ORDER_NOT_FOUND` | 404 | unknown order, or an order of another table on cancel |
| `NOT_FOUND` | 404 | unknown `/api` route |
| `ITEM_SOLD_OUT` | 409 | placement with sold-out items (details `soldOutItems: [{ itemId, name }]`) |
| `TABLE_CLOSED` | 409 | placement or close against a visit that is not the table's open one (details `currentVisitId`) |
| `STATUS_CONFLICT` | 409 | cancel or move when the status already changed (details `currentStatus`) |
| `ORDERS_STILL_OPEN` | 409 | close while orders are Pending or Preparing (details `openOrders`) |
| `NO_ORDERS` | 409 | close with no orders; test hook with no open visit |
| `INTERNAL_ERROR` | 500 | anything unexpected (logged on the server) |

The client (`client/src/api/client.ts`) adds `TIMEOUT` (10 s) and `NETWORK_ERROR`, both with status 0.

## Shared shapes

```ts
type OrderStatus = 'PENDING' | 'PREPARING' | 'COMPLETED' | 'CANCELLED';
interface MenuItem { id: string; categoryId: string; name: string; description: string; priceCents: number; image: string; soldOut: boolean; position: number }
interface Table { id: number; label: string; currentVisitId: string | null }
interface OrderLineView { itemId: string; itemName: string; unitPriceCents: number; quantity: number; lineTotalCents: number }
interface Order { number: number; tableId: number; visitId: string; status: OrderStatus; isNew: boolean; placedAt: string; statusChangedAt: string; lines: OrderLineView[]; subtotalCents: number }
```

`isNew` is `status === 'PENDING'`. Times are ISO-8601 strings from the server clock.

## Tables (`server/components/tables/index.ts`, contract C2)

| Method and path | Answer | Errors |
|---|---|---|
| `GET /api/tables` | `{ tables: Table[] }` (10, by id) | none |
| `GET /api/tables/:tableId` | `Table` | `TABLE_NOT_FOUND` |
| `GET /api/tables/:tableId/visits/:visitId` | `{ visitId, open: boolean, currentVisitId }` | `TABLE_NOT_FOUND` |

## Menu (`server/components/menu/index.ts`, contract C1)

| Method and path | Body | Answer | Errors | Event |
|---|---|---|---|---|
| `GET /api/menu` | | `{ categories: [{ id, name, position, items: MenuItem[] }] }` in menu order | none | |
| `PUT /api/menu/items/:itemId/availability` (staff) | `{ soldOut: boolean }` | the `MenuItem` | `VALIDATION_FAILED`, `ITEM_NOT_FOUND` | `item.availability_changed` (only when it changed; `tableId: null`) |

## Ordering (`server/components/ordering/`, contract C3)

| Method and path | Body | Answer | Errors | Event |
|---|---|---|---|---|
| `POST /api/tables/:tableId/orders` | `{ visitId: string \| null, idempotencyKey: string (16-64), lines: [{ itemId, quantity 1-20 }] (1-12, each itemId once) }` | `201 Order`, or `200 Order` when the key was already used at this table | `TABLE_NOT_FOUND`, `VALIDATION_FAILED` (also a key used at another table), `ITEM_NOT_FOUND`, `ITEM_SOLD_OUT`, `TABLE_CLOSED` | `order.placed` `{ order }` |
| `GET /api/tables/:tableId/orders` | | `{ visitId \| null, orders: Order[] }` newest first, cancelled included | `TABLE_NOT_FOUND` | |
| `POST /api/tables/:tableId/orders/:number/cancel` | none | `Order` | `TABLE_NOT_FOUND`, `VALIDATION_FAILED`, `ORDER_NOT_FOUND`, `STATUS_CONFLICT` | `order.cancelled` `{ number, statusChangedAt }` |
| `GET /api/board` (staff) | | `{ tables: [{ tableId, label, visitId, orders: Order[] oldest first }] }` | none | |
| `POST /api/orders/:number/status` (staff) | `{ from, to }`: `PENDING→PREPARING` or `PREPARING→COMPLETED` only | `Order` | `VALIDATION_FAILED`, `ORDER_NOT_FOUND`, `STATUS_CONFLICT` | `order.status_changed` `{ number, from, to, statusChangedAt }` |

Check order on placement: table id, body object, idempotency key (replay), `visitId`, lines, unknown items, sold-out items, visit open, then insert.

## Billing (`server/components/billing/`, contract C7)

| Method and path | Body | Answer | Errors | Event |
|---|---|---|---|---|
| `GET /api/tables/:tableId/bill` (staff) | | `{ tableId, visitId \| null, orders: Order[] (not cancelled, oldest first), totalCents, openOrders: number[], orderCount (all, cancelled included), canClose }` | `TABLE_NOT_FOUND` | |
| `POST /api/tables/:tableId/close` (staff) | `{ visitId: string }` | `{ tableId, visitId, closedAt }` | `TABLE_NOT_FOUND`, `VALIDATION_FAILED`, `TABLE_CLOSED`, `ORDERS_STILL_OPEN`, `NO_ORDERS` | `table.closed` `{ visitId, closedAt }` |

## Live events (`server/components/live-updates/`, contract C4)

`GET /api/events?scope=staff` or `?tableId=<1-10>`, optional `after=<sequence>` (or the `Last-Event-ID` header) and `streamId=<id>`. Answer: `text/event-stream`.

| SSE event | When | Payload (`data` is the JSON envelope) |
|---|---|---|
| `stream.hello` | first message of every connection | `{ streamId, lastSequence }` |
| `stream.reload` | stream id changed, `after` too old (pruned) or ahead | `{ reason: 'stream-changed' \| 'too-old' }` |
| `order.placed`, `order.status_changed`, `order.cancelled`, `item.availability_changed`, `table.closed` | after the change commits | envelope `{ sequence, streamId, type, tableId, at, data }`; the SSE `id:` is the sequence |
| comment `: ping` | every 15 s | |

A table stream gets its own table's events and those with `tableId: null`; the staff stream gets all. Events are kept one hour. The client listens only to the names in `LIVE_EVENT_TYPES` (`client/src/live/liveClient.ts`).

## Test hooks (`server/testHooks.ts`, only with `ENABLE_TEST_HOOKS=1`, loopback only)

| Method and path | Answer |
|---|---|
| `POST /api/test/tables/:tableId/close-visit` | `{ tableId, visitId, closedAt }`, publishes `table.closed`; `NO_ORDERS` 409 without an open visit |
| `POST /api/test/streams/drop` | `{ dropped: number }`: ends every open stream |

## Screen routes (`server/app.ts`)

`GET /` redirects 302 to `/staff`. `/table/:tableId`, `/table/:tableId/cart`, `/table/:tableId/orders`, `/staff`, `/staff/tables/:tableId` serve `dist/index.html` (503 text answer when the screens are not built). Other files come from `dist/` as static assets.

## Internal service API (`server/context.ts` `Services`, contract C5)

| Service | Functions (all take the caller's `Tx`) |
|---|---|
| `tables` | `getTable`, `listTables`, `getCurrentVisitId`, `getOrOpenVisit`, `isVisitOpen`, `closeVisit` |
| `menu` | `getItems`, `closeVisit` (same as tables) |
| `ordering` | `listVisitOrders` (oldest first, cancelled included) |
| `liveUpdates` | `publish(tx, { type, tableId, data })`; platform only: `endAllStreams()`, `prune(nowMs?)` |
| `billing` | `getBill`, `closeTable` |

## Client-side contracts (contract C6)

- `apiGet<T>(path)`, `apiSend<T>(method, path, body?)`, `ApiError`, `formatUsd(cents)`.
- `useCart(tableId)` over `localStorage` key `table-order:cart:<tableId>`, state `{ tableId, visitId, lines: [{ itemId, quantity }], submissionKey, closedNotice }`.
- `useLiveEvents(target, onEvent)` returning `{ connected, ready, reconnecting, reconnects }`; the first connection arrives as `stream.reload` with reason `first-connect`.
- `HeaderSlot`, `useShellEvents`, `useShellLive` from `shell/ShellContext.tsx`.
