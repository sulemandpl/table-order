## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Iteration:** 1
**Verdict Dictated:** no
**Date:** 2026-12-05

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | functional-spec.md, W2 step 4 and W6 step 1; rules.md, BR4.3 and BR6.7 | A screen loads its data over HTTP and then opens the stream. On a first connection it has no last sequence, so the server replays nothing. Any event committed between the HTTP load and the stream opening is lost until the next reload, and the hook hides `stream.hello`'s `lastSequence` from screens. U2 and U3 would each have to work around this, or the hook would have to change after U1. | Define the first-connect rule in U1. For example, the hook treats the first `stream.hello` as a reload signal so each screen loads its data after the stream is open. Or the hook exposes `lastSequence` and screens load only after `connected`. State it in W6 and BR6.7, and test it in U1. | New |
| R-02 | Minor | functional-spec.md, W6 step 3; rules.md, BR4.1 and BR4.3 | The replay-then-live handover is not specified. An event committed after the replay read but before the connection is registered for live events would be neither replayed nor streamed. | Say that the connection registers for live events first, buffers them, replays from the database, then flushes the buffer, skipping any sequence already sent. | New |
| R-03 | Minor | rules.md, BR3.3 and BR3.6; contract-summary.md, C5 `ServerContext.services` | Ordering must open a visit and read item name, price and sold-out state. The C5 services list has no operation for opening a visit or reading menu items, and C5 forbids a component from writing another component's tables (Visit belongs to Tables). The internal calls are not defined. | Define, in the functional spec, the Tables operation that gets or opens a visit and the Menu operation that reads items. Add them to the services list additively. State the call order so Ordering, Tables and Menu have no circular calls. | New |
| R-04 | Minor | rules.md, BR5.8 | The test close route does not say what happens when the table is free or has no open visit. It also does not say the `table.closed` payload must be `{visitId, closedAt}`, which U4 owns. BR2.4's `TABLE_CLOSED` for a closed visit is not mapped to this route. | State the answer for a table with no open visit (for example 409 `TABLE_CLOSED`) and that the event carries the C4 payload. | New |
| R-05 | Minor | rules.md, BR3.9, BR5.1 and BR5.4 | Three gaps in the rules. (1) BR3.9 does not give the check order between a malformed order number, an unknown order, and an invalid step. (2) BR3.9 does not state that a path order number that is not a whole number gives `VALIDATION_FAILED`, which C3 requires. (3) BR5.1 omits `ENABLE_TEST_HOOKS` validation, although W1 step 1 reads it. | Fix the check order (number, body, order exists, step, status), and add the `ENABLE_TEST_HOOKS` values to BR5.1. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| aidlc engine sensor-traceability (functional-design, u1-walking-skeleton) | `{"pass":true,"gaps":[],"orphans":[],"missing_from_table":[],"missing_from_upstream_ids":[],"invalid_entries":[],"invalid_targets":[],"findings_count":0}` | Every upstream item is traced, with no orphans or invalid targets. |

### Summary

The design is consistent with C1 to C6 and with the stories. The entities, rules and workflows agree, and the race handling is sound. The one Major gap is the first-connect catch-up, which U2 and U3 would otherwise have to work around, so it should be fixed in U1. The Minors are specification gaps a developer can close. The verdict is READY with one Major.
