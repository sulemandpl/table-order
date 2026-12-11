# Functional Specification: U8 `u8-order-recovery`

How Smart Order Recovery behaves, step by step, and the states an offer moves through. Data shapes are in `entities.md` and decisions in `rules.md`; the two views near the end are derived from them.

U8 implements US6.1 to US6.5 from `inception/user-stories/stories.md`, as mapped in `inception/units-generation/unit-of-work-story-map.md`.

## Sources

- The Unit: `inception/units-generation/unit-of-work.md` (U8) and `unit-of-work-story-map.md`.
- Stories and acceptance criteria: `inception/user-stories/stories.md`.
- Requirements FR8.1 to FR8.8, FR12.3, NFR1, NFR3, NFR8: `inception/requirements-analysis/requirements.md`.
- Components Recovery, Ordering, Menu, StaffApp and DinerApp: `inception/domain-design/components.md`.
- Contracts C13, C14, C15 and C16: `inception/contract-design/contract-summary.md`.
- The interaction spec (RecoverySheet, FoldBar, "Dish unavailable or delayed") and mockups (kitchen board `marked`, Menu `recovery` and `recovery-delayed`, My orders `orders` and `chosen-elsewhere`, table bill `open`): `inception/refined-mockups/`.
- The team's answers in `functional-design-questions.md`: [Q1] to [Q7].

## Scope of this Unit

| Part | Where it lives | Stories |
|---|---|---|
| Recovery server part: offers, alternatives, answers, settle check, Recovery API, `recovery.*` events | `server/components/recovery/` (new; found by U5's folder discovery) | all |
| Category read for alternatives | `server/components/menu/categoryItems.ts` (new) and one line in Menu's service list | US6.2 |
| Marks, "Asked table" chip, "⇄ Changed" on the ticket | `ticket-line` mount point | US6.1, US6.3 |
| Mark toasts and the board's offer list | `board-top` mount point and `client/src/recovery/boardOffers.ts` | US6.1 |
| Recovery sheet and fold bar | `app-overlay` mount point and `client/src/recovery/tableOffers.ts` | US6.2 to US6.5 |
| "Choose by", "⇄ Changed", "Removed: unavailable" on My orders | `my-orders-line` mount point | US6.3 to US6.5 |
| Bill line labels | one additive change to U5's bill line: `billView.ts` adds the label to the row, `OrderCard.tsx` shows it [Q1] | US6.3, US6.4 |
| Shared words | `client/src/recovery/lineWords.ts` | US6.3 to US6.5 |

Order lines change only through U5's `swapLine` and `removeLine` (ADR-011). Totals, Cancelled status and struck-through lines are U5's.

## Workflows

### W1. The kitchen marks a dish (US6.1)

1. On a Pending or Preparing ticket, Kai presses "⊘ Unavailable" on Mushroom Risotto (BR24.1).
2. The board sends `POST /api/recovery/marks { itemId, kind: unavailable }` once.
3. In one transaction the server marks the dish sold out (BR21.3), finds every active or changed Mushroom Risotto line on Pending or Preparing orders, skips lines that already have an open offer, and creates one offer per line with its alternatives (BR21.1, BR21.2, BR22.1). Completed orders get none (AC6.1.4).
4. It publishes `item.availability_changed` (from Menu) and `recovery.offered` for each offer, and answers 201.
5. Within 2 seconds every affected table's phones show the sheet (W3) and every Menu shows the dish "Sold out" (AC6.1.1, AC6.1.2).
6. The board shows the toast "Mushroom Risotto marked unavailable · Tables 3 and 9 are choosing what to do. It now shows Sold out on the Menu." The button stays lit, and each asked line shows "⏳ Asked table · 4:59", counting down (BR24.2, BR24.3).
7. "⏳ Delayed" works the same way but leaves the dish orderable (AC6.1.3).

### W2. Working out alternatives (US6.2)

1. Recovery asks Menu for the ids in the marked dish's category, then their facts (BR21.4).
2. It leaves out the marked dish, special dishes and sold-out dishes, and any dish slower than the marked one.
3. For each candidate it carries over the line's options whose group the candidate also has, and prices the candidate with those options and its defaults for the other groups. It keeps the candidate only if that price is not above the line's unit price (BR22.1, AC6.2.2, AC6.3.4).
4. It orders them quickest, then cheapest, then by name, and keeps 10 (AC6.2.1).
5. Each phone shows the first 3 with none of its allergens (BR22.2, AC6.2.3).

### W3. The diner answers (US6.2 to US6.4)

1. The sheet opens over whichever tab is showing: "A dish in order #16 is off", Mushroom Risotto, 4:58, then up to 3 alternatives with "Swap →" and "Remove this dish". For a delayed dish it shows "Keep waiting" first, then the note of what happens if nobody chooses (BR25.1, AC6.2.1, AC6.2.5).
2. With no safe alternative, it shows "No other Mains is as quick and costs the same or less." and only Remove (and Keep waiting if delayed) (AC6.2.4).
3. **Swap.** The diner taps "Swap →" on an alternative. The button spins and every choice is disabled. The phone sends `POST /api/offers/{id}/answer { tableId, visitId, choice: swap, itemId }` (BR25.3).
4. The server checks the table, visit, offer state and itemId (BR23.1). It calls `swapLine` with the carried options; the new line keeps the quantity. It settles the offer as swapped by the diner and publishes `recovery.settled` (BR23.2, AC6.3.1).
5. Within 2 seconds the ticket shows the new dish with "⇄ Changed". My orders and the bill show the new line and the new, never higher, total (BR24.3, BR25.4, BR25.5, AC6.3.2, AC6.3.3).
6. A double tap sends one answer; a second answer would get `OFFER_SETTLED` (AC6.3.5).
7. **Remove.** "Remove this dish" calls `removeLine`. The line is struck through at $0.00 with "Removed: unavailable" (or removed by the diner for a delayed dish), and the total goes down. If it was the order's only line, the order shows Cancelled (BR23.2, AC6.4.1, AC6.4.2).
8. **Keep waiting** (delayed only) leaves the order unchanged and closes the offer (AC6.4.3).
9. **Several offers.** With more than one open, the sheet shows "1 of 2", soonest first; the next appears when one is answered or settles [Q2].
10. **Folding.** ⌄, a swipe down or Escape folds the sheet into the bar ("2 dishes to choose", with the soonest countdown); tapping the bar reopens it. On My orders, each affected line shows "Choose by m:ss", which opens the sheet on that offer (BR25.2, BR25.4).

### W4. Two phones, or nobody, answer (US6.5)

1. Two phones at table 5 tap at the same moment. The first transaction settles the offer; the second gets `409 OFFER_SETTLED` with the offer. That phone shows "Someone at your table already chose" and what was chosen, then closes the sheet (BR23.1, BR25.3, AC6.5.4).
2. Nobody answers. Every second the server settles offers whose 5 minutes have passed, whether or not a phone is open. An unavailable dish is removed with reason `unavailable` and the total goes down; a delayed dish stays (BR23.3, AC6.5.1, AC6.5.2).
3. A phone opened later reads every offer of the visit. It shows open offers for the time left. Once an offer has settled, My orders shows "Removed: unavailable" (BR23.5, BR25.4, AC6.5.3).
4. The kitchen completes a delayed dish's order before anyone answers. The status listener closes the offer with no change, and every phone's sheet for it goes (BR23.4, AC6.5.5).
5. The server was stopped past an offer's 5 minutes. At start-up the same settle pass runs before anything else (BR23.3).

## State Machine: RecoveryOffer

```mermaid
stateDiagram-v2
    [*] --> open: staff mark the dish
    open --> swapped: diner swaps
    open --> removed: diner removes
    open --> kept: diner keeps waiting (delayed only)
    open --> removed: 5 minutes pass (unavailable)
    open --> kept: 5 minutes pass (delayed)
    open --> closed: order Completed or Cancelled first
    swapped --> [*]
    removed --> [*]
    kept --> [*]
    closed --> [*]
```
<!-- Text fallback: an offer is created open when staff mark the dish. From open it settles once: swapped when a diner swaps; removed when a diner removes, or when 5 minutes pass for an unavailable dish; kept when a diner keeps waiting on a delayed dish, or when 5 minutes pass for a delayed dish; closed when the order is Completed or Cancelled first. Every settled state is final. -->

| From | Event | To | settledBy | Order change |
|---|---|---|---|---|
| open | diner swap | swapped | diner | `swapLine` |
| open | diner remove | removed | diner | `removeLine` |
| open | diner keep (delayed) | kept | diner | none |
| open | diner keep (unavailable) | open (refused 400) | — | none |
| open | 5 minutes, unavailable | removed | timeout | `removeLine` reason unavailable |
| open | 5 minutes, delayed | kept | timeout | none |
| open | order Completed or Cancelled | closed | order-finished | none |
| open | swap refused sold out or dearer | open | — | none (rolled back) |
| any settled | any answer | unchanged (409 OFFER_SETTLED) | — | none |

## Entity Relationships (derived from `entities.md`)

```mermaid
erDiagram
    Order ||--o{ RecoveryOffer : "has one per affected line"
    RecoveryOffer ||--o{ BoardOfferView : "shown on the board"
    RecoveryOffer ||--o{ TableOffersView : "shown on each phone"
```
<!-- Text fallback: an Order has zero or more RecoveryOffers, one per affected line; each offer appears in the board's BoardOfferView and in each phone's TableOffersView. LineWords stands alone as a shared helper. -->

## Rules Summary (derived from `rules.md`)

- **Marking (BR21):** one offer per affected line of every Pending or Preparing order; unavailable marks the dish sold out; category dishes come through one new Menu read.
- **Alternatives (BR22):** same category, no slower, no dearer with the options it would get, not sold out, not a special; up to 10 from the server, 3 safe ones per phone.
- **Answers and settling (BR23):** own table, open visit, open offer, first answer wins; swap and remove through Ordering; settles at 5 minutes, checked every second and at start-up; an order finishing first closes the offer; never a higher total.
- **Board (BR24):** Unavailable and Delayed per line; a toast names the tables; "Asked table · m:ss"; "⇄ Changed".
- **Diner and bill (BR25):** sheet over any tab, one offer at a time; folds into a bar; answer sent once; "Someone at your table already chose"; the same words on My orders and the bill.
- **Every part (BR26):** own files plus the bill line and one Menu line; accessibility; within 2 seconds.

## Error and Edge Cases

| Case | What happens | Rule |
|---|---|---|
| The same dish marked twice | Lines that already have an open offer get no second one; a lit button sends nothing | BR21.1, BR24.1 |
| Delayed marked, then unavailable | An open delayed offer becomes an unavailable one in place, with a fresh 5 minutes and no "Keep waiting"; the dish becomes sold out | BR21.1 |
| Removing the order's last line, by answer or timeout | The offer is settled first, so the cancel's status listener closes only the order's other open offers; one `recovery.settled` per offer | BR23.2, BR23.3, BR23.4 |
| The settle check meets an order already finished or a line already gone | The offer closes as order-finished and is not retried | BR23.3 |
| A dish on two lines of one order | Two offers, each answered on its own | BR21.1 |
| No open order holds the dish | 201 with no offers; the toast says so; unavailable still marks it sold out | BR24.2 |
| An alternative sells out after the mark | The swap is refused `ITEM_SOLD_OUT`; the sheet drops it and keeps the offer open | BR23.2, BR25.3 |
| An answer from another table or an old visit | 404 NOT_FOUND | BR23.1 |
| "Keep waiting" sent for an unavailable dish | 400; nothing changes | BR23.1 |
| The diner cancels the order while an offer is open | The order's offers close as order-finished | BR23.4 |
| The settle check fails for one offer | Logged by offerId, retried next second; the others settle | BR23.3 |
| The table is closed with an open offer | Answers are refused from then on (the visit is no longer open); the offer settles by its own check, or closes at once if the close completes or cancels its order | BR23.1, BR23.3, BR23.4 |
| Phone allergies change while the sheet is open | Shown alternatives are worked out again | BR22.2 |

## Testing Notes for Code Generation

- **Unit tests:** alternative selection (category, prep time, price with carried and default options, sold out, special, ordering, the 10 limit); the phone's allergy filter and first 3; the offer state table above; LineWords.
- **Integration tests (real server, controllable clock):**
  - marking reaches two open orders and not a Completed one;
  - unavailable sets sold out; delayed does not;
  - answers: swap, remove (last line cancels), keep, and keep refused on unavailable;
  - two answers at once give one swap;
  - offer from another table or an old visit gives 404;
  - swap refused as sold out or dearer leaves the offer open;
  - timeout for each kind, with no phone open;
  - start-up settles overdue offers;
  - an order completed first closes its offer;
  - the totals never rise.
- **Browser tests (`e2e/u8-order-recovery/`):**
  - the mark reaches two tables within 2 seconds;
  - the Menu shows "Sold out";
  - the sheet with the phone's allergies filtering;
  - swap shows "⇄ Changed" on the ticket, My orders and the bill;
  - remove;
  - keep waiting;
  - two phones at once;
  - the 5 minutes, using the test clock hook;
  - folding and Escape;
  - several offers.
- **Mockup match (`e2e/u8-order-recovery/mockup-match.spec.ts`):**
  - states covered: kitchen board `marked`; Menu `recovery` and `recovery-delayed`; My orders `orders` and `chosen-elsewhere`; table bill `open`.
  - left out and listed: timers, call chips and chime on the board (U7); the special card and ready banner (U6); ratings (U9).
- **v1 and U5 tests** stay green. Any v1 bill test the line labels touch is listed under "v1 tests changed".

## Assumptions & Open Questions

None.
