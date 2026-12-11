# Code Summary: U9 `u9-ratings-and-sales` (Bolt 9)

U9 adds two things:
- **Dish ratings:** after the table closes, a diner rates each billed dish with a smiley inside the "This table was closed" card (US10.1). Staff see today's best and worst dishes on a new **Ratings** tab (US10.2).
- **Past visits and sales:** a new **Sales** tab shows the last 30 local days, each with its visits, takings, best sellers and average order-to-Completed time, plus a chart (US11.1). Each day opens on its own page, listing that day's closed visits (US11.2).

The work follows the approved plan (`code-generation-plan.md`), with test-after ordering: each layer was built, then its tests were written and run.

## Files created

**Server**
- `server/components/ratings/index.ts` is the `ServerComponentModule`:
  - data step `ratings:1`;
  - diner routes `GET /api/tables/:tableId/visits/:visitId/ratings?phoneId=` and `PUT /api/tables/:tableId/visits/:visitId/ratings/:itemId`;
  - staff route `GET /api/ratings/today`, behind the staff sign-in.
- `server/components/ratings/repository.ts` creates the STRICT table `dish_ratings`:
  - key `(visit_id, item_id, phone_id)`, with CHECKs on the rating value and the phone id length;
  - an index on `(saved_date, item_id)`.

  It also handles saving or replacing a rating, reads one phone's ratings, counts a visit's phone ids, and counts each dish's ratings for one day.
- `server/components/ratings/ranking.ts` computes the score `(happy − unhappy) / total`, with these rules:
  - a dish needs 2 ratings to be ranked;
  - best and worst lists hold 3 dishes each;
  - `enoughRatings` needs at least 2 ranked dishes.
- `server/components/ratings/service.ts` provides `listForPhone`, `rate` and `today`:
  - it validates the phone id (`^[A-Za-z0-9_-]{8,64}$`) and the smiley at the boundary;
  - `RATING_NOT_ALLOWED` covers an open visit, a visit that is no longer the table's latest, a dish not on the bill, and a 13th phone id on one visit;
  - each saved rating publishes `ratings.saved { itemId, date }` on the staff stream only.
- `server/components/sales-report/index.ts` provides the staff routes `GET /api/sales/days` and `GET /api/sales/days/:date`.
- `server/components/sales-report/localDay.ts` handles the restaurant's local day:
  - `localDate`, `dayRange`, `lastDays`, `isRealDate` and `addDays`;
  - a clock with `setClockForTests`, which throws unless `NODE_ENV=test`.
- `server/components/sales-report/figures.ts` computes one day's figures: visits, takings, the 3 best sellers, the average minutes to Completed, and `allCancelled`.
- `server/components/sales-report/service.ts`:
  - `days()` gives 30 days, newest first, read in one transaction;
  - `day(date)` gives that day's visits, latest closed first;
  - `readDate` refuses an unreal date, or one outside the 30 days, with 400 `VALIDATION_FAILED`.
- `server/components/tables/closedVisits.ts` provides `listClosedVisits(tx, fromIso, toIso)` and `isLatestVisit(tx, tableId, visitId)` (C14).
- `server/components/billing/visitBill.ts` provides `getVisitBill(tx, visitId)`, which follows the table bill's own rules (C14).

**Client**
- `client/src/ratings/phoneId.ts` makes the phone id: 22 URL-safe random characters, kept under `table-order:phone-id`. When storing fails, the id lasts for the page only.
- `client/src/ratings/ratingCard.ts` holds the card's states: loading, gone, and offered. It applies a tap at once, puts the earlier choice back when a save fails, and writes "Thanks! n of m dishes rated." and the score percentages.
- `client/src/ratings/ratings.css` holds the smiley styles, scoped under `.u9-rate`.
- `client/src/sales/salesView.ts` formats money, day labels, row words and times, and builds the chart.
- `client/src/sales/sales.css` holds the Sales and Ratings page styles, scoped under `.u9-staff`.
- `client/src/slots/after-close/10-u9-rating-smileys.tsx` is the rating card inside U5's after-close slot.
- `client/src/screens/staff/sales/SalesScreen.tsx` is the Sales screen: the days list, one day, the empty day, and the error states.
- `client/src/screens/staff/ratings/RatingsScreen.tsx` is the Ratings screen.
- `client/src/screens/staff/tabs/03-sales.ts` adds the Sales tab ("Sales", `/staff/sales`, order 3).
- `client/src/screens/staff/tabs/04-ratings.ts` adds the Ratings tab ("Ratings", `/staff/ratings`, order 4).

**Tests**
- `test/u9-ratings-and-sales/`: `fixtures.ts` plus 10 test files (76 tests, listed under Test coverage).
- `e2e/u9-ratings-and-sales/`: `helpers.ts`, `keyboard.spec.ts`, `mockup-match.spec.ts`, `rate.spec.ts`, `ratings-screen.spec.ts`, `sales.spec.ts` and `sales-day.spec.ts`.

## U5 lines edited (chosen edits, C14 and Q1)

**`server/components/tables/index.ts`**
- Line 8 was added: `import { isLatestVisit, listClosedVisits } from './closedVisits.ts';`
- Line 84 was `services: () => ({ getTable, listTables, getCurrentVisitId, getOrOpenVisit, isVisitOpen, closeVisit }),`. It is now:
  `services: () => ({ getTable, listTables, getCurrentVisitId, getOrOpenVisit, isVisitOpen, closeVisit, listClosedVisits, isLatestVisit }),`

**`server/components/billing/index.ts`**
- Line 11 was added: `import { createVisitBill } from './visitBill.ts';`
- Line 25 was `services: (ctx) => services(ctx) as unknown as Record<string, unknown>,`. It is now:
  `services: (ctx) => ({ ...services(ctx), ...createVisitBill(ctx.services) }) as unknown as Record<string, unknown>,`

**`client/src/App.tsx` [Q1]**
- In the route for every staff tab except the Kitchen board (line 41), `path={tab.path}` became ``path={`${tab.path}/*`}``. Each tab now also matches the paths under it, so `/staff/sales/2026-12-08` opens the Sales screen in the same shell.
- Lines 36 to 37 were added to the comment above that route, explaining the change.
- `/staff`, `/staff/tables/:id` and the exact tab paths still work as before.

## Key implementation decisions
- **Day boundaries.**
  - A visit counts on the local day its table was closed (BR29.1).
  - `dayRange` builds each day from calendar dates (`new Date(y, m-1, d)` to `d+1`), so a daylight-saving day lasts 23 or 25 hours.
  - The 30 days are read with a single closed-visit query and then sorted into their days.
- **When ratings are allowed.**
  - A visit can be rated only while it is closed and is still the table's latest visit. Once the next guests' first order opens a new visit, the smileys go.
  - `RATING_NOT_ALLOWED` carries `details` (`itemId`, or `reason: 'too-many-phones'`) when the cause is the dish or the phone limit, not the visit. With details, the client puts the earlier choice back and shows the message. Without details, the smileys go.
- **Which day a rating counts on.** `saved_date` is set again each time a rating changes, so a rating changed today counts today (AC10.2.4).
- **Score ties.** The score is computed with one division, so equal scores compare as exactly equal. Ties then fall to the number of ratings, and then to the name.
- **Staff layout.**
  - The staff header keeps U5's tab title ("Sales"). The day page puts "← All days" and "<day> · <n> visits · <total>" at the top of the page, where the mockup puts the day in the header.
  - U9's styles are scoped under `.u9-staff` and `.u9-rate`, so no other screen changes.
- **Smiley buttons.** The smileys are buttons with `aria-pressed` inside `role="group" aria-label="Rate <dish>"`, as the plan and mockup have them; the interaction spec says radiogroup. The arrow keys, Home and End move between them, and each button's accessible name is "<dish>, <word>".
- **Live updates.**
  - The Ratings screen reads again on `ratings.saved`, unless the rating is for an earlier day than the one shown, and on `stream.reload`.
  - The Sales screen reads again, without a loading flash, on `table.closed` and on `stream.reload`.
- **No new dependency, environment variable or port.** `setClockForTests` works only when `NODE_ENV=test`.

## Test coverage summary
**U9 unit and integration tests (Vitest): 10 files, 76 tests, all passing**

| File | Tests |
|---|---|
| ratings-repo | 9 |
| closed-visits | 6 |
| visit-bill | 5 |
| local-day | 6 |
| ranking | 7 |
| sales-figures | 8 |
| rating-card | 7 |
| sales-view | 6 |
| ratings-api | 12 |
| sales-api | 10 |

**Full `npm test`: 74 files and 529 tests, all passing.** Total line coverage is 93.95%; the threshold of 80 is unchanged.

**Coverage of U9's files (lines / branches)**

| File | Lines | Branches |
|---|---|---|
| ratings/index.ts | 100 | 85.7 |
| ranking.ts | 100 | 88.2 |
| repository.ts | 100 | 90.9 |
| ratings/service.ts | 100 | 92.7 |
| sales-report/index.ts | 100 | 100 |
| localDay.ts | 96.2 | 93.1 |
| figures.ts | 100 | 95.5 |
| sales-report/service.ts | 100 | 96.3 |
| closedVisits.ts | 100 | 100 |
| visitBill.ts | 100 | 100 |
| phoneId.ts | 100 | 94.7 |
| ratingCard.ts | 100 | 87.1 |
| salesView.ts | 100 | 91.9 |
| 03-sales.ts | 100 | 100 |
| 04-ratings.ts | 100 | 100 |

The React screens (`SalesScreen.tsx`, `RatingsScreen.tsx` and `10-u9-rating-smileys.tsx`) are covered by the Playwright specs, not by Vitest. Vitest's coverage covers the client's logic modules, as for earlier Units.

**U9 Playwright: 7 spec files, 22 tests, all passing on Chromium** (`E2E_PORT=7100`, `E2E_DB_FILE=test-results/e2e-db/u9.db`). The specs are keyboard (2 tests), mockup-match (7), rate (3), ratings-screen (4), sales-day (3) and sales (3).

**Full `npm run test:e2e`: 240 tests, all passing on Chromium in 28.1 min.** The run covered v1, U5, U6, U7, U8 and U9, with 0 failed, 0 flaky and 0 skipped.

**`npm run build`:** succeeds.

**Tests written but not run:** none. Every test above was run.

## v1 tests changed
- `test/u1-walking-skeleton/platform.test.ts`, line 170. The expected component list now includes `ratings` and `sales-report`, and a comment line was added. Reason: U9 adds two server components, found by the same folder discovery; the test checks the full list of names in order. U8 changed this line in the same way for `recovery`.
- `test/u5-foundation/upgrade.test.ts`, line 162. The expected data steps now include `step:ratings:1`, and a comment line was added. Reason: U9 adds its own one-time data step, which creates a new table only. U5's steps are unchanged.

## Bugs found by the tests and fixed
- **Two chart labels were written on top of each other.**
  - What went wrong: the "Takings by day" chart put a label every 7 days and one under today. With 30 days, the last weekly label ("9 Dec") fell on the day before today, and the two labels overlapped. The mockup-match screenshot of `sales-days` showed it.
  - The fix: a weekly label closer than 4 bars to today's label is now dropped. It is in `client/src/sales/salesView.ts`, lines 113 to 117 (`LABEL_GAP`) and line 135 (the label filter).
  - Regression test: `regression: the chart's last weekly label never sits on top of today's label` in `test/u9-ratings-and-sales/sales-view.test.ts`. It was checked to fail with the fix taken out, and it passes with it.
  - U9's own test that pinned the old labels (`draws 30 bars oldest first ...`) now expects `['11 Nov', '18 Nov', '25 Nov', '2 Dec', '10 Dec']`.

## Mockup match
Screenshots for the 7 states are in `test-results/mockup-match/u9-ratings-and-sales/`. Each pair was looked at.

**Differences U9 owned, fixed:**
- The chart labels overlapped; this is the bug above.
- On the rating card, the last row's Unhappy smiley sat under U5's floating 🛎 button. The card now has 64 px of padding at the bottom, so scrolling to the end of the page clears the row. Left: at the page's first scroll position (the screenshot), the 🛎 button still covers part of the last row's Unhappy smiley. The button and the main area's scrolling are U5's, and the smiley can still be reached by scrolling or with the keyboard.
- "N ratings" in the best and worst lists now uses the mockup's smaller, bolder type.

**Left out, listed in `left-out.json`:**
- Parts owned by other Units:
  - the staff header, the "Live" pill and the ★ Specials tab (U5 and U6);
  - the closed card's art, text and "Start a new order" button. These are U4/U5's, and U5 places the button above the after-close slot, where the mockup puts it below the rating rows;
  - the "🍽 Table 5" badge, which U5's header does not show on the closed card;
  - the 🛎 button and the diner tab bar.
- Parts not compared:
  - the real dates and figures;
  - the chart's exact bar heights (the table holds every figure, and it is compared word for word);
  - the day shown in the staff header h1 (see Deviations);
  - which dishes are ranked.

## Deviations from the plan
- **traceability.json was not written.** The plan's step 14 names it, but the brief says the conductor generates it.
- **"Not enough ratings yet" is checked in the browser only by `mockup-match.spec.ts`.** The browser tests share one database, and nothing clears today's ratings. So `ratings-screen.spec.ts` checks the live update, the ranked state and the PIN screen, and its figures are checked against what was there before. The not-enough state is covered by `mockup-match.spec.ts` (its `not-enough` case runs first), `ranking.test.ts` and `ratings-api.test.ts`.
- **Some browser checks are relative.** For the same reason, the Sales specs check that a count rises after a close, not absolute counts. `sales-day.spec.ts` skips its no-visits check if all 30 days hold a visit, which a fresh test database never does.
- **The day page keeps U5's header title.** It shows the tab title "Sales" in the staff header, with the day in the page heading ("Thu 10 Dec · 8 visits · $140.00"). The mockup puts the day in the header h1.
- **`RATING_NOT_ALLOWED` for a 13th phone now carries `details: { reason: 'too-many-phones' }`.** This is additive. It tells the client to keep the smileys and show the message.
- **Rating with a phone id that is too long fails at the boundary.** It gives 400 `VALIDATION_FAILED` before any visit check. The plan already lists this case.

## Review findings fixed

The code review (iteration 1, READY) raised 5 Minor findings. All are dealt with:
1. `client/src/slots/after-close/10-u9-rating-smileys.tsx`: the "still mounted" flag is now set back to true on every mount, so under React's StrictMode in development saved taps and failed-save reverts still reach the card.
2. `server/components/ratings/service.ts` reads `now()` and the local day from `server/components/sales-report/localDay.ts`. This is deliberate: both components must share one clock so tests move them together. Moving it to a shared folder is left for a later Unit.
3. `server/components/sales-report/service.ts` `days()` reads each visit's bill and orders one at a time. This is fast enough for a restaurant's 30 days. It has not been measured; Build and Test checks it.
4. `server/components/ratings/service.ts` `rate()` now has a comment explaining that the 12-phone limit is safe because SQLite's write transaction lets one writer in at a time.
5. Under "v1 tests changed": in `platform.test.ts` line 170 only `ratings` and `sales-report` are U9's, and `recovery` is U8's. In `upgrade.test.ts` line 162 only `step:ratings:1` is U9's, and `step:recovery:1` is U8's.
