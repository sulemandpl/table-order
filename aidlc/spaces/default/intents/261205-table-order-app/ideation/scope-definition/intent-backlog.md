# Intent Backlog: Table Order Web App

Prioritised with MoSCoW, from the approved intent statement (`ideation/intent-capture/intent-statement.md`) and the scope answers. Every item is Must Have (scope Q1 and Q2). There are no Should, Could or Won't Have items inside the three features. The brief's out-of-scope list is the Won't Have list (see the scope document).

These are proto-Units: capabilities to be refined into requirements and stories. The build slices (Units and Bolts) are decided at Units Generation and Delivery Planning, following the team's project rules.

## Backlog

| ID | Capability | Feature | User | Priority | Success measures | Depends on |
|---|---|---|---|---|---|---|
| IB1 | Browse the menu by category (name, price, description, image) | F1 | Diner | Must Have | SM5 | None |
| IB2 | Cart: add, remove, change quantity, live total, survives a page refresh | F1 | Diner | Must Have | SM3, SM5 | IB1 |
| IB3 | Place an order and show its order number | F1 | Diner | Must Have | SM1 | IB2 |
| IB4 | "My orders": this visit's orders with live status | F1 | Diner | Must Have | SM2, SM5 | IB3 |
| IB5 | Kitchen board: table cards, new order within 2 seconds, highlighted | F2 | Staff | Must Have | SM1, SM5 | IB3 |
| IB6 | Change an order's status: Pending, Preparing, Completed; the diner's view updates | F2 | Staff | Must Have | SM2 | IB5 |
| IB7 | Open a table: itemised bill and total | F3 | Staff | Must Have | SM5 | IB3 |
| IB8 | Close table: archive the visit and reset the table | F3 | Staff | Must Have | SM4 | IB7 |
| IB9 | One command starts everything locally | All | Staff | Must Have | SM6 | None |

## Dependencies

- Ordering (IB1 to IB3) comes first in the journey: the kitchen board (IB5, IB6) and the bill (IB7, IB8) both work on placed orders.
- The live updates that SM1 and SM2 need connect the diner's view and the kitchen board.
- The team's project rules settle the build order: a walking skeleton carrying what every capability shares first, then the diner screens and the kitchen board in parallel, then the bill and close.

## Deadline

All items share one deadline: built, tested and signed off within the workshop session of about 5 hours (scope Q3).

## Assumptions & Open Questions

- If the session runs short, the team decides what to cut at the next approval point. Nothing is marked droppable in advance.
- The brief's five open questions stay open until Requirements Analysis.
