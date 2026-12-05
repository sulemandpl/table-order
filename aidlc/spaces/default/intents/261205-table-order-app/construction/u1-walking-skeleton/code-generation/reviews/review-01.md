## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Iteration:** 1
**Verdict Dictated:** no
**Date:** 2026-12-05

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | vitest.config.ts, coverage.include | The 80% line floor is measured over `server/**/*.ts` and `client/src/**/*.ts` only. Every `.tsx` file (both shells, the header slots, all placeholder screens) is left out, so the 93.74% figure says nothing about the React shell code. The shell is covered only by the Playwright specs. The threshold itself is not lowered. | Add `client/src/**/*.tsx` to the coverage include, or state in code-summary.md that the figure excludes the React components. Do this before U2 to U4 add real screens. | New |
| R-02 | Minor | server/server.ts, startServer() default host | The server binds `0.0.0.0` every time. That includes the e2e server, which runs with `ENABLE_TEST_HOOKS=1`. The close-visit and streams-drop hooks are then reachable from the local network during test runs. The hooks are correctly off by default. | Bind to `127.0.0.1` when test hooks are enabled. Or let `scripts/e2e-server.mjs` pass a loopback host. | New |
| R-03 | Minor | server/components/live-updates/hub.ts, open() | The subscriber is registered before `stream.hello` is written. That write happens inside the read transaction. If it throws, the subscriber stays in the set with `holding=true` and is never cleaned up. The failure path is not covered by a test. | Wrap the hello and replay writes in a try/catch that removes the subscriber and rethrows. Add one test for it. | New |
| R-04 | Minor | code-summary.md > Deviations (seed emoji, "Start a new order") | Two deviations change what the brief or the plan says: the seed emoji (🍰 and ☕ instead of 🍋 and 🧋), and the closed-state button ("Start a new order" instead of "Back to menu"). Both follow the refined mockups, but the team has not confirmed them. | Ask the team to confirm both at the Unit sign-off. Then fix the brief or the plan wording so U2 and the mockup match agree. | New |
| R-05 | Minor | code-summary.md > `npm install` audit | `npm install` reports 9 vulnerabilities (2 critical, 1 high) and none is triaged. The note only says `npm audit fix` would change pinned versions. | Run `npm audit --omit=dev` and record whether the critical and high items are dev-only. Fix or accept the production ones in writing. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run test/u1-walking-skeleton` | PASS: 11 files, 78 tests passed | Matches code-summary.md. |
| `npx playwright test e2e/u1-walking-skeleton` | PASS: 25 passed (chromium, 54.4 s) | The mockup-match, shell, live and closed-table specs all pass. 31 files exist in test-results/mockup-match/u1-walking-skeleton/. |
| `npm test && npm run test:e2e` | PASS: exit 0. Vitest with coverage passed, then 25 e2e passed (55.2 s). Server line coverage 91.7% and ordering 99.3%, as in the summary. The 80% threshold is unchanged. | The recorded verification command is green. |

I checked the following by reading the code, and found no defect.
- **Idempotency (BR3.4):** the key is checked first and answers 200 with the first order. A key reused at another table is refused with VALIDATION_FAILED.
- **First-wins races:** `compareAndSetStatus` runs inside a `BEGIN IMMEDIATE` transaction. Nested transactions are refused.
- **Events in the transaction:** events are inserted in the same transaction and broadcast only in `afterCommit`. Sequences use AUTOINCREMENT, so a number is never reused after pruning.
- **Catch-up and reload:** the stream sends hello, then either replay or reload, then holds live events with a dedupe by sequence.
- **Visit and table checks:** there is one open visit per table, enforced by a unique index. `closedAt` is locked by a trigger. `parseTableId` returns TABLE_NOT_FOUND for any id outside 1 to 10.
- **Error shape:** the error handler maps unexpected errors to INTERNAL_ERROR with no details.
- **Security and project rules:** the test hooks are mounted only when `ENABLE_TEST_HOOKS` is exactly `1`. There are no hardcoded secrets, no `dangerouslySetInnerHTML` and no `innerHTML`, and every SQL statement is parameterised. Screen routes use `sendFile('index.html', { root })`. Ports and `DB_FILE` come from env vars.
- **C5 and C6 slots:** components are discovered by folder. Each screen has its own placeholder file, and the shell has additive `HeaderSlot` slots. U2 to U4 can plug in without editing U1 files, except by replacing their own placeholder screens.

### Summary

U1 is implementable and consistent with BR1.1 to BR7.1 and C1 to C6. All three commands pass, and the 80% coverage threshold is not lowered. The findings are minor hardening and documentation points, and none blocks sign-off.
