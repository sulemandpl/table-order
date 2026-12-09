## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-09
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-order-v2/inception/contract-design/contract-summary.md > C16 `POST /api/recovery/marks` and RecoveryOffer | Marks answer says "one per affected open order", but RecoveryOffer carries a single `lineId`. An open order can hold two active lines of the same dish (different options, FR5.3 always makes a new line for a dish with options). It is not stated whether such an order gets one offer per line or one offer per order. Nor is it stated how an answer applies when an order holds the dish on two lines. | State the rule: one offer per affected line. Make `GET offers` and the answer route address a line. Alternatively, give the offer a list of line ids and say the swap or remove applies to all of them. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-table-order-v2/inception/contract-design/contract-summary.md > C14 `ordering.swapLine` / `removeLine`, C10 `OrderLine.state`, C13 `order.line_swapped` | (a) `swapLine` "refuses a dearer line" (FR8.8) but no error code is listed in ErrorCodeV2. `removeLine` on a Completed or Cancelled order is also unspecified. (b) Swap identity is unclear: `oldLineId` implies the new line gets a new `lineId`, while `state: changed` reads as the same line being marked. It is not said whether the old line stays on the order as `removed` or is replaced. This affects totals, the "Changed" mark, and the C17 ratings and C18 sales reads. | List the error code for a dearer swap, a swap to a sold-out or unavailable dish, and a change to a finished order. Say that a swap replaces the line in place with a new `lineId` and `state: changed`, and that the old line is not kept. | New |
| R-03 | Minor | contract-summary.md > C12 and ErrorCodeV2 `CALL_ALREADY_OPEN` | The code is declared "used only for a stale Done", but C12 says Done on a done call answers 200 with the same call. The code therefore has no producer, and Q7 requires the tests to check every code listed. | Remove the code, or define the one case that returns it. | New |
| R-04 | Minor | contract-summary.md > C16 RecoveryOffer / C13 `recovery.settled` | The mapping from the diner `choice` (swap, remove, wait) to `status`/`outcome` is implicit. The result of the 5-minute timeout for an `unavailable` offer (removed or kept?) and for a `delayed` one is not stated. `order-finished` is not tied to cancels. | Add a small table: choice or timeout, then status and outcome, by offer kind. | New |
| R-05 | Minor | contract-summary.md > C13 and C15 `useLiveEvents` / `client.ts` | The staff stream answers 401 before it opens. A browser EventSource cannot read that status or body, so the C15 rule that only the ApiError and `staff.signed_out` send the shell to the PIN screen leaves a gap. A reconnect after the 12-hour expiry, or a first connect, would only look like "Reconnecting". | Say the live client calls `GET /api/staff/session` when a staff stream fails to open, and goes to the PIN screen if `signedIn` is false. | New |
| R-06 | Minor | contract-summary.md > C8 | The lock-out wait is 30 seconds in FR1.5 but the contract does not give `waitSeconds` or the counting window. It also does not say whether the count is by the connection address in development behind the Vite proxy, where every request comes from loopback. `STAFF_PIN` handling (FR1.3) is not part of any contract. | State the 30-second value and the counting rule, and that start-up validation of `STAFF_PIN` belongs to StaffAccess. Say whether `POST` while already signed in issues a new cookie. | New |
| R-07 | Minor | contract-summary.md > C14 `tables` / `billing` (U9 adds and owns) | U9 edits Tables and Billing, components whose provider is U5. This is not a cross-unit consumption, so U6-U9 independence holds. But it is an exception to "provider owns the spec" and touches shared service typing. | Name the exact files U9 may add to, and say that U5 must not define these two methods, so there is no merge conflict. | New |
| R-08 | Minor | contract-summary.md > C15 slots | Several fillers per slot are allowed, for example `app-overlay` (U6 and U8) and `cart-add-notice` (props `onConfirm`, `onBack`). The rule for combining them is missing, for example whether all notices must confirm. `my-orders-line` is called "My orders card" in unit-of-work-dependency.md. | Say how multiple fillers combine for `cart-add-notice`. Align the slot name in both files. | New |
| R-09 | Minor | contract-summary.md > C10 and C11 | It is not stated whether a diner cancel (v1 C3) of a Pending order returns any special portions taken, and whether the C18 takings read excludes `removed` lines. | State both rules, or record them as owned by Functional Design. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| None run | The brief lists no validation tool for this stage. Checked by hand against the dependency file, FR/NFR text, v1 C1-C7 error codes and C4 stream rules | The boundaries and the staff-route list were cross-checked by reading. |

### Summary

The contracts are broadly complete and consistent with v1 (error codes, event envelope, `tableId` rules, `TABLE_CLOSED`/`ITEM_NOT_FOUND` reuse). All Q1-Q7 answers are honoured. U6-U9 build against U5's contracts alone: the only U8/U9 contracts (C16-C18) are consumed inside their own unit, and `ratings.saved` and the Recovery events are pre-registered in U5. Two Major gaps should be fixed before Functional Design: the per-line scope of a recovery offer, and the swap semantics and error codes. Staff and diner-answer routes are adequately guarded for a restaurant-network app.
