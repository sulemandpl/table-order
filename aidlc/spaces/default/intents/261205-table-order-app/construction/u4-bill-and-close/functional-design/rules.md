# Business Rules: U4 `u4-bill-and-close`

The rules of the Billing component on the server and the Table bill screen. They build on U1's rules for visits, orders and live events (`construction/u1-walking-skeleton/functional-design/rules.md`), and this Unit changes none of U1's files. The YAML block is the source of truth.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- U4 in `unit-of-work.md` and its rows in `unit-of-work-story-map.md`: US4.1, US4.2 and US4.3, which U4 finishes.
- FR9, FR10 and NFR1 to NFR6 in `requirements.md`; the stories' acceptance criteria in `stories.md`.
- The Billing component in `components.md`, and contracts C3, C4, C5, C6 and C7 in `contract-summary.md`.
- The refined mockup `table-bill.html` and `interaction-spec.md` (ConfirmDialog, Notice).

## Rules

```yaml
rules:
  # Billing on the server
  - id: BR1.1
    statement: The bill lists the open visit's non-cancelled orders, oldest first, each with its lines and subtotal, and one table total equal to the sum of the subtotals.
    category: calculation
    applies_to: Bill
    trigger: GET /api/tables/:tableId/bill
    logic: read the table's open visit and its orders (U1 listVisitOrders) in one read transaction; drop cancelled orders; totalCents = sum of subtotalCents; prices are the ones copied at ordering
    violation: none
    source: FR9.1, FR9.2
  - id: BR1.2
    statement: A cancelled order is never listed on the bill and never counted in its total.
    category: calculation
    applies_to: Bill
    trigger: building the bill
    logic: IF an order is CANCELLED THEN leave it off orders and totalCents, but count it in orderCount
    violation: none
    source: FR9.1
  - id: BR1.3
    statement: The bill names every order still Pending or Preparing, and says whether the table can close.
    category: calculation
    applies_to: Bill.openOrders, Bill.canClose
    trigger: building the bill
    logic: openOrders = numbers of PENDING and PREPARING orders; canClose = orderCount > 0 AND openOrders is empty
    violation: none
    source: FR9.3, FR10.2, FR10.3
  - id: BR1.4
    statement: A free table answers an empty bill with no visit; an unknown or malformed table id is refused.
    category: validation
    applies_to: Bill
    trigger: GET /api/tables/:tableId/bill
    logic: IF the table has no open visit THEN visitId null, no orders, totalCents 0, orderCount 0, canClose false; IF the id is not 1 to 10 THEN TABLE_NOT_FOUND (404)
    violation: TABLE_NOT_FOUND
    source: FR9.1, FR1.4
  - id: BR2.1
    statement: Closing a table runs in one write-locked transaction that checks, closes the visit and publishes table.closed, or changes nothing.
    category: policy
    applies_to: Visit.closedAt
    trigger: POST /api/tables/:tableId/close with the visitId the bill screen showed
    logic: in one write transaction, check in this order and answer the first that applies; IF visitId is not the table's open visit THEN TABLE_CLOSED; IF any order is Pending or Preparing THEN ORDERS_STILL_OPEN with details.openOrders; IF the visit has no orders THEN NO_ORDERS (a defensive check: U1 opens a visit only together with its first order, so a free table answers TABLE_CLOSED first; the server test reaches it with a visit row set up directly in its own test database); ELSE close the visit (U1 closeVisit) and publish table.closed with data {visitId, closedAt} in the same transaction, and answer {tableId, visitId, closedAt}
    violation: a refusal leaves the visit open and publishes nothing (409 with its code)
    source: FR10.1, FR10.2, FR10.3, FR10.5
  - id: BR2.2
    statement: When a diner places an order at the moment staff close the table, the write lock lets only one go first, and the order is never archived unseen.
    category: constraint
    applies_to: Close and placement
    trigger: a close and a placement at the same time
    logic: IF the order commits first THEN the close sees it Pending and answers ORDERS_STILL_OPEN naming it; IF the close commits first THEN the placement sees its visit closed and answers TABLE_CLOSED (U1)
    violation: none
    source: FR10.7
  - id: BR2.3
    statement: A close request without a string visitId is refused as VALIDATION_FAILED, and an unknown table as TABLE_NOT_FOUND.
    category: validation
    applies_to: Close request
    trigger: POST /api/tables/:tableId/close
    logic: check the table id first, then the body, before taking the write lock
    violation: VALIDATION_FAILED (400) or TABLE_NOT_FOUND (404)
    source: FR10.1
  - id: BR2.4
    statement: A table whose orders were all cancelled can be closed, with a $0.00 bill.
    category: policy
    applies_to: Close
    trigger: every order of the visit is CANCELLED
    logic: orderCount > 0 and openOrders is empty, so the close goes through
    violation: none
    source: FR10.2, FR10.3
  - id: BR2.5
    statement: Billing is a new server module that U1's platform mounts at start-up; U4 changes no file of U1.
    category: constraint
    applies_to: server/components/billing
    trigger: start-up
    logic: the module follows contract C5 (name, router) and uses only U1's services (tables, ordering, liveUpdates) inside U1's transactions
    violation: start-up names the broken module (U1)
    source: FR10.1

  # The Table bill screen
  - id: BR3.1
    statement: The bill screen shows the table's bill and keeps it current while it is open.
    category: policy
    applies_to: Table bill screen
    trigger: the screen opens (at once, without waiting for the stream), then every stream.reload and every order or table.closed event for this table
    logic: load the bill; WHILE it loads THEN show skeleton cards with aria-busy; each live event for this table loads the bill again
    violation: IF the bill cannot be loaded THEN show "We couldn't load the bill" with "Try again"
    source: FR9.1, NFR1
  - id: BR3.2
    statement: Under the shell's "Table <n> bill" header and "← Kitchen board", each order shows as a card with "Order #<n>", its status, a lines table with the columns Item, Qty, Price and Amount (one row per line, with its quantity) and its "Subtotal"; then a total card lists each order's number and subtotal (for example "Order #11 $16.50"), the "Table total", and always the note "Cancelled orders are left off the bill."
    category: policy
    applies_to: Table bill screen
    trigger: a loaded bill
    logic: money as "$x.xx" in tabular figures; an open order's status reads "Pending · still open" or "Preparing · still open"; IF orderCount > 0 AND no order is listed (every order was cancelled) THEN show no order cards, "Every order is finished.", a "Table total" of $0.00 and the note, and "Close table" is active
    violation: none
    source: FR9.1, FR9.2, FR9.3
  - id: BR3.3
    statement: While any order is open, "Close table" is disabled and the "Still open" box names each open order.
    category: authorization
    applies_to: Close table button
    trigger: openOrders is not empty
    logic: list "Order #<n> is Pending" or "Order #<n> is Preparing" under "Still open", with "You can close the table once every order is Completed or Cancelled."
    violation: none
    source: FR10.2, FR9.3
  - id: BR3.4
    statement: With no orders this visit, "Close table" is disabled and the bill says there is nothing to close.
    category: authorization
    applies_to: Close table button
    trigger: orderCount is 0
    logic: a free table shows "No orders this visit", "Table <n> is free. Its bill fills in as soon as a diner orders." and the link "Back to the kitchen board"; the button carries "There is nothing to close: the table has no orders."
    violation: none
    source: FR10.3
  - id: BR3.5
    statement: When every order is finished, "Close table" opens a confirmation naming the table; "Cancel" keeps it open, and "Close table" closes it and returns to the board.
    category: policy
    applies_to: ConfirmDialog
    trigger: canClose is true and "Close table" is pressed
    logic: show "Every order is finished."; the dialog reads "Close Table <n>?" and "The bill of $x.xx is archived and Table <n> is reset for the next diner. Phones open at the table are cleared."; "Close table" reads "Closing…" and is disabled while the request is out; on success go to `/staff`, where the card shows Free
    violation: none
    source: FR10.1, FR10.5
  - id: BR3.6
    statement: A refused close keeps the table open, says why, and shows the bill as it now is.
    category: policy
    applies_to: Table bill screen
    trigger: ORDERS_STILL_OPEN, NO_ORDERS, TABLE_CLOSED, or a failed request
    logic: close the dialog and load the bill again; details.openOrders is a list of order numbers, as on the bill, and each one's status word comes from the reloaded bill; show the alert "Table <n> wasn't closed" naming each one (for example "New order #19 arrived just now and is still Pending. The table stays open."), or the server's sentence for another refusal
    violation: none
    source: FR10.7, FR10.2

  # Diner reset and quality
  - id: BR4.1
    statement: A real close resets every diner phone open at the table within 2 seconds, through U1's diner shell; U4's tests prove it end to end.
    category: policy
    applies_to: table.closed event
    trigger: a successful close
    logic: the table.closed event (BR2.1) reaches the diner shell, which empties the cart and My orders and shows "This table was closed"; a phone that was offline resets when it reconnects (U1's visit check); a later visitor starts empty
    violation: none
    source: FR10.4, FR10.6
  - id: BR4.2
    statement: The bill screen shows names as plain text, stops all motion under reduced motion, and works with the keyboard alone.
    category: constraint
    applies_to: Table bill screen
    trigger: rendering, and keyboard use
    logic: render text as text; the dialog traps focus, Escape cancels it, and focus returns to "Close table"; alerts use role="alert"
    violation: none
    source: NFR5, NFR6
```

## Rules Summary

| ID | Rule | Source |
|---|---|---|
| BR1.1 | The bill lists orders with subtotals and one total | FR9.1, FR9.2 |
| BR1.2 | Cancelled orders are left off | FR9.1 |
| BR1.3 | Still-open orders and whether the table can close | FR9.3, FR10.2, FR10.3 |
| BR1.4 | A free table has an empty bill; an unknown table is refused | FR9.1, FR1.4 |
| BR2.1 | The close: one write-locked transaction, its checks in order, the event | FR10.1 to FR10.5 |
| BR2.2 | A close racing a placement: one wins, no order is archived unseen | FR10.7 |
| BR2.3 | A malformed close request is refused | FR10.1 |
| BR2.4 | An all-cancelled table closes with $0.00 | FR10.2, FR10.3 |
| BR2.5 | Billing is a new module; no U1 file changes | FR10.1 |
| BR3.1 | The bill screen loads and stays current | FR9.1 |
| BR3.2 | Order cards, subtotals, table total | FR9.1 to FR9.3 |
| BR3.3 | "Close table" disabled while an order is open | FR10.2 |
| BR3.4 | "Close table" disabled with no orders | FR10.3 |
| BR3.5 | The confirmation, "Closing…", back to the board | FR10.1, FR10.5 |
| BR3.6 | A refused close says why and keeps the table open | FR10.7 |
| BR4.1 | Diner phones reset on a real close | FR10.4, FR10.6 |
| BR4.2 | Plain text, reduced motion, keyboard | NFR5, NFR6 |

## Assumptions & Open Questions

- A bill that fails to load shows "We couldn't load the bill" with "Try again". The mockup draws no such state, so these words are chosen here. [assumption]
- After a successful close the screen returns to the Kitchen board, as `interaction-spec.md` assumes. [assumption]
- The board's Free state after a close is checked in the combined run after the merge, as U4's definition says. [assumption]
