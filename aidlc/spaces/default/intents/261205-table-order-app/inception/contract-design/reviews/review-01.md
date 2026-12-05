## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Iteration:** 1
**Verdict Dictated:** no
**Date:** 2026-12-05

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | contract-summary.md, C3 Order API, POST /api/tables/{tableId}/orders | The retry-safe key (FR3.4) does not say what happens when a key is reused with a different table or a different cart. Two developers would guess differently (replay the first order, or refuse). | State the rule, for example: a key already stored answers with the first order only when the table matches. Otherwise it answers VALIDATION_FAILED. Pin it in U1's tests. | New |
| R-02 | Minor | contract-summary.md, C6 Screen Shell Contract, SharedClientModules | U1 owns only tokens.css. Nothing says where U2, U3 and U4 put their screen styles, so Bolts 2 and 3 could both edit one shared stylesheet or global CSS file. The contract also lists no shared server-test helper or fixture file, which are likely shared files. | Add a rule that each Unit's styles live in its own files (for example a CSS module beside its screen, or `screens/<area>/<Screen>.css`). Name the shared test helpers U1 creates, or say each Unit keeps its own. | New |
| R-03 | Minor | contract-summary.md, C6, useLiveEvents | The hook returns only `{ connected }` and calls `onEvent`. C4 requires clients to react to `stream.reload` (reload over HTTP, and re-check the visit on a diner phone). It is not stated whether `stream.reload` reaches `onEvent` or is handled inside the hook. U2, U3 and U4 would each implement reload differently. | Specify that `stream.reload` is passed to `onEvent`, or add an `onReload` argument. Also say that the hook enforces the "skip sequence not above last applied" rule, or that each consumer does. | New |
| R-04 | Minor | contract-summary.md, Error codes and operation responses (C3 cancel, C3 status, C7 bill, C7 close) | The error list is complete as a set. But the per-operation responses omit the 400 VALIDATION_FAILED case for a non-integer `{number}` and for a missing or non-string `visitId`, which NFR5 requires. They also do not say whether a malformed order number is ORDER_NOT_FOUND or VALIDATION_FAILED. The summary does not say which of the C7 close checks (NO_ORDERS, ORDERS_STILL_OPEN, TABLE_CLOSED) comes first when several apply. Unknown `/api` routes, wrong methods and malformed JSON bodies are not tied to ErrorBody. | Add the 400 responses. Fix one order of checks for close (visit, then still-open, then no-orders). Say that unknown `/api` routes answer 404 in ErrorBody, and that malformed JSON answers VALIDATION_FAILED. | New |
| R-05 | Minor | contract-summary.md, Contract Ownership Rules, Timeouts | The text claims the 1 to 5 second back-off "keeps NFR2's 2-second catch-up". A back-off that can wait up to 5 seconds after the network returns can show the current state later than 2 seconds after the network is back. NFR2 only holds if the 2 seconds count from the moment the reconnect succeeds. | Either state that NFR2's 2 seconds run from the successful reconnect (replay is immediate on connect), or cap the back-off at 1 or 2 seconds on the local machine. | New |
| R-06 | Minor | contract-summary.md, C2 visits endpoint and C5 services.tables | A visit id that never existed returns TABLE_NOT_FOUND. This blurs two cases: a wrong table (a real error) and an unknown visit (treated as closed). `closeVisit` is called by U4 and owned by U1, but nothing tells U4 what it does on an already-closed visit. | Document that a closed visit answers 200 with `open: false`, and that `closeVisit` on a closed visit throws a defined AppError (TABLE_CLOSED). Optionally use `open: false` for an unknown visit instead of 404. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Manual cross-check of the four spec blocks (ErrorBody, C1 to C3 and C7 OpenAPI, C4 AsyncAPI, C5 and C6 shared schemas) | No contradictions found | The Order shape, the status enums, the event payloads and the error codes agree. Every status code listed in C1 to C3 and C7 maps to a code in ErrorBody. |
| FR cross-check (FR3.4, FR5.2, FR7.3, FR10.2, FR10.3, FR10.6, FR10.7, FR1.4, NFR2, NFR5) | Covered | Replay, first-wins (STATUS_CONFLICT), the close race (ORDERS_STILL_OPEN and TABLE_CLOSED) and `table.closed` reset are all pinned by the contracts. |
| Parallel-build check | Pass, with the Minor on styles | C5 lets U4 add only `server/components/billing`. C6 gives each screen its own file, so Bolts 2 and 3 do not edit the same lines. |
| Missing-operation check against the mockup screens | None missing | The menu, cart, my orders, board, availability panel and bill header are all served by C1, C2, C3 and C7. |

### Summary
The contracts are consistent with the requirements and with each other, and each consumer Unit can be built against them in parallel. I found no Critical or Major gaps. The Minor points are unstated rules a developer would otherwise guess: key reuse, style and fixture file ownership, `stream.reload` handling, the order of close checks, and the NFR2 back-off claim.
