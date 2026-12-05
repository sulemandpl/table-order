# Functional Specification: U4 `u4-bill-and-close`

U4 builds the **Billing** server component and the staff **Table bill** screen (`/staff/tables/:id`). It finishes stories US4.1, US4.2 and US4.3 (`stories.md`).
- Billing is a new module, `server/components/billing/`, which U1's platform mounts at start-up (contract C5).
- The screen replaces U1's placeholder, `client/src/screens/staff/TableBillScreen.tsx` (contract C6).
- The diner reset on a close is already U1's, and reacts to the `table.closed` event that Billing publishes (contract C4).

U4 changes no file of U1, U2 or U3. The data shapes are in `entities.md`, and the rules are in `rules.md` (BR1.1 to BR4.2).

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- U4 in `unit-of-work.md` and its rows in `unit-of-work-story-map.md`.
- The acceptance criteria of US4.1 to US4.3 in `stories.md`; FR9, FR10 and NFR1 to NFR6 in `requirements.md`.
- The Billing and StaffApp components in `components.md`, and contracts C3, C4, C5, C6 and C7 in `contract-summary.md`.
- The refined mockup `table-bill.html` and `interaction-spec.md`.

## Workflows

### W1. Build the bill (US4.1)

1. `GET /api/tables/:tableId/bill` checks the table id (BR1.4).
2. In one read transaction, it reads the table's open visit and that visit's orders (U1).
3. It leaves out cancelled orders, sums the subtotals into `totalCents`, lists the Pending and Preparing order numbers as `openOrders`, counts every order as `orderCount`, and sets `canClose` (BR1.1 to BR1.3).
4. A free table answers an empty bill with `visitId` null.

### W2. Close the table (US4.2, US4.3)

1. `POST /api/tables/:tableId/close` with `{ visitId }` checks the table id and the body (BR2.3).
2. In one write-locked transaction (BR2.1), it checks in this order:
   1. `visitId` is no longer the open visit: `TABLE_CLOSED`;
   2. an order is Pending or Preparing: `ORDERS_STILL_OPEN`, with `details.openOrders`;
   3. the visit has no orders: `NO_ORDERS`;
   4. otherwise, it closes the visit (U1 `closeVisit`), publishes `table.closed` with `{ visitId, closedAt }` for this table, and answers `{ tableId, visitId, closedAt }`.
3. A refusal changes nothing and publishes nothing.
4. The event reaches every open screen within 2 seconds:
   - the diner shell (U1) resets the phones at the table (BR4.1);
   - the board (U3) shows the table as Free.

### W3. A placement races the close (US4.2)

1. A diner places an order while staff close the same table. The write lock serialises the two (BR2.2).
2. The order commits first: the close sees it Pending and answers `ORDERS_STILL_OPEN` naming it. The bill screen says "Table <n> wasn't closed" and shows the new order.
3. The close commits first: the placement sees its visit closed and gets `TABLE_CLOSED` (U1), and the phone resets.

### W4. The Table bill screen (US4.1, US4.2)

1. The screen loads the bill at once on opening, and again on every `stream.reload` and every order or `table.closed` event for this table (BR3.1). Skeleton cards show while it loads.
2. Under the shell's "Table <n> bill" header and "← Kitchen board", it shows each order as a card: "Order #<n>", its status, a table with the columns Item, Qty, Price and Amount (each line with its quantity), and its "Subtotal". A total card follows: each order's number and subtotal, the "Table total", and the note "Cancelled orders are left off the bill." (BR3.2). When every order was cancelled, there are no order cards, the total is $0.00, and the table can be closed.
3. Any open order puts the "Still open" box above the total, naming each one ("Order #17 is Pending"). "Close table" is disabled, with "You can close the table once every order is Completed or Cancelled." (BR3.3).
4. A table with no orders shows "No orders this visit". A free table adds "Table <n> is free. Its bill fills in as soon as a diner orders." and the link "Back to the kitchen board". "Close table" is disabled with "There is nothing to close: the table has no orders." (BR3.4).
5. When every order is finished, the screen says "Every order is finished." and "Close table" is active (BR3.5):
   1. pressing it opens the dialog "Close Table <n>?", with "The bill of $x.xx is archived and Table <n> is reset for the next diner. Phones open at the table are cleared.";
   2. "Cancel" closes the dialog, and the table stays open;
   3. "Close table" reads "Closing…" and is disabled while it waits; on success the screen goes to `/staff`.
6. A refused close closes the dialog, loads the bill again, and shows "Table <n> wasn't closed", naming each order in `details.openOrders` (a list of order numbers) with its status from the reloaded bill, for example "New order #19 arrived just now and is still Pending. The table stays open." The bill then loads again (BR3.6).

## State Machines

### Visit (closing, U1's entity)

```mermaid
stateDiagram-v2
  [*] --> Open: first order placed (U1)
  Open --> Open: close refused (ORDERS_STILL_OPEN, NO_ORDERS)
  Open --> Closed: close accepted (table.closed published)
  Closed --> [*]
```

Text version: a visit opens with its first order (U1). A refused close leaves it open. An accepted close stamps `closedAt` once, and the table is then free for the next visit.

### Table bill screen

```mermaid
stateDiagram-v2
  [*] --> Loading
  Loading --> HasOpenOrders: openOrders not empty
  Loading --> NothingToClose: orderCount is 0
  Loading --> ReadyToClose: canClose
  Loading --> LoadFailed: error
  LoadFailed --> Loading: Try again
  ReadyToClose --> Confirming: Close table
  Confirming --> ReadyToClose: Cancel or Escape
  Confirming --> Closing: Close table
  Closing --> [*]: 200, back to the board
  Closing --> Loading: refused (alert shown)
  HasOpenOrders --> Loading: live event
  NothingToClose --> Loading: live event
  ReadyToClose --> Loading: live event
```

Text version: the screen loads the bill and lands in one of three states: open orders, nothing to close, or ready to close. Only "ready to close" opens the dialog. A confirmed close either returns to the board, or is refused and the bill loads again. Any live event for the table loads the bill again.

## Entity Relationships (derived from `entities.md`)

```mermaid
erDiagram
  TABLE ||--o| VISIT : "has open"
  VISIT ||--o{ ORDER : holds
  ORDER ||--|{ ORDER_LINE : has
  BILL }o--|| VISIT : "worked out from"
  BILL ||--o{ ORDER : "lists non-cancelled"
```

The Bill is never stored. It is worked out from the open visit's orders on each request.

## Rules Summary (derived from `rules.md`)

- **The bill:** BR1.1 to BR1.4 cover listing per order, the total, leaving cancelled orders off, the still-open list, and free or unknown tables.
- **The close:**
  - BR2.1 to BR2.5 cover the single write-locked transaction with its checks in order, the race with a placement, malformed requests, the all-cancelled table, and the new module.
- **The screen:** BR3.1 to BR3.6 cover loading, the order cards and total, the disabled states, the confirmation with "Closing…", and refusals.
- **The diner reset and quality:** BR4.1 and BR4.2.

## What U4 Tests Prove

U4's own tests check only the event, the bill and the reset, as U4's definition says:
- **Server tests** (`test/u4-bill-and-close/`) cover:
  - the bill: per order, the total, cancelled orders left off, open orders, a free table, an unknown table;
  - every close refusal, in its order (NO_ORDERS is a defensive check, reached with a visit row set up directly in the test database);
  - an all-cancelled close at $0.00;
  - the close racing a placement, in both orders;
  - `table.closed` published in the same transaction, and nothing on a refusal.
- **Component tests** cover the bill screen's states, the dialog, "Closing…" and a refused close.
- **Browser tests** (`e2e/u4-bill-and-close/`) cover:
  - the bill of a table with two orders;
  - "Close table" disabled while an order is open;
  - cancel the dialog;
  - a real close resetting an open diner phone within 2 seconds, then a refresh showing it empty (U1's reset, through U4's close).
- **Mockup match** (`e2e/u4-bill-and-close/mockup-match.spec.ts`) sets up each state of `table-bill.html` and checks its words. Screenshots go to `test-results/mockup-match/u4-bill-and-close/`.
- The board's Free state after a close is checked in the combined run after the merge.

## Assumptions & Open Questions

- The open points are listed in `rules.md`.
