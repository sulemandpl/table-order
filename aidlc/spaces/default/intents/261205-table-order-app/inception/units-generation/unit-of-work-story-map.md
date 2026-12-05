# Unit Story Map

Each story from `stories.md` is mapped to the Units that build part of it. Every Unit named on a row traces that story's acceptance criteria in its Functional Design. A story's manual test cases are run at the sign-off of the last Unit on its row (project rules).

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The decomposition plan was approved as written. [Q1]

## Story Map

| Story | Unit ID | Directory | Manual tests run at | What each Unit builds |
|---|---|---|---|---|
| US1.1 | U1; U2 | u1-walking-skeleton; u2-diner-screens | U2 | U1: menu API, "Table not found" in the shell. U2: Menu screen with category pills |
| US1.2 | U1; U2 | u1-walking-skeleton; u2-diner-screens | U2 | U1: sold-out marks and the availability event. U2: "Sold out" on the Menu, live |
| US1.3 | U1; U2 | u1-walking-skeleton; u2-diner-screens | U2 | U1: the cart store with the 20 limit. U2: "+ Add", the Cart screen and its states |
| US1.4 | U1; U2 | u1-walking-skeleton; u2-diner-screens | U2 | U1: the cart kept on the device, per table. U2: restored cart and sold-out line on screen |
| US1.5 | U1; U2 | u1-walking-skeleton; u2-diner-screens | U2 | U1: place order with idempotency. U2: Place order, Placing…, Order placed, not placed |
| US1.6 | U1; U2 | u1-walking-skeleton; u2-diner-screens | U2 | U1: sold-out check at placement. U2: the "just sold out" message and cart update |
| US2.1 | U1; U2 | u1-walking-skeleton; u2-diner-screens | U2 | U1: list orders, events, catch-up. U2: My orders with live status |
| US2.2 | U1; U2 | u1-walking-skeleton; u2-diner-screens | U2 | U1: cancel with first-wins. U2: Cancel order and cancel refused |
| US3.1 | U1; U3 | u1-walking-skeleton; u3-kitchen-board | U3 | U1: board query, events, catch-up. U3: the board with the New highlight |
| US3.2 | U1; U3 | u1-walking-skeleton; u3-kitchen-board | U3 | U1: forward-only, first-wins moves. U3: move buttons and the "already moved" toast |
| US3.3 | U1; U3 | u1-walking-skeleton; u3-kitchen-board | U3 | U1: sold-out marks kept across restarts. U3: Menu availability panel |
| US4.1 | U4 | u4-bill-and-close | U4 | U4: Billing and the Table bill screen |
| US4.2 | U4 | u4-bill-and-close | U4 | U4: Close table, confirmation and refusals |
| US4.3 | U1; U4 | u1-walking-skeleton; u4-bill-and-close | U4 | U1: the diner reset on "This table was closed" and the visit check. U4: the close that triggers it |
| US5.1 | U1 | u1-walking-skeleton | U1 | U1: one-command start, seed, data kept across restarts |

## Stories Spanning Several Units

- Every diner and kitchen story (US1.1 to US3.3) spans U1, which holds the server rules and events, and the Unit that builds its screen.
- US4.3 spans U1, which resets the phone, and U4, which closes the table. It is tested at U4.

## Order Within Each Unit

| Unit | Order |
|---|---|
| U1 | Platform and storage, then Menu and Tables with seed data, then Ordering, then LiveUpdates, then the diner and staff shells, then the end-to-end test (US5.1, then the server side of the rest) |
| U2 | Menu screen (US1.1, US1.2), then Cart (US1.3, US1.4), then placing (US1.5, US1.6), then My orders (US2.1, US2.2) |
| U3 | Board (US3.1), then status moves (US3.2), then Menu availability (US3.3) |
| U4 | Billing and the bill (US4.1), then Close table (US4.2), then the end-to-end close reset (US4.3) |

## Coverage Check

- All 15 stories are assigned. None is unassigned.
- Every Unit has rows:
  - U1: 13
  - U2: 8
  - U3: 3
  - U4: 3
- Manual test cases run where each story finishes:
  - U1: US5.1
  - U2: US1.1 to US2.2
  - U3: US3.1 to US3.3
  - U4: US4.1 to US4.3
