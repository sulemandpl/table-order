# Code Summary: U8 `u8-order-recovery` (Bolt 8)

Smart Order Recovery. Staff mark a dish Unavailable or Delayed from the kitchen board. Every table with that dish on a Pending or Preparing order gets an offer with safe alternatives. The diner swaps, removes or keeps waiting within 5 minutes, and the server settles any offer nobody answers.

## Files created

**Server**
- `server/components/recovery/index.ts`: the Recovery component (`ServerComponentModule`), found by U5's folder discovery, so `server/app.ts` is unchanged. It holds the data step `recovery:1`, the staff routes (`GET`/`POST /api/recovery/marks`, behind the staff sign-in), the table routes (`GET /api/tables/{tableId}/visits/{visitId}/offers`, `GET /api/tables/{tableId}/offers?visitId=`, `POST /api/offers/{id}/answer`), and two test-only routes that exist only with `ENABLE_TEST_HOOKS=1`: `POST /api/test/recovery/clock` and `POST /api/test/recovery/settle-now`. It also registers the Ordering status listener and starts the settle check.
- `server/components/recovery/repository.ts`: the `recovery_offers` table with an index on `(state, expires_at)` and a partial unique index (one open offer per line). Also insert, read, list by visit, list open by order, list overdue, settle with a `WHERE state = 'open'` guard, and the in-place delayed → unavailable upgrade.
- `server/components/recovery/alternatives.ts`: the alternatives rule (BR22.1).
- `server/components/recovery/service.ts`: `markDish`, `answer`, `onOrderStatus`, `timeout`, `closeFinished`, `overdueIds`.
- `server/components/recovery/settle.ts`: one pass over overdue offers at start-up, then one every second (BR23.3).
- `server/components/recovery/clock.ts`: the recovery clock. Tests can move it only when test hooks are on.
- `server/components/menu/categoryItems.ts`: `listCategoryItemIds(tx, itemId)`.

**Client**
- `client/src/recovery/lineWords.ts`, `tableOffers.ts`, `boardOffers.ts`, `recovery.css`.
- `client/src/slots/ticket-line/10-u8-recovery-marks.tsx`: the "⊘ Unavailable" and "⏳ Delayed" marks, "⏳ Asked table · m:ss" and "⇄ Changed".
- `client/src/slots/board-top/20-u8-recovery-toasts.tsx`: the mark toast.
- `client/src/slots/app-overlay/20-u8-recovery-sheet.tsx`: the recovery sheet, the folded bar and the "Someone at your table already chose" notice.
- `client/src/slots/my-orders-line/10-u8-line-words.tsx`: "Choose by m:ss", "⇄ Changed … in place of …" and "✕ Removed: …".

**Tests**
- `test/u8-order-recovery/`: `fixtures.ts`, `recovery-repo.test.ts`, `category-items.test.ts`, `alternatives.test.ts`, `offer-state.test.ts`, `table-offers.test.ts`, `line-words.test.ts`, `board-offers.test.ts`, `recovery-api.test.ts`, `settle.test.ts`.
- `e2e/u8-order-recovery/`: `helpers.ts`, `mark.spec.ts`, `sheet.spec.ts`, `swap.spec.ts`, `remove-keep.spec.ts`, `two-phones.spec.ts`, `timeout.spec.ts`, `keyboard.spec.ts`, `mockup-match.spec.ts`.

## U5 lines edited (the chosen edits)

- `server/components/menu/index.ts` (C14, the one line in Menu's service list, plus its import):
  - line 12: `import { listCategoryItemIds } from './categoryItems.ts';`
  - line 74: `listCategoryItemIds: (tx: Tx, itemId: string) => listCategoryItemIds(tx, itemId),`
- `client/src/screens/staff/bill/billView.ts` ([Q1], BR25.5):
  - line 5 imports `billWasText` and `lineLabel` from `recovery/lineWords.ts`;
  - line 108 adds the optional `label?` and `note?` fields to a row;
  - lines 137–140 work out the label ("⇄ Changed" or "✕ Removed: unavailable · not charged") and the note ("was Mushroom Risotto ($14.00)");
  - lines 143 and 151 spread them onto removed and active rows.
  - A v1 line has neither field, so its row is unchanged.
- `client/src/screens/staff/bill/OrderCard.tsx` ([Q1], BR25.5):
  - line 46 shows the "⇄ Changed" chip after the name;
  - line 48 shows the "was …" note;
  - line 49 shows the removed label under a struck row.

No other U5 or v1 source file was edited by U8. The other U5 screen files in the working tree belong to U6 and U7: `OrderTicket.tsx`, `TableCard.tsx`, `MenuScreen.tsx`, `CartScreen.tsx` and the cart parts.

## Key implementation decisions

- **Order changes go through Ordering only.** Every change uses `swapLine` or `removeLine` (ADR-011). Recovery never writes `order_lines_v2`.
- **One transaction per answer.** An answer settles the offer first, then changes the order, in one write transaction. If Ordering refuses (`ITEM_SOLD_OUT`, or a dearer price), the whole transaction rolls back and the offer stays open. If two phones answer at once, the state guard gives one swap and one `409 OFFER_SETTLED`.
- **An order that finished first closes its offers.**
  - When the order is Completed or Cancelled, the offers close inside that change's transaction (BR23.4).
  - The settle check treats `STATUS_CONFLICT`, `LINE_NOT_FOUND` and `ORDER_NOT_FOUND` as order-finished: it closes the offer and never retries it.
  - Any other failure is logged by offerId only and retried on the next pass.
- **Time in tests.** Recovery reads its own clock. Tests move it instead of waiting 5 real minutes.
- **Alternatives are fixed at the mark.** They are worked out once and stored with the offer. Each phone then applies its own allergy filter and shows the first 3 (BR22.2).
- **Database change.** It only adds: one new table and its indexes, created once by `recovery:1`. No v1 or U5 table or row is touched, and v1 and U5 seed data still load.

## Test coverage summary

Results of the last full run (`npm test && npm run test:e2e`, default ports), plus U8's own browser run:

| Suite | Tests | Result |
|---|---|---|
| Vitest, whole suite (v1, U5, U6, U7, U8) | 453 in 64 files | 453 passed |
| of which U8 (`test/u8-order-recovery/`) | 74 | 74 passed |
| Playwright, whole suite (Chromium) | 218 | 218 passed |
| U8's Playwright specs alone (`E2E_PORT=6100`, `E2E_DB_FILE=test-results/e2e-db/u8.db`) | 23 | 23 passed |

U8 unit and integration tests by file:

| File | Tests |
|---|---|
| `recovery-repo.test.ts` | 10 |
| `category-items.test.ts` | 3 |
| `alternatives.test.ts` | 8 |
| `offer-state.test.ts` | 8 |
| `table-offers.test.ts` | 8 |
| `line-words.test.ts` | 5 |
| `board-offers.test.ts` | 5 |
| `recovery-api.test.ts` | 21 |
| `settle.test.ts` | 6 |

U8 browser tests:
- 17 flow tests across 7 specs: mark 3, sheet 4, swap 1, remove-keep 3, two-phones 2, timeout 2, keyboard 2.
- 6 mockup-match states: kitchen board `marked`; Menu `recovery` and `recovery-delayed`; My orders `orders` and `chosen-elsewhere`; table bill `open`.

**Coverage**
- Whole suite: 93.33% lines (floor 80%, unchanged).
- `server/components/recovery/`: 96.44% lines. Each file is at 90% or more: `alternatives.ts` 100, `clock.ts` 100, `index.ts` 97.4, `repository.ts` 95.2, `service.ts` 94.9, `settle.ts` 100.
- `server/components/menu/categoryItems.ts`: 100%.

**Mockup match.** Every screenshot pair in `test-results/mockup-match/u8-order-recovery/` was checked.
- Fixed: on My orders, the "⇄ Changed" chip and "in place of …" sat on separate rows. They now flow on one line (`client/src/recovery/recovery.css`, `.u8-orders-row`).
- Remaining differences that U8 does not own:
  - order numbers and times come from the test data;
  - the kitchen board shows every table (U5's board layout);
  - the bill lists orders oldest first (U4/U5);
  - the "⇄ Changed" chip sits below the options rather than beside the name on My orders, because U5 mounts `my-orders-line` under the options;
  - the "Sales" and "Ratings" tabs are U9's.
- Left out and listed in `left-out.json`: board timers, call chips and chime (U7); the special card and ready banner (U6); ratings (U9).

**Tests written but not run:** none. The other browsers (Chrome, WebKit) run at Build and Test, as the project rules set.

**Build:** `npm run build` succeeds. No new environment variable, port or dependency.

## v1 tests changed

- `test/u1-walking-skeleton/platform.test.ts`, line 169. Component discovery now also finds the new `recovery` component, so the expected list of component names includes `'recovery'` in name order. The reason is the new Recovery part chosen for v2 (C14).
- `e2e/u3-kitchen-board/plain-text-and-motion.spec.ts`, lines 64–65 (comment and assertion). A Pending ticket line now also holds U8's "Unavailable" and "Delayed" marks (US6.1), so the line's whole text gained "UnavailableDelayed". The test now reads the dish name from the line's name span (`li > span` first). The no-markup check (`img, b, script` count 0) and the no-script-ran check are unchanged.

U5 tests changed by U8:
- `test/u5-foundation/upgrade.test.ts`, line 161: the expected data steps now include U8's `step:recovery:1`.
- `test/u5-foundation/lines-view.test.ts`, line 54: a line removed as unavailable now carries its bill label "✕ Removed: unavailable · not charged" (BR25.5).

`test/u5-foundation/slots.test.ts` was changed by U6, not U8.

## Bugs found by the tests and fixed

None were recorded during this build. No `regression: …` test was needed.

The one failure in the full run was the v1 U3 assertion above. It was out of date because of a chosen change, not a bug, so it is listed under "v1 tests changed".

## Deviations from the plan

- **Extra test file.** `test/u8-order-recovery/settle.test.ts` (6 tests) was added. Without it, the settle check's failure branches and timer were not exercised, and `settle.ts` was at 48% lines, below the 90% this Unit's test instructions expect. It is now at 100%.
- **`table-offers.test.ts`** has 8 tests (the plan said 7). **`recovery-api.test.ts`** has 21 ("about 20").
- **Additive routes beyond the plan:**
  - `GET /api/recovery/marks`, which lets the board load its open offers;
  - `GET /api/tables/{tableId}/offers?visitId=`, which is C16's form, alongside the planned path form.
- **Answer choices** are spelled `swap`, `remove` and `wait`. "Keep waiting" is `wait`.
- **Offers carry two extra display fields:** `options` and `image`. They are additive to C16.
