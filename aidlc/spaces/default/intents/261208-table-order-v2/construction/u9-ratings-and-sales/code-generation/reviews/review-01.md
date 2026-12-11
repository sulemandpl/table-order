## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-10
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Minor | client/src/slots/after-close/10-u9-rating-smileys.tsx > the `mounted` ref and its cleanup effect (lines 51-56) | `mounted.current` is set to false in a cleanup but never set back to true. `client/src/main.tsx` wraps the app in StrictMode, so in `npm run dev` the simulated unmount/remount leaves it false. A saved tap then never reaches `saved()`, and a failed save never restores the earlier choice or shows the error. The production build and the e2e run are not affected. | In the effect body set `mounted.current = true`, and keep the cleanup that sets it false. | New |
| R-02 | Minor | server/components/ratings/service.ts > imports from ../sales-report/localDay.ts | Ratings imports its clock and local-day helper from the sales-report component's folder. This is the one shared helper BR31.3 asks for, but it makes one component depend on another's internals instead of on a shared module. | Move `localDay.ts` to a neutral location such as `server/` or `server/shared/`, or record the coupling as deliberate in the code summary. | New |
| R-03 | Minor | server/components/sales-report/service.ts > `days()` and `factsOf` | For each closed visit in the 30-day range, `getVisitBill` and `listVisitOrders` are called one by one, so a busy restaurant makes several hundred small reads per Sales refresh. This is fine for the workshop's data size and is read only, but nothing bounds or measures it. | Add a short note on the expected volume, or batch the order reads, before real traffic. | New |
| R-04 | Minor | server/components/ratings/service.ts > `rate()` (the 12-phone cap) | The "12 phones per visit" check does `hasRated`, `phoneCount` and then `saveRating`. That is safe because the write transaction serialises SQLite writers. The code depends on that and does not say so, and the cap does not stop one person using many phone ids (the rule already records this as a known limit). | Add a comment that the transaction makes the check safe. | New |
| R-05 | Minor | test/u1-walking-skeleton/platform.test.ts:170 and test/u5-foundation/upgrade.test.ts:162 | The two v1/U5 test edits only add the new component names and the new data step, and each is recorded in `code-summary.md`. The U5 assertion also now lists U8's `recovery:1` step. U9 therefore edited the v1/U5 test lines for U8's addition as well as its own, and the summary does not say which of the two lines is U8's. | Mention in the code summary that the `recovery` entries in those two lines were already in the working tree from U8. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| `npx vitest run test/u9-ratings-and-sales` | PASS: 10 files, 76 tests | Matches the developer's report. |
| Full Vitest (529 tests, 93.95% lines), U9 Playwright 22/22, full e2e 240, build | Not run by me (the brief said not to run Playwright or start the app) | The unit run above supports the claim. The rest is taken from the developer's report and is not verified here. |
| traceability.json targets | PASS: all 23 referenced paths exist | The targets fit the files. |
| Plan boxes | PASS: 0 unticked `[ ]` in code-generation-plan.md | The plan is fully ticked. |

### Summary

Checked against the plan and contracts C13, C14, C15, C17 and C18, U9 conforms. The latest-visit and closed rule (BR27.1) is enforced before body validation, and an unknown table returns `TABLE_NOT_FOUND`. Phone id, smiley and date are validated at the boundary, and `RATING_NOT_ALLOWED` carries the specified 409 status. Staff routes (`/ratings/today`, `/sales/days`, `/sales/days/:date`) sit on `staffRouter`, behind the sign-in. Money is whole cents. Day ranges are built from calendar dates, so daylight-saving days work. `setClockForTests` throws unless `NODE_ENV=test`, and no e2e spec or route calls it. The only database change is the new `dish_ratings` table (`CREATE ... IF NOT EXISTS`). The U5 edits are one line plus an import in each of the tables and billing indexes, and the route change in `App.tsx`; the summary records them. No U6, U7 or U8 file was edited by U9. The smiley buttons have `aria-pressed`, visible words as well as faces, a minimum size of 44 px, arrow-key navigation and reduced-motion styles. I found no hardcoded secrets and no always-pass tests. There are no Critical or Major findings, only the Minor items above.
