## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Iteration:** 1
**Verdict Dictated:** no
**Date:** 2026-12-05

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261205-table-order-app/construction/u4-bill-and-close/functional-design/rules.md > BR3.2; functional-spec.md > W4 step 2 | The order card's table is described as "Item / Price / Amount". The mockup table-bill.html has four columns: Item, Qty, Price, Amount, and AC4.1.1 asks for quantities. As written, the quantity column could be left out, and the mockup-match spec would then fail on the Qty heading. | Change BR3.2 and W4 to list the columns as Item, Qty, Price, Amount, and say that each line shows its quantity. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261205-table-order-app/construction/u4-bill-and-close/functional-design/rules.md > BR3.6; contract-summary.md > C7 409 | BR3.6 words the alert "New order #19 arrived just now and is still Pending", but the shape of details.openOrders is not pinned. In the bill, openOrders is a list of numbers, so the refused-close alert has no status to name. The same list could also carry objects with a status. | State that details.openOrders is a list of order numbers, as on the bill. Say that the alert's status word comes either from the reloaded bill or from a status added to the details. Pick one. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261205-table-order-app/construction/u4-bill-and-close/functional-design/rules.md > BR3.2 | "Cancelled orders are left off the bill." shows "when orders were cancelled". The mockup shows it in the Table 3 state, which has no cancelled order. The condition (orderCount greater than the listed orders) is not written down, and a mockup-match fixture could disagree with it. | Write the condition as orderCount greater than orders.length. Decide whether the mockup-match fixture for that state includes a cancelled order, or whether the note always shows. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261205-table-order-app/construction/u4-bill-and-close/functional-design/functional-spec.md > State Machines, Table bill screen; rules.md > BR2.4 | The all-cancelled table (orderCount above 0, no listed orders, canClose true) goes to ReadyToClose. No rule says what the screen shows: an empty order list, the "Every order is finished." line, a $0.00 total and the cancelled note. | Add one line to BR3.2 or BR3.5 for this state: what is shown in place of the order cards, and that the dialog reads "The bill of $0.00". | New |
| R-05 | Minor | aidlc/spaces/default/intents/261205-table-order-app/construction/u4-bill-and-close/functional-design/rules.md > BR2.1; functional-spec.md > What U4 Tests Prove | NO_ORDERS is checked last, but U1 opens a visit in the same transaction as its first order. A free table has no open visit and answers TABLE_CLOSED first, so NO_ORDERS cannot happen in normal use. The test list says "every close refusal, in its order". | Say that NO_ORDERS is a defensive check. Say how the server test reaches it, for example with a visit row set up directly in the test database. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261205-table-order-app/construction/u4-bill-and-close/functional-design/rules.md > BR3.2, BR3.4 | The mockup also has the heading "Table <n> bill", a "Back to the kitchen board" link in the no-orders state, and per-order rows in the total card (Order #11 / $16.50). The rules mention none of them. | Add these elements to BR3.2 and BR3.4 so the mockup-match spec and the screen agree. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Cross-check of C7, C4 and U1's services | PASS with notes | The check order (TABLE_CLOSED, ORDERS_STILL_OPEN, NO_ORDERS) and the payloads match C7. The `table.closed` payload `{visitId, closedAt}` matches C4. closeVisit, getCurrentVisitId, listVisitOrders (oldest first, cancelled orders included) and withWriteTransaction exist in U1's code with the shapes the design uses. |
| Cross-check of traceability.json | PASS | AC4.1.1 to AC4.3.3 are all mapped to rules. AC4.3.x depends on U1's reset (BR4.1). |
| Race with a placement (FR10.7) | PASS | The single write lock serialises the close and the placement, and both outcomes are covered (BR2.2, W3). |

### Summary

The design is implementable. It matches C7, C4 and U1's services, and the close/placement race is handled by the write lock. One Major finding: the bill's line table drops the Qty column that the mockup and AC4.1.1 require. The Minor findings cover the unpinned details.openOrders shape, the cancelled-note condition, the all-cancelled screen state, a NO_ORDERS check that normal use cannot reach, and some mockup elements the rules do not list. With at most 2 Major findings the verdict is READY, but the Qty column should be fixed before Code Generation.
