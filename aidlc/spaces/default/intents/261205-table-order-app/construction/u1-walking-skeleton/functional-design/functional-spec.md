# Functional Specification: U1 `u1-walking-skeleton`

How the walking skeleton behaves: the step-by-step workflows and the state machines. The data shape is in `entities.md` and the decision logic in `rules.md`; this file is the source of truth for order and transitions.

The walking skeleton is the smallest working slice of the app, through every integration point. U1 builds:
- the server side (Platform, Menu, Tables, Ordering, LiveUpdates);
- contracts C1 to C6;
- the diner and staff shells, with one placeholder file per screen.

U1 implements the server side, and the shell side, of these stories from `stories.md`:
- US1.1 to US1.6;
- US2.1 and US2.2;
- US3.1 to US3.3;
- the reset of US4.3;
- all of US5.1, which U1 finishes and tests.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The stories come from `stories.md`, and their split between Units from `unit-of-work-story-map.md`.
- The rules come from `requirements.md`, the components from `components.md`, and the contracts from `contract-summary.md`.

## Workflows

### W1. Start the app (US5.1)

1. Read `PORT`, `DB_FILE` and `ENABLE_TEST_HOOKS` from the environment (BR5.1). Stop with a message naming any invalid value.
2. Build the screens if the build is missing or out of date (BR5.2).
3. Open `DB_FILE`, creating its folder and the file if missing (BR5.7).
4. Create the stream id once (BR4.5).
5. Mount each server component found in the components folder, in name order (BR5.6). Each creates its missing storage. Menu and Tables run their seed once (BR1.3, BR2.5).
6. Mount the event stream, the test hook (only when switched on, BR5.8), the screen routes (BR5.3) and the error handler (BR5.4).
7. Listen on `PORT` and log the address.

### W2. Diner opens `/table/:id` (US1.1, US4.3)

1. The shell asks Tables for the table (C2). On `TABLE_NOT_FOUND` it shows "Table not found" and stops (BR6.1).
2. The shell loads the device's cart for this table (BR6.2).
3. If the cart has a visit, it asks whether that visit is still open. If it is not, it resets (W8).
4. It opens the live stream for this table, sending its last sequence and stream id (W6).
5. It renders the tab bar (Menu, Cart with its count, My orders) and the screen placeholder for the route. U2 fills the screen bodies.

### W3. Place an order (US1.5, US1.6)

On the server, in one write-locked transaction (BR5.5):
1. Check the table id (BR2.1).
2. Check the key. If it is already stored at this table, answer 200 with that order. If it is stored at another table, refuse (BR3.4).
3. Check the lines (BR3.1).
4. Check sold-out marks. If any line's item is sold out, refuse, naming every such item (BR3.2).
5. Check the visit. A null visit uses or opens the table's visit; a visit that is not the open visit is refused as `TABLE_CLOSED` (BR3.3, BR2.2).
6. Take the next order number (BR3.5). Copy each item's name and price into the lines (BR3.6).
7. Store the order as `PENDING`, write `order.placed` (BR4.1), commit and answer 201.

On the device (cart store, BR6.3):
1. Make a submission key, or reuse the one already pending.
2. Send it. An order empties the cart and clears the key, and the cart then keeps the order's visit.
3. If the server can't be reached, keep the cart and the key.
4. On `ITEM_SOLD_OUT` or `TABLE_CLOSED`, clear the key, so the next attempt is a new submission. `TABLE_CLOSED` also resets the phone (W8).

### W4. Cancel an order (US2.2)

In one write-locked transaction: check the table, then the order, which must belong to this table. Then compare-and-set `PENDING` to `CANCELLED` and write `order.cancelled` (BR3.8). If the order is no longer Pending, refuse with its current status.

### W5. Move an order's status (US3.2)

In one write-locked transaction:
1. Check that the step is a forward step.
2. Compare-and-set from the status the screen saw.
3. Write `order.status_changed` (BR3.9).

If the status has changed meanwhile, refuse with the current status.

### W6. Live stream (US1.2, US2.1, US3.1, US3.3, US4.3)

1. A screen connects with a staff scope or a table id (BR4.2), and with the last sequence and stream id it saw, if any. On its first connection it has none: it waits for `stream.hello`, then loads its data over HTTP and applies only events above `lastSequence`, so nothing committed in between is lost (BR4.3).
2. The server sends `stream.hello` (BR4.5).
3. It then sends `stream.reload` if the stream id differs or the gap is too old (BR4.3). Otherwise it replays every later event the screen may see, then sends new events as their transactions commit (BR4.1). The connection is registered for live events before the replay is read; live events that arrive during the replay are held, then sent in order after it, skipping any the replay already sent.
4. The server keeps the stream alive every 15 seconds (BR4.6).
5. The client skips anything already applied and passes events, including `stream.reload`, to the screen (BR6.7). It shows the reconnecting state while down and retries every second (BR6.6, BR7.1).

### W7. Mark an item sold out (US3.3)

In one write-locked transaction, set the mark. Only if the mark changed, write `item.availability_changed` (BR1.2). Diner menus and carts update when the event arrives (BR6.8).

### W8. Closed-table reset (US4.3)

The reset is triggered by any of these:
- a `table.closed` event for the cart's visit (BR6.5);
- a visit check that answers open false on load, on reconnect or after `stream.reload` (BR6.4);
- a `TABLE_CLOSED` refusal when placing an order.

The reset then:
1. Empties the cart.
2. Clears the submission key and the visit.
3. Clears My orders.
4. Shows "This table was closed" with "Back to menu".

In U1 the close comes from the test hook (BR5.8). In U4 it comes from Billing.

## State Machines

### Order status

```mermaid
stateDiagram-v2
  [*] --> PENDING: placed
  PENDING --> PREPARING: staff move (from PENDING)
  PENDING --> CANCELLED: diner cancel (own table)
  PREPARING --> COMPLETED: staff move (from PREPARING)
  COMPLETED --> [*]
  CANCELLED --> [*]
```

Text version:
- Pending moves to Preparing (staff) or to Cancelled (the diner, at their own table only).
- Preparing moves to Completed (staff).
- Completed and Cancelled are final.
- Any other change is refused (BR3.8, BR3.9).

### Visit

```mermaid
stateDiagram-v2
  [*] --> OPEN: first order at a free table
  OPEN --> CLOSED: close (Billing, or the test hook)
  CLOSED --> [*]
```

Text version:
- A visit opens with the first order at a free table and closes once.
- After it closes, the table is free again, and its next order opens a new visit (BR2.2, BR2.4).

### Diner live connection

```mermaid
stateDiagram-v2
  [*] --> CONNECTING
  CONNECTING --> LIVE: stream.hello
  LIVE --> RECONNECTING: connection lost
  RECONNECTING --> CONNECTING: retry after 1 s
  LIVE --> RELOADING: stream.reload
  RELOADING --> LIVE: data reloaded and visit checked
```

Text version:
- The client connects and is live once it gets `stream.hello`.
- A lost connection shows the reconnecting state, and the client retries every second.
- `stream.reload` makes the screen reload its data. On a diner phone it also re-checks the visit, then the client goes back to live.

## Entity Relationships (derived from `entities.md`)

```mermaid
erDiagram
  Category ||--o{ MenuItem : has
  Table ||--o{ Visit : has
  Visit ||--o{ Order : has
  Order ||--|{ OrderLine : has
  MenuItem ||--o{ OrderLine : "copied into"
  Table ||--o{ LiveEvent : "scopes"
```

Text version:
- A Category has MenuItems.
- A Table has Visits, at most one of them open.
- A Visit has Orders, and each Order has 1 to 12 OrderLines, which copy a MenuItem's name and price.
- A LiveEvent may name a Table.
- AppMeta and the device's Cart stand alone.

## Rules Summary (derived from `rules.md`)

| Area | Rules |
|---|---|
| Menu | BR1.1 listing; BR1.2 sold-out mark with its event; BR1.3 seed once |
| Tables | BR2.1 table id 1 to 10; BR2.2 free and open visits; BR2.3 visit check; BR2.4 close once; BR2.5 seed once |
| Ordering | BR3.1 validation; BR3.2 sold-out refusal; BR3.3 visit check; BR3.4 key replay; BR3.5 numbers; BR3.6 copied prices; BR3.7 My orders; BR3.8 cancel; BR3.9 status moves; BR3.10 new; BR3.11 board |
| LiveUpdates | BR4.1 in-transaction events; BR4.2 filtering; BR4.3 catch-up; BR4.4 one hour; BR4.5 stream id; BR4.6 keep-alive |
| Platform | BR5.1 settings; BR5.2 one command; BR5.3 serving from any folder; BR5.4 errors; BR5.5 write lock; BR5.6 mounting; BR5.7 durability; BR5.8 test hook |
| Shells | BR6.1 to BR6.8 diner shell and cart store; BR7.1 staff live state |

## What U1 Tests Prove

- **Unit and integration tests:**
  - every C1 to C4 operation and every error code it lists;
  - the races: a double placement, cancel against a move, two moves at once, and the close against a placement through the test hook;
  - restart durability;
  - serving from a dot-folder.
- **Browser tests** in `e2e/u1-walking-skeleton/`:
  - the shells load, including "Table not found";
  - the reconnecting banner shows;
  - "This table was closed" shows after the test-hook close;
  - "● Live" shows on the staff header.
- **Mockup match** in `e2e/u1-walking-skeleton/mockup-match.spec.ts`. It checks the parts U1 owns: the tab bar, the headers, "Table not found", "This table was closed" and the reconnecting banner. The screen bodies are left out and listed.

## Assumptions & Open Questions

- The test hook is the only way to close a visit until U4 adds Billing.
