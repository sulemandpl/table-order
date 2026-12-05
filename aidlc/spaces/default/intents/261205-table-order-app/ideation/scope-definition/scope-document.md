# Scope Document: Table Order Web App

Built on the approved intent statement (`ideation/intent-capture/intent-statement.md`): its problem statement, its two user groups, its success measures SM1 to SM6 and its product boundary. No feasibility assessment or constraint register exists for this workflow.

## Minimum Viable Scope

All three features in the brief are Must Have. Together they make the full journey from a diner ordering to the next diner sitting down, and each success measure in the intent statement needs one of them (scope Q1).

| Feature | Who it serves | Success measures it delivers | Priority |
|---|---|---|---|
| F1. Order from the table | Diners | SM2 (status shows on the diner's view), SM3 (cart survives a refresh), SM5 (Menu, Cart, My Orders screens) | Must Have |
| F2. Live kitchen board | Staff | SM1 (new order within 2 seconds, highlighted), SM2 (staff change the status), SM5 (Kitchen Board screen) | Must Have |
| F3. Bill and close table | Staff | SM4 (closing archives the visit and resets the table), SM5 (Table Bill screen) | Must Have |
| Whole app | Everyone | SM6 (one command starts everything) | Must Have |

Nothing inside the three features is only nice to have (scope Q2). Menu item images, the highlight on a newly arrived order and the cart surviving a page refresh are all Must Have: the success measures test the highlight and the refresh, and the mockups show the images.

## In Scope

- **F1. Order from the table (diners):** browse the menu by category, with each item's name, price, description and image; a cart where items are added, removed and their quantity changed, with a live total, that survives a page refresh; placing an order shows its order number; "My orders" lists this visit's orders with their live status.
- **F2. Live kitchen board (staff):** a grid of table cards; a new order appears within 2 seconds, highlighted; staff move an order from Pending to Preparing to Completed, and the diner's view updates.
- **F3. Bill and close table (staff):** opening a table shows an itemised bill and total; "Close table" archives the visit and resets the table for the next diner.
- **The five screens:** Menu, Cart, My Orders, Kitchen Board and Table Bill, each matching its mockup.
- **Running the app:** one command starts everything on the local machine.

## Out of Scope

As confirmed at Intent Capture (intent statement, Initial Scope Signal), this first version leaves out:

- payments;
- QR code generation;
- multi-language;
- menu management;
- past-visit history;
- notifications;
- cloud deployment. The app runs locally only.

## Sequencing and Deadlines

- There is one deadline for everything: the whole app is built, tested and signed off within the workshop session of about 5 hours. No capability has a deadline of its own (scope Q3).
- The build order is already settled by the team's project rules and is not decided here: a walking skeleton that carries what every feature shares comes first, then the diner screens and the kitchen board in parallel, then the bill and close.

## Value Stream Map

One table visit, from the diner sitting down to the table being reset for the next diner.

```mermaid
flowchart LR
    A["Diner sits down and opens the table's page"] --> B["Browses the menu by category"]
    B --> C["Builds a cart"]
    C --> D["Places the order and gets an order number"]
    D --> E["Order appears on the kitchen board, highlighted"]
    E --> F["Staff move it to Preparing, then Completed"]
    F --> G["Diner sees each status change in My orders"]
    G --> H["Staff open the table's bill"]
    H --> I["Staff close the table"]
    I --> J["Visit archived, table reset for the next diner"]
```

<!-- Text fallback: Diner sits down and opens the table's page, browses the menu by category, builds a cart, places the order and gets an order number. The order appears on the kitchen board, highlighted. Staff move it to Preparing, then Completed, and the diner sees each status change in My orders. Staff open the table's bill and close the table. The visit is archived and the table reset for the next diner. -->

| Step | Feature | Actor | Value delivered |
|---|---|---|---|
| Browse the menu | F1 | Diner | Sees what is available without waiting for staff |
| Build a cart | F1 | Diner | Orders at their own pace; nothing is lost on a refresh |
| Place the order | F1 | Diner | Gets an order number straight away |
| Order reaches the kitchen | F2 | Staff | One live view of every table's new orders |
| Update the status | F2 | Staff | Diners know where their order is without asking |
| Bill and close | F3 | Staff | The table is ready for the next diner in one step |

## Carried Forward to Requirements Analysis

From the Intent Capture review, for Requirements Analysis to settle:

- the time limit for a status change to reach the diner's view (SM2), assumed to be 2 seconds;
- what a closed table's customer view shows, assumed to be an empty cart and no orders, written as a requirement tied to SM4;
- the brief's five open questions: whether a customer can cancel an order and up to which status; whether a table can be closed while orders are Pending or Preparing; how staff get into the staff view; what happens when an item sells out mid-service; and whether the bill is one combined total or listed per order.

## Assumptions & Open Questions

- The value stream map follows one table visit, from the diner sitting down to the table being reset.
- If the session runs short, the team decides what to cut at the next approval point. Nothing is marked droppable in advance.
- The brief's five open questions stay open until Requirements Analysis.
