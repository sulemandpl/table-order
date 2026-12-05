## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Iteration:** 1
**Verdict Dictated:** no
**Date:** 2026-12-05

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261205-table-order-app/construction/u3-kitchen-board/functional-design/rules.md > BR1.3 (table.closed) and frontend-components.md > Interaction Flows (Live events) | The table.closed event carries only visitId and closedAt, with no tableId in its data. The design says "table.closed empties its card to Free" without saying how the card is found. A developer has to guess that the card is matched by its visitId. | State that the board finds the card whose visitId equals the event's visitId (or use the envelope's tableId), and sets that card's visitId to null and its orders to empty. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261205-table-order-app/construction/u3-kitchen-board/functional-design/rules.md > BR1.1 trigger and BR1.6 | The board loads only once the shell's live status `ready` is true, and `ready` means stream.hello has arrived. If the staff stream never connects, for example the server is down at page open, the board shows skeleton cards forever. The "We couldn't load the board" state can then never be reached. A first connection also emits stream.reload with reason first-connect right after hello, so the board would load twice. | Say what the board shows while not ready (for example the skeleton plus the shell's reconnecting banner, or a direct first load that does not wait for `ready`). Say that a first-connect reload does not trigger a second load, or that one load is enough. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261205-table-order-app/construction/u3-kitchen-board/functional-design/rules.md > BR1.3 and functional-spec.md > W2 and State Machines | Two live-event cases are not covered. (a) order.status_changed or order.cancelled arrives for an order number the board does not hold, because an order.placed was missed. The design does not say to reload. (b) order.placed arrives for a table whose card is Free: its visitId is null, so the card needs the event's visitId. The ticket state machine also has no Moving to Cancelled transition, while STATUS_CONFLICT with currentStatus CANCELLED is possible. | Add one line to BR1.3: an event for an unknown order number triggers a board reload; order.placed sets the card's visitId from the order. Add the Cancelled outcome to the Moving transitions. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261205-table-order-app/construction/u3-kitchen-board/functional-design/rules.md > BR1.1 and frontend-components.md > Props and State | The C3 board answers with each table's orders oldest first, but the design shows tickets newest first and does not say that the client does the sorting (by placedAt or number). The failure to load a board a second time, after the board is already shown (a stream.reload or a failed-move reload that errors), is also unspecified: it is not said whether the old board stays on screen. | State that the client sorts tickets newest first. State that a failed reload keeps the last good board and shows the notice with "Try again". | New |
| R-05 | Minor | aidlc/spaces/default/intents/261205-table-order-app/construction/u3-kitchen-board/functional-design/rules.md > BR2.3 | When STATUS_CONFLICT reports currentStatus CANCELLED, the toast "Order #<n> was already moved" is not quite true (the diner cancelled it). The mockup wording only covers the race between two staff screens. | Either accept the wording for the cancel case and note it, or add a short alternative sentence. No design change is needed beyond the note. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261205-table-order-app/construction/u3-kitchen-board/functional-design/traceability.json > reverse | BR1.4 to BR4.3 are listed as "N/A" in the reverse list although each cites a source in rules.md (FR6.1, NFR5, NFR6). This hides that FR6.1 and the NFRs are covered by U3. | Give those rows a real target such as the requirement ID they implement, or add a note on why N/A is used. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Manual cross-check of AC3.1.1 to AC3.3.4 against rules.md and traceability.json | All 12 criteria are mapped; AC3.3.4 is correctly delivered by U1 | Coverage is complete. |
| Cross-check of error codes, event names, and endpoints against contract-summary.md C1, C3 and C4 | STATUS_CONFLICT with details.currentStatus, VALIDATION_FAILED, ORDER_NOT_FOUND, ITEM_NOT_FOUND, order.placed, order.status_changed, order.cancelled, table.closed, item.availability_changed and stream.reload all match; the request bodies `{ from, to }` and `{ soldOut }` match | No contract contradiction. |
| Cross-check against client/src/shell/ShellContext.tsx and StaffShell.tsx | HeaderSlot name="actions", useShellEvents and useShellLive exist as described; the shell shows the Live chip, the banner and the reconnecting chip | The Shell Integration section is accurate. |
| Cross-check against kitchen-board.html | "★ New" on every Pending ticket (#16, #17, #18), counts and move buttons match | Mockup wording agrees with the design after the Q1 change. |

### Summary

The design covers every acceptance criterion of US3.1 to US3.3 and agrees with contracts C1, C3, C4 and C6 and with the U1 shell as built; there is no Critical or Major finding. The Minor findings are small gaps a developer would have to guess at (matching table.closed to a card, the not-ready and failed-reload states, unknown-order events); fix them in the design or settle them in the code plan.
