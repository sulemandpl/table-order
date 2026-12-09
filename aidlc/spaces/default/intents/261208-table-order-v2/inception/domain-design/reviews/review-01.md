## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-09
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-order-v2/inception/domain-design/components.md > component Tables (marked "v1, unchanged") and Billing responsibilities | Tables is marked unchanged, yet SalesReport, Ratings and Billing need new Tables answers: visits closed in a time range, whether a visit is the table's latest, and a closed visit's billed dishes and total. v1's Billing computes the bill of an open visit, and nothing says it can bill a closed one. A Unit that builds Ratings or SalesReport cannot tell who adds these. | Mark Tables "v1, changed" and list the added queries, or say where they live. State that Billing can compute a closed visit's bill, with the same rules as an open one. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-table-order-v2/inception/domain-design/components.md > StaffAccess and LiveUpdates behaviour; decisions.md > ADR-009 | The check is made when the staff stream connects. A stream already open stays open after Sign out or after the 12-hour expiry. This contradicts FR1.4 ("Sign out ends it at once") and FR1.2 (staff data only with a sign-in), and ADR-009 claims signing out is immediate. | Add a rule that LiveUpdates closes staff streams whose session ended or expired, and re-checks the session on each delivery or on a timer. Add it to LiveUpdates' dependencies and behaviour. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/domain-design/components.md > Ordering depends_on Specials; Specials depends_on Menu | Ordering calls Specials (take portions) and Specials calls Menu. One file, Ordering, is also changed by options, swap and remove, portions and the staff guard. Parallel Units will collide there, and Ordering's special handling forces the Specials Unit to land first. | Say that Ordering owns a small "reservation" hook that Specials registers, the same inversion as the Recovery listener, or tell Units Generation to build Ordering's changes in one Unit. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/domain-design/components.md > Ordering behaviour and decisions.md > ADR-012 | Recovery registers a listener with Ordering. The catalogue does not declare it, and it names "status changes" while ADR-012 also promises closing offers on cancel. A cancel is not clearly a status change, and the diner cancel path is unclear. | Name the listener hook as an Ordering offering, and list cancel and last-line-removed as events it must emit. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/domain-design/components.md > Recovery behaviour | The diner's recovery answer route is open, but the design never says the server checks that the offer belongs to the answering phone's table and visit. A phone could answer another table's offer by id. | Add a check that the offer's order belongs to the table and open visit of the request. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/domain-design/components.md > StaffAccess (SignInAttempts, cookie) | Three gaps. Counting wrong PINs per network address is wrong behind a proxy, and the design does not say which address is used. The SignInAttempts and expired StaffSession rows have no cleanup. The cookie is "SameSite" without Strict or Lax being named. | State the address source (the socket address, not a forwarded header) and the SameSite value, and add periodic deletion of expired rows. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/domain-design/components.md > Platform data steps | The order of one-time steps across components is not defined. The special dishes need Menu's step first, and Recovery and Ratings need the lines table. The AppMeta key naming is not specified either. | State a fixed component order for the step pass, or have each step declare a prerequisite. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/domain-design/traceability.json | Coverage lists only story IDs. FR1 to FR13 and NFR1 to NFR9 are traced only in the prose table in components.md. Some targets are entities, not components (for example US1.2 maps to StaffSession). | Add requirement IDs to the coverage list, or confirm the prose table is the record. Map each story to its owning component as well as its entity. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Manual catalogue check (no tool run) | Names unique, every depends_on has a matching dependents entry, each entity has one owner, references resolve, no cycles found | Well-formed. The Ordering-to-Recovery listener is the only edge not declared, and it points away from Recovery. |
| Manual ADR check | ADR-007 to ADR-018 each have Context, Decision, Consequences and Alternatives Rejected | Pass. |
| Manual question check | Q1 to Q12 answers are all honoured by the design | Pass. |

### Summary

The catalogue is well-formed, acyclic and honours every team answer. All 31 stories and the requirements land on a component. The two Major findings are about boundaries that Units Generation and Contract Design would otherwise have to guess: the Tables and Billing additions for closed visits, and the staff stream outliving a sign-out. Neither blocks approval, but both are cheap to fix now.
