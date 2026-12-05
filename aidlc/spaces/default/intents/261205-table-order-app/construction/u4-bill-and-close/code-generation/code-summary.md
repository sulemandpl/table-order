# Code Summary: U4 `u4-bill-and-close`

U4 builds the **Billing** server component (the bill of a table's open visit, and Close table) and the staff **Table bill** screen at `/staff/tables/:id`, with its confirmation dialog. It finishes stories US4.1, US4.2 and US4.3. First, it fixes the carried-over Cart tab badge finding (R-04 of U2's review).

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The approved plan `code-generation-plan.md` (Steps 1 to 12) and `unit-test-instructions.md`.
- U4's functional design: `entities.md`, `rules.md` (BR1.1 to BR4.2), `functional-spec.md`.
- Contracts C3, C4, C5, C6 and C7 in `contract-summary.md`; the refined mockup `table-bill.html` and `interaction-spec.md`.

## How to run

From the project root (the Bolt's worktree while it is built):
- U4's unit and integration tests: `npx vitest run test/u4-bill-and-close`
- U4's browser tests (this Bolt: `E2E_PORT=6100`, `E2E_DB_FILE=test-results/e2e-db/u4.db`): `npx playwright test e2e/u4-bill-and-close`
- The whole app: `npm test && npm run test:e2e`

## Files created and modified

Created:
- `server/components/billing/service.ts`: `buildBill`, `createBillingService` with `getBill(tx, tableId)` and `closeTable(tx, tableId, visitId)`, and the refusals `TABLE_CLOSED`, `ORDERS_STILL_OPEN` (with `details.openOrders`) and `NO_ORDERS`.
- `server/components/billing/index.ts`: the component U1's platform mounts (C5): `GET /api/tables/:tableId/bill` in a read transaction, `POST /api/tables/:tableId/close` in a write transaction, the table id and body checked before the write lock.
- `client/src/screens/staff/bill/billView.ts`: the four screen states, status words, "Still open" lines, reasons and the dialog text.
- `client/src/screens/staff/bill/closeTable.ts`: every close answer turned into the next state, the refusal alert, and a guard that ignores a second press while "Closing…" is out.
- `client/src/screens/staff/bill/OrderCard.tsx`, `TotalCard.tsx`, `StillOpenBox.tsx`, `ConfirmDialog.tsx`, `Notice.tsx`.
- `test/u4-bill-and-close/`: `fixtures.ts`, `billing.test.ts` (9), `api.test.ts` (7), `bill-view.test.ts` (8), `close-table.test.ts` (6).
- `e2e/u4-bill-and-close/`: `helpers.ts`, `cart-badge.spec.ts` (3), `bill.spec.ts` (6), `close.spec.ts` (3), `mockup-match.spec.ts` (5).

Replaced (U1's placeholders, owned by U4 under C6):
- `client/src/screens/staff/TableBillScreen.tsx` and `TableBillScreen.css`.

Modified outside U4's folders (allowed by the plan):
- `client/src/shell/DinerShell.tsx` (U1): the Cart tab badge fix (Step 1).
- `e2e/u2-diner-screens/mockup-match.spec.ts` (U2): a header comment noting that the badge difference is fixed and where its regression test lives. U2's `left-out` list never listed the badge, so only the comment changed.

`package.json` and every configuration file are unchanged.

## Key implementation decisions

- **Billing uses only U1's services** (`tables.getCurrentVisitId`, `tables.closeVisit`, `ordering.listVisitOrders`, `liveUpdates.publish`) inside U1's transactions. The close checks, closes and publishes `table.closed` with `{ visitId, closedAt }` in one `BEGIN IMMEDIATE` transaction, so a refusal or a rollback changes nothing and publishes nothing.
- **The bill lists orders oldest first** (BR1.1), although `table-bill.html` draws them newest first. The mockup match compares words, and the order is recorded as "not compared" in its `left-out.json`.
- **The confirmation keeps the visit and total it was opened for.** A live reload under an open dialog does not change what is confirmed, so a placement that lands while the dialog is open is refused by the server with `ORDERS_STILL_OPEN` and named in the alert (BR2.2, BR3.6).
- **The refusal alert names each order with its status from the reloaded bill**: "New order #19 arrived just now and is still Pending. The table stays open."; any other refusal shows the server's sentence.
- **The Cart badge** reads the menu (`GET /api/menu`) in the shell on opening and on every `stream.reload`, and applies `item.availability_changed` live. It counts the same lines as the Cart's "Total · N items": a line whose item is sold out or no longer on the menu is left out. Until the menu has loaded, every line counts. The shell does not import U2 code; it keeps its own small availability map.
- **Styles**: U1's tokens already carry the mockup's bill classes; `TableBillScreen.css` adds only hover lifts, a soft fade-in, the skeleton sizes, a narrow-window stack and a full motion stop under `prefers-reduced-motion`.

## Test coverage summary

| Suite | Tests | Result |
|---|---|---|
| U4 Vitest (`test/u4-bill-and-close`) | 30 | all pass |
| U4 Playwright (`e2e/u4-bill-and-close`) | 17 | all pass |
| Whole Vitest suite (`npm test`) | 170 | all pass; 95.76% line coverage |
| Whole Playwright suite (`npm run test:e2e`, U1 to U4) | 104 | all pass |

U4's browser tests cover: the bill with two orders and a cancelled one left off; "Close table" disabled with "Still open" and the bill turning ready live; a free table; Cancel and Escape with the focus trap and focus returning to "Close table"; the all-cancelled $0.00 close; reduced motion; a real close returning to the board where the table shows Free, and an open diner phone resetting within 2 seconds and staying empty after a refresh; a placement landing while the dialog is open; "Closing…" while the request is out; the Cart badge regression.

The mockup match covers all five states of `table-bill.html` (open orders, all finished, confirm, refused, no orders). Every screenshot pair in `test-results/mockup-match/u4-bill-and-close/` was looked at. One difference U4 owns was fixed: the "Every order is finished." box drew a shadow and extra padding the mockup does not have (a selector less specific than U1's `.notice`); `TableBillScreen.css` now matches it.

## Deviations from the plan

- **U1's platform test updated for the new component.** `test/u1-walking-skeleton/platform.test.ts`, line 164, expected the real component list to be exactly `['live-updates', 'menu', 'ordering', 'tables']`. Contract C5 and BR2.5 make Billing a new folder under `server/components/`, so the expected list is now `['billing', 'live-updates', 'menu', 'ordering', 'tables']`. This one-line change follows the approved contract; the test's checks are otherwise unchanged.
- `billing.test.ts` has 9 tests and `bill-view.test.ts` 8, one more each than the plan's estimate.

## Review findings fixed

- **R-04 (U2's review, carried over):** the Cart tab badge counted a sold-out line (5 where `cart.html` shows 4). Fixed in `client/src/shell/DinerShell.tsx` (`badgeCount`, the menu availability load and the live update).

- **Code review (iteration 1, READY), three Minor findings, all fixed:**
  - `client/src/shell/DinerShell.tsx`: when the menu fetch for the badge failed, the badge could disagree with the Cart total until the next reload. It now tries again up to two more times (after 2 s and 4 s), and the timer is cleared when the screen closes.
  - `client/src/screens/staff/TableBillScreen.tsx`: a close with no answer to act on now gives the "Close table" button back instead of leaving it on "Closing…". After a successful close the button stays disabled until the page moves to the board, on purpose.
  - `test/u4-bill-and-close/billing.test.ts`: a new check pins that a visit id that never existed, on a free table, is refused with TABLE_CLOSED, as the spec says.

## Bugs found by the tests and fixed

- **The Cart badge counted a sold-out line** (R-04). What went wrong: the badge summed every cart line, while the Cart's total leaves sold-out lines out, so the two disagreed. Fixed in `client/src/shell/DinerShell.tsx` (the `badgeCount` function and the availability map in `DinerFrame`). Regression test: "regression: the Cart badge leaves out a sold-out line, as the Cart's total does" in `e2e/u4-bill-and-close/cart-badge.spec.ts`, checked to fail before the fix (it read "5, 5 items" where 4 was expected).

No other bug was caught by the tests during this build.

## Assumptions & Open Questions

- The board's Free state after a close is also checked in the combined run after the merge, as U4's definition says; U4's own `close.spec.ts` already checks it.
