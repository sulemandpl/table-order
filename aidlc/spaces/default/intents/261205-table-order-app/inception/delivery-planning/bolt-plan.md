# Bolt Plan

A Bolt is one build pass over one Unit of Work, ending in something that runs and is tested. The Table Order app is built in 4 Bolts, one per Unit, as the team's project rules require.

| Bolt | Name | Unit | Builds after | Code Generation timebox | Parallel test port |
|---|---|---|---|---|---|
| 1 | Walking skeleton | U1 `u1-walking-skeleton` | — (first, on its own, in the main folder) | 45 min | 3100 (main folder) |
| 2 | Diner screens | U2 `u2-diner-screens` | Bolt 1 signed off and committed; in parallel with Bolt 3 | 30 min | 4100 |
| 3 | Kitchen board | U3 `u3-kitchen-board` | Bolt 1 signed off and committed; in parallel with Bolt 2 | 30 min | 5100 |
| 4 | Bill and close | U4 `u4-bill-and-close` | Bolts 2 and 3 merged and signed off; on its own | 25 min | 6100 |

Order: Bolt 1 alone, then Bolts 2 and 3 in parallel (each in its own git worktree), then Bolt 4 alone.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The verification command `npm test && npm run test:e2e` was approved for every Unit checkpoint. [Q1]
- The Units, the edge block and the story map come from `unit-of-work.md`, `unit-of-work-dependency.md` and `unit-of-work-story-map.md`.
- The contracts come from `contract-summary.md`.
- The requirements each Bolt proves come from `requirements.md` (FR1 to FR11, NFR1 to NFR9). The server components each Bolt builds come from `components.md`.
- The team's project rules (`aidlc/spaces/default/memory/project.md`) set the 4 Bolts, their order, the timeboxes and the ports.

## Bolt 1: Walking skeleton (U1 `u1-walking-skeleton`)

- **Walking skeleton:** yes. A walking skeleton is the smallest working slice of the app that runs end to end through every integration point.
- **Builds:**
  - Platform, Menu, Tables, Ordering and LiveUpdates on the server;
  - contracts C1 to C6;
  - the diner and staff shells, with a placeholder file for each screen.
- **Proves:**
  - one command starts the app with the seed;
  - storage keeps orders and sold-out marks across a restart;
  - the order API refuses what it must;
  - the live stream reaches both shells and catches up after a drop;
  - the server works from a dot-folder, so the parallel worktrees can run it.
- **Definition of Done:**
  - `npm test && npm run test:e2e` passes, with 80% line coverage;
  - the U1 mockup match passes for the tab bar, the headers, "Table not found", "This table was closed" and the reconnecting banner;
  - the code review findings are fixed;
  - US5.1's manual test case passes in the browser;
  - the team signs off, and the approved work is committed.
- **Confidence hypothesis:** the shared contracts are enough for U2 and U3 to be built at the same time without touching each other's files.
- **Expected demo:**
  1. Run `npm install && npm start`.
  2. `/table/5` shows the diner shell with its tab bar, and `/table/99` shows "Table not found".
  3. `/staff` shows the staff shell with "● Live".
  4. An order placed through the API appears on the event stream, and moving it to Preparing reaches the diner stream.
  5. After a restart the order is still there.

## Bolt 2: Diner screens (U2 `u2-diner-screens`)

- **Walking skeleton:** no.
- **Builds:** the Menu, Cart and My orders screens in their own files, against C1, C2, C3, C4 and C6.
- **Definition of Done:**
  - all tests pass in the worktree on `E2E_PORT` 4100 with its own `DB_FILE`;
  - the U2 mockup match passes for every state of `menu.html`, `cart.html` and `my-orders.html`;
  - after the merge, the checkpoint routine passes in the main folder;
  - the manual test cases of US1.1 to US2.2 pass;
  - the team signs off.
- **Confidence hypothesis:** a diner can order from the table and follow the order live, at 360 px, using only U1's contracts.
- **Expected demo:**
  1. On `/table/5` at phone width, use the category pills and add items with "+ Add".
  2. Place the order, then see it under My orders.
  3. Watch its status change live when staff move it.

## Bolt 3: Kitchen board (U3 `u3-kitchen-board`)

- **Walking skeleton:** no.
- **Builds:** the Kitchen board and the Menu availability panel in their own files, against C1, C2, C3, C4 and C6.
- **Definition of Done:**
  - all tests pass in the worktree on `E2E_PORT` 5100 with its own `DB_FILE`;
  - the U3 mockup match passes for every state of `kitchen-board.html`;
  - after the merge, the checkpoint routine passes in the main folder;
  - the manual test cases of US3.1 to US3.3 pass;
  - the team signs off, together with Bolt 2.
- **Confidence hypothesis:** staff see new orders within 2 seconds, and two screens moving the same order always agree.
- **Expected demo:**
  1. On `/staff`, watch an order from `/table/5` arrive highlighted.
  2. Move it to Preparing, then to Completed.
  3. Mark an item sold out and see it on the diner's Menu.

## Bolt 4: Bill and close (U4 `u4-bill-and-close`)

- **Walking skeleton:** no.
- **Builds:**
  - Billing as a new server module (C5, C7);
  - the Table bill screen in its own file (C6).
- **Build order:** U4's edges to U2 and U3 are build-order edges only. Its code uses only U1.
- **Definition of Done:**
  - `npm test && npm run test:e2e` passes in the main folder;
  - the U4 mockup match passes for every state of `table-bill.html`;
  - the code review findings are fixed;
  - the manual test cases of US4.1 to US4.3 pass;
  - the team signs off.
- **Confidence hypothesis:** a close and a new order at the same moment never both half-apply, and every open phone at the table resets within 2 seconds.
- **Expected demo:**
  1. Open `/staff/tables/5` and check the bill and its total.
  2. Complete the open orders, then close the table and confirm.
  3. See the board show Table 5 as Free.
  4. See a phone left on `/table/5` show "This table was closed".

## Construction Settings

- **Iteration:** stage-major. Functional Design runs for every remaining Unit first, then there is one grouped code-plan approval, then the build.
- **Execution:** swarm (parallel worktrees) for Bolts 2 and 3. The AI sets both after this stage's gate, when the team asks for this build order.
- **Verification command:** `npm test && npm run test:e2e`, used at every Unit checkpoint.
- **Fallback:** if the parallel build fails, the team says "build them one at a time instead". The approved plans are kept.

## Assumptions & Open Questions

- The timeboxes are for Code Generation only. The dashboard's targets come from its own fixed plan.
- Bolt 4 uses test port 6100 if it runs in a worktree; built in the main folder, it uses 3100.
