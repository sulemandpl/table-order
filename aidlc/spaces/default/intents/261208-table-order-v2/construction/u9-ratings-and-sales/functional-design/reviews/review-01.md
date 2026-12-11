## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10T06:06:26Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/construction/u9-ratings-and-sales/functional-design/rules.md > BR27.2 (and entities.md > DishToRate.name) | The rating list and top dishes say each row has "the dish's current menu name", but the Menu service answer in C14 (getItemFacts) has no dish name in its documented shape, and U9 may read other components only through services. The only name already reachable is the itemName copied onto each order line (ordering/repository.ts). The source of the name is unstated, and a developer could add a new Menu read, which would be an uncontracted change to U5. | State in BR27.2 and BR29.2 that the name comes from the order line's itemName (say which line wins when the same dish was renamed or swapped), or name the exact existing service call that returns the current name. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/construction/u9-ratings-and-sales/functional-design/entities.md > SalesDay.allCancelled; rules.md > BR29.2 | The Sales row needs "— (every order was cancelled)" (AC11.1.3), but the C18 days response has no field for it (only date, visits, takingsCents, topDishes, avgMinutesToCompleted). SalesDay adds `allCancelled`, which the provider contract does not list, so the contract and the entity disagree for the one consumer, the Sales screen. | Add `allCancelled` to the C18 days response in the shared contract, or derive the message on the screen from visits > 0 together with takingsCents of 0 and no top dishes, and drop the field. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/construction/u9-ratings-and-sales/functional-design/rules.md > BR28.1, BR29.1, BR29.3, BR29.4 and functional-spec.md > Testing Notes | "Local day" and "today" depend on the server's time zone, but the design names no single place that turns an instant into a local YYYY-MM-DD, and no clock the Ratings and Sales parts can use. The only controllable clock in U5 is StaffAccess's private test clock (staff-access/service.ts). Integration tests that rely on a "controllable clock" for midnight edges and "today against yesterday" have nothing to control. DST days that are not 24 hours long are also not covered. | Define one shared helper (own file in U9) for local date and local day bounds, with an injectable now and the server's time zone, and say how tests move it. Add a DST-day case to the unit tests. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/construction/u9-ratings-and-sales/functional-design/functional-spec.md > State Machines, Rating card (Offered to Gone on "new visit opens") and W1 step 7 | The state diagram shows the card going Gone when a new visit opens, but the workflow only detects this on the next read or tap (RATING_NOT_ALLOWED). No live event or trigger is named. The result is that the smileys stay on a diner's screen until a tap fails, which is acceptable for AC10.1.3 if that is the intent, but the diagram implies something more. | Make the diagram match the workflow (the card goes Gone only on a refused read or tap), or name the existing event the card would listen to. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/construction/u9-ratings-and-sales/functional-design/rules.md > BR27.3, BR27.5 | The phone id is accepted as any 8 to 64 character string, so a single person can send many ratings with different ids and push a dish's score, and today's best and worst lists, at will. The design records the id as non-identifying but names no limit. This is a known trade-off of unauthenticated rating, but the team should accept it knowingly. | Record this explicitly as an accepted limit, or add a cheap bound, for example a limit on distinct phone ids per visit. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/construction/u9-ratings-and-sales/functional-design/rules.md > BR30.1, BR30.2 | Tab orders 3 and 4 ("after Specials") and the "<path>/*" route widening for every non-Kitchen tab assume U6, U7 and U8 do not also touch the same tab order numbers or the same lines of client/src/App.tsx. The design says this is "checked again at merge", but U6 to U9 are built in parallel. staffTabs.ts sorts by order and then label, so a clash only reorders tabs, but a second edit of the App.tsx tab route would be a merge conflict. | Pin the order numbers and the one App.tsx line in the shared contract or the Unit's code plan, so that U6, U7 and U8 know not to use them, and make the Sales screen read the date from the address, not from route params, as `Screen` gets only `tableId`. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Stage declares no validation tools | not run | Checked by hand instead |
| traceability.json against rules.md | PASS | All 15 acceptance criteria of US10.1, US10.2, US11.1 and US11.2 are listed. Every target BR id (BR27.1 to BR27.5, BR28.1, BR28.2, BR29.1 to BR29.4, BR30.1 to BR30.4) exists in rules.md. BR31.1 and BR31.2 are covered as reverse N/A entries. |
| Cross-check with contracts C13 to C18 | PASS with notes | Endpoints, error code RATING_NOT_ALLOWED, the ratings.saved event on the staff stream, the C14 additions and the new-file boundaries match. The mismatches are listed above. |

### Summary

The design is implementable from the artifacts: boundaries follow C14 and C17/C18, every acceptance criterion is traced, and the main flows trace end to end. The open points are all Minor: the source of the dish name, the missing `allCancelled` in C18, an unspecified local-day helper and test clock, and some wording on the card state, the phone-id limit and shared-file edits.
