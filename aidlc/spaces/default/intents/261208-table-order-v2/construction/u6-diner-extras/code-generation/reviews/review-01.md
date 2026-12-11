## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10T09:42:52Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | test/u5-foundation/slots.test.ts > "Slots and staff tabs" (lines 56-57, 77-79) | The developer changed a U5 test outside the four U5 files the plan allows. Two strict assertions ("no fillers", "only the Kitchen tab") became looser: any filler file named `NN-u6..9-` passes, and tabs after Kitchen only need `order > 1`. The reason is stated in code-summary.md and is sound (U5's old assertions would fail as soon as any later Unit adds a filler), but the loosened regex also lets a U6-U9 filler pass unnoticed and no longer pins U6's own tab/filler set. | Have the team confirm the change. Optionally add a U6 assertion that pins the expected U6 fillers and the `★ Specials` tab (order 2), so the U5 test stays strict about what is installed. | New |
| R-02 | Minor | client/src/slots/cart-add-notice/10-u6-allergy-warning.tsx and client/src/allergies/allergyMatch.ts > allergyWarning() | The unsafe-dish check passes the order through with no warning when no menu has been loaded (`menuItems === null`). This is a safety check failing open. It is probably unreachable today, because the Cart's Place order waits for its own menu load and records it in `menuMemory`, and it is stated in the code and in the Key decisions. But nothing in a test or the plan proves that Place order cannot be pressed before the menu is recorded. | Add a test or e2e check that Place order cannot reach the gate before the Cart's menu has loaded, or have the gate refuse and retry when the allergy list is non-empty and no menu is known. | New |
| R-03 | Minor | client/src/screens/diner/MenuScreen.tsx > pills / activeIndex (lines 48-52, 147) | When a special starts or ends, the "★ Special" pill is added to or removed from the front of `pills`, but `activeIndex` is not shifted by the offset. It is only clamped with `Math.min`. The highlighted pill can be one category off until the next scroll event. | Shift `activeIndex` by +1 or -1 when `hasSpecial` flips, or recompute it from scroll position in the same effect. Add a check for it to the special-launch spec. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/construction/u6-diner-extras/code-generation/code-summary.md > Mockup match / left-out.json | Four mockup parts are left out of the match as "not in the plan": the Cart-line allergy mark, the "(ended)" summary row and hint, and the "★ 2 left" chip on the Cart line. The team's rule is that built screens match the refined mockups. The acceptance criteria (AC4.2.x, AC4.3.x, AC5.4.3) are met without them, and the gaps are disclosed. | Have the team accept the gaps explicitly at the gate, or add them to the next Bolt plan. Do not leave them silent. | New |
| R-05 | Minor | client/src/specials/useRunningSpecial.ts and client/src/specials/specialView.ts > runningSpecial() | The special's end is also decided on the phone's clock (`endsAt` against `Date.now()`). A phone with a fast clock hides the special early, and one with a slow clock shows it after it ended. The server then refuses the order and the Cart names the special, so the outcome is safe. BR13.2 chose the phone's clock on purpose. | None required. Optionally record the clock-skew limit in the Unit's test instructions so a manual tester does not report it as a bug. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run test/u6-diner-extras` | PASS: 6 files, 43 tests | Matches the developer's report. |
| `npx tsc --noEmit -p .` | PASS: no output | No type errors across the client and tests. |
| Full `npm test` (343 tests, 95.41% lines), full `npm run test:e2e` (173), `npm run build` | Not run by me (the brief excluded Playwright, and I did not rerun the full suite) | Reported by the developer in code-summary.md. Taken as reported, not verified. |

### Summary

U6 is implementable and sound. The design is respected: it adds no server route, table or event; it edits only the four U5 files the plan names plus one disclosed U5 test; and every user-story acceptance criterion (AC4.2, AC4.3, AC5.1 to AC5.4, AC7.1) is traced to a real code path. The five findings are all Minor: a loosened U5 test, a fail-open allergy check that is probably unreachable, a possible off-by-one pill highlight when a special starts or ends, four disclosed mockup parts left out, and a clock-skew limit already chosen in the design.
