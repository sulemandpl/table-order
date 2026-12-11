# Business Rules: U8 `u8-order-recovery`

The rules Smart Order Recovery follows. Numbering carries on after U7 (BR17 to BR20):
- BR21 marking a dish and making offers;
- BR22 alternatives;
- BR23 answers and settling;
- BR24 the kitchen board;
- BR25 the diner's screens and the bill;
- BR26 rules for every U8 part.

## Sources

- Requirements FR8.1 to FR8.8, FR12.3, NFR1, NFR3, NFR8 (`inception/requirements-analysis/requirements.md`).
- The acceptance criteria of US6.1 to US6.5 (`inception/user-stories/stories.md`), mapped to U8 in `inception/units-generation/unit-of-work-story-map.md`.
- The Unit (`inception/units-generation/unit-of-work.md`), the components (`inception/domain-design/components.md`) and the contracts C13, C14, C15 and C16 with its settle table (`inception/contract-design/contract-summary.md`).
- The interaction spec and mockups (`inception/refined-mockups/`).
- The team's answers in `functional-design-questions.md`: [Q1] to [Q7].

```yaml
rules:
  # ---------------- BR21 Marking a dish and making offers ----------------
  - id: BR21.1
    statement: A mark reaches every active or changed line of the dish on a Pending or Preparing order, one offer per line.
    category: policy
    applies_to: POST /api/recovery/marks
    trigger: staff mark a dish unavailable or delayed
    logic: >
      In one write transaction: check itemId exists (else 404 ITEM_NOT_FOUND) and kind is unavailable or
      delayed (else 400 VALIDATION_FAILED). IF kind is unavailable THEN menu.setSoldOut(itemId, true).
      For each order from ordering.listOpenOrdersWithItem, for each of its active or changed lines of
      itemId that has no open offer: create an offer (BR21.2) and publish recovery.offered.
      IF the line already has an open delayed offer and kind is unavailable THEN that offer becomes an
      unavailable one in place: same offerId, kind unavailable, markedAt now, expiresAt now + 5 minutes,
      alternatives worked out again; publish recovery.offered again, and every phone replaces it, so
      "Keep waiting" goes. Any other repeat (same kind, or delayed over unavailable) changes nothing.
      Answer 201 with the new offers (possibly none). Completed and Cancelled orders are never reached.
    violation: ITEM_NOT_FOUND, VALIDATION_FAILED, SIGN_IN_REQUIRED
    source: FR8.1 [Q3]

  - id: BR21.2
    statement: An offer records the line, the reason and its 5 minutes, with alternatives worked out once at the mark.
    category: calculation
    applies_to: RecoveryOffer
    trigger: BR21.1
    logic: >
      markedAt = now; expiresAt = markedAt + 5 minutes; status open; alternatives per BR22.1, stored with
      the offer so every phone and every answer uses the same list.
    violation: none
    source: FR8.2, FR8.6

  - id: BR21.3
    statement: Marking a dish unavailable makes it "Sold out" on every Menu; marking it delayed leaves it orderable.
    category: policy
    applies_to: Menu (through C14 setSoldOut)
    trigger: BR21.1
    logic: >
      unavailable: setSoldOut true, which publishes item.availability_changed as v1's switch does.
      delayed: no change to the Menu. Turning the dish back on is v1's sold-out switch in the board's
      availability panel; U8 never turns it back on itself.
    violation: none
    source: FR8.1 [Q3]

  - id: BR21.4
    statement: Recovery lists a category's dishes through one new Menu read, not by reading Menu's tables.
    category: constraint
    applies_to: Menu services (C14)
    trigger: BR22.1
    logic: >
      U8 adds listCategoryItemIds(tx, categoryId) to Menu's services in a new file
      server/components/menu/categoryItems.ts, with one line in the service list of
      server/components/menu/index.ts, the same pattern C14 sets for U9's additions. It returns the ids of
      the category's dishes in menu order. Recovery then reads their facts with getItemFacts.
    violation: a review finding
    source: C14 (a component reads others only through ctx.services)

  # ---------------- BR22 Alternatives ----------------
  - id: BR22.1
    statement: An alternative is in the same category, no slower, no dearer with the options it would actually get, not sold out, and not a special; up to 10, quickest, cheapest, then name.
    category: calculation
    applies_to: RecoveryOffer.alternatives
    trigger: BR21.2
    logic: >
      candidates = the category's dishes except the marked one and any special dish.
      For each: carriedChoiceIds = the line's chosen options whose option group the candidate also has;
      price = priceWithChoices(candidate, carriedChoiceIds, fillMissing) (its defaults for every other group).
      Keep it IF not sold out AND prepMinutes <= the marked dish's prepMinutes AND price.unitPriceCents <=
      the line's unit price with its options. Order by prepMinutes, then unitPriceCents, then name; keep
      the first 10, each with { itemId, name, prepMinutes, unitPriceCents, allergens, carriedChoiceIds }.
    violation: a dish breaking any rule is never listed
    source: FR8.2, FR8.8

  - id: BR22.2
    statement: Each phone shows the first 3 alternatives with none of its own allergens.
    category: calculation
    applies_to: TableOffersView.shownAlternatives
    trigger: the sheet shows an offer; the phone's allergies change
    logic: >
      shown = the offer's alternatives, in order, keeping those whose allergens share none with the phone's
      allergies, first 3. Another phone at the table may show a dish this phone hides. IF none THEN the
      sheet shows "No other <category> is as quick and costs the same or less." with only the other choices.
    violation: none
    source: FR8.2, FR8.3, FR8.7

  # ---------------- BR23 Answers and settling ----------------
  - id: BR23.1
    statement: An answer is accepted only from the offer's own table while its visit is open, and only while the offer is open.
    category: authorization
    applies_to: POST /api/offers/{offerId}/answer
    trigger: a diner answers
    logic: >
      In one write transaction, read the offer. IF missing, or tableId or visitId differ from the offer's,
      or that visit is no longer the table's open visit THEN 404 NOT_FOUND. IF status is not open THEN
      409 OFFER_SETTLED with details.offer. IF choice is wait and kind is unavailable THEN 400
      VALIDATION_FAILED. IF choice is swap and itemId is not one of the offer's alternatives THEN 400
      VALIDATION_FAILED. Because the check and the change are in one transaction, the first answer wins
      and every later one gets OFFER_SETTLED.
    violation: NOT_FOUND, OFFER_SETTLED, VALIDATION_FAILED
    source: FR8.7, C16

  - id: BR23.2
    statement: Swap replaces the line through Ordering with the same quantity and carried options; remove takes it off; keep changes nothing.
    category: policy
    applies_to: answer choices
    trigger: BR23.1 passes
    logic: >
      The offer is settled first, then the order is changed, in the same transaction: set status (swapped,
      removed or kept), settledBy diner, settledAt now (and chosenItemId for a swap); then
      swap: ordering.swapLine(number, lineId, { itemId, choiceIds: that alternative's carriedChoiceIds });
      remove: ordering.removeLine(number, lineId, 'unavailable' when kind is unavailable, else 'diner');
      wait: no call. Because the offer is no longer open, the status listener (BR23.4), which runs inside
      removeLine when the last line cancels the order, closes only the order's other open offers and never
      this one. Publish recovery.settled once for this offer. Answer 200 with the settled offer.
      IF swapLine refuses with ITEM_SOLD_OUT or VALIDATION_FAILED reason dearer THEN the whole transaction
      rolls back, the offer stays open, and the refusal is answered as it is.
      IF Ordering answers STATUS_CONFLICT or LINE_NOT_FOUND (the order finished or the line went) THEN
      settle the offer closed, order-finished, publish recovery.settled, and answer 409 OFFER_SETTLED.
    violation: ITEM_SOLD_OUT, VALIDATION_FAILED, OFFER_SETTLED
    source: FR8.4, FR8.5, FR8.8, ADR-011

  - id: BR23.3
    statement: An offer nobody answers settles at its 5 minutes, even with no phone open.
    category: policy
    applies_to: the settle check
    trigger: every second; at start-up
    logic: >
      Find open offers with expiresAt <= now. For each, in its own write transaction, settle first, then
      change the order, as in BR23.2: unavailable -> status removed, timeout, then removeLine(reason
      unavailable); delayed -> status kept, timeout. Publish recovery.settled once. IF Ordering answers
      STATUS_CONFLICT or LINE_NOT_FOUND THEN roll back and, in a fresh transaction, settle the offer closed,
      order-finished, so it is never retried. Any other failure is logged with the offerId (never order
      contents beyond ids) and the offer is tried again on the next check. Start-up runs the same pass once before the first second.
    violation: none
    source: FR8.6 [Q4]

  - id: BR23.4
    statement: An order that is Completed or Cancelled first closes its open offers with no change.
    category: policy
    applies_to: Ordering's onStatusChange listener
    trigger: an order's status changes to COMPLETED or CANCELLED
    logic: >
      Inside that change's transaction, settle every offer of the order that is still open: closed,
      order-finished, and publish recovery.settled for each. An offer being answered or timed out is
      already settled (BR23.2, BR23.3) and is left as it is. The listener never throws for an order with
      no offers.
    violation: none
    source: FR8.7

  - id: BR23.5
    statement: The diner reads every offer of the table's open visit, open or settled.
    category: policy
    applies_to: GET /api/tables/{tableId}/offers?visitId=
    trigger: a phone opens the table; the stream asks for a reload
    logic: >
      IF the table is closed or visitId is not its open visit THEN 409 TABLE_CLOSED. ELSE answer every offer
      of that visit by markedAt. Offers of earlier visits are never sent.
    violation: TABLE_CLOSED
    source: FR8.6 [Q7]

  - id: BR23.6
    statement: No recovery path raises an order's total.
    category: validation
    applies_to: swap, remove, timeout
    trigger: any change BR23.2 or BR23.3 makes
    logic: Alternatives are filtered by BR22.1, and Ordering's swapLine refuses dearer swaps itself (C14).
    violation: VALIDATION_FAILED reason dearer
    source: FR8.8

  # ---------------- BR24 The kitchen board ----------------
  - id: BR24.1
    statement: Each active or changed line of a Pending or Preparing ticket has "⊘ Unavailable" and "⏳ Delayed"; a lit mark sends nothing.
    category: policy
    applies_to: ticket-line mount point
    trigger: the ticket shows
    logic: >
      Buttons with accessible names "Mark <dish> unavailable" / "Mark <dish> delayed", aria-pressed, 44 px.
      A kind with an open offer for the dish is lit ("<dish> marked unavailable") and does nothing.
      Pressing an unlit one disables both while sending, posts the mark once, then shows the toast (BR24.2).
      A failed mark shows the error's message and keeps the buttons as they were.
    violation: none
    source: FR8.1 [Q3]

  - id: BR24.2
    statement: After a mark the board names the tables asked.
    category: policy
    applies_to: board-top mount point (U8's toast host)
    trigger: the mark answers 201
    logic: >
      Toast "<dish> marked unavailable" or "marked delayed", then "Tables <a> and <b> are choosing what to
      do." and, for unavailable, "It now shows Sold out on the Menu.". With no offers: "No open order
      holds <dish>." (still sold out for unavailable).
    violation: none
    source: FR8.1 [Q3]

  - id: BR24.3
    statement: A line with an open offer shows "⏳ Asked table · m:ss", counting down every second; a changed line shows "⇄ Changed".
    category: policy
    applies_to: ticket-line mount point, BoardOfferView
    trigger: every second; recovery.* and order.line_* events
    logic: >
      The board reads GET /api/recovery/marks once and on every stream.reload, applies recovery.offered
      and recovery.settled, and counts down from expiresAt. When an offer settles, its chip goes. A line
      whose state is changed shows "⇄ Changed" (LineWords).
    violation: none
    source: FR8.1, FR8.4, NFR1 [Q3]

  # ---------------- BR25 The diner's screens and the bill ----------------
  - id: BR25.1
    statement: Every phone at the table shows the recovery sheet over its current tab, one offer at a time, soonest first.
    category: policy
    applies_to: app-overlay mount point, TableOffersView
    trigger: recovery.offered for this table; the phone opens with open offers
    logic: >
      Read GET /api/tables/{id}/offers on open and on every stream.reload; apply recovery.offered and
      recovery.settled. The sheet shows the open offer that ends soonest: "A dish in order #<n> is off" or
      "... is running late", the dish, the m:ss countdown, "1 of <k>" when k > 1, the shown alternatives
      (BR22.2) each with "Swap →", "Remove this dish", and for a delayed dish "Keep waiting" first, with
      the note of what happens if nobody chooses. Focus goes to its heading; arrival is announced
      assertively once; the countdown is read on focus only.
    violation: none
    source: FR8.2, FR8.3, FR8.6, NFR3 [Q2, Q5]

  - id: BR25.2
    statement: The sheet folds into a bar above the tab bar and reopens from it; Escape folds it.
    category: policy
    applies_to: RecoverySheet, FoldBar
    trigger: ⌄, swipe down, Escape; tapping the bar
    logic: >
      Folded, the bar shows the soonest countdown and "<k> dishes to choose" when k > 1, and never covers
      the tab bar. Focus moves to the bar on fold and to the heading on reopen. The sheet stays until each
      offer is answered or settled.
    violation: none
    source: FR8.6 [Q2]

  - id: BR25.3
    statement: An answer is sent once; a settled offer shows what was chosen.
    category: policy
    applies_to: RecoverySheet
    trigger: Swap, Remove or Keep waiting
    logic: >
      The pressed button shows a spinner and every choice is disabled until the answer returns.
      200: the offer closes; the next one shows. 409 OFFER_SETTLED: show "Someone at your table already
      chose" with what was chosen (or what the 5 minutes did), then close. ITEM_SOLD_OUT or dearer: show
      the message, drop that alternative from this sheet, re-enable the others. Other failure: show the
      message and re-enable the choices.
    violation: none
    source: FR8.4, FR8.7, NFR8 [Q5]

  - id: BR25.4
    statement: My orders labels each affected line.
    category: policy
    applies_to: my-orders-line mount point
    trigger: the line shows
    logic: >
      Open offer: "Choose by m:ss", a link that opens the sheet on that offer. Changed line: "⇄ Changed".
      Line removed with reason unavailable: "Removed: unavailable" beside U5's struck-through $0.00 line.
      The order's total and Cancelled status are U5's.
    violation: none
    source: FR8.4, FR8.5, FR8.6 [Q2, Q6]

  - id: BR25.5
    statement: The table bill labels changed and unavailable-removed lines with the same words.
    category: policy
    applies_to: U5's bill line (billView.ts builds the row, OrderCard.tsx draws it; both changed by U8), LineWords
    trigger: the bill shows a line
    logic: >
      Changed: "⇄ Changed". Removed with reason unavailable: "Removed: unavailable · not charged". The
      words come from U8's LineWords helper, which the ticket and My orders use too. The bill line is
      built in two U5 files: billView.ts adds an optional label to each row from the line's state and
      removedReason, and OrderCard.tsx shows it. Rows without a label render exactly as before.
    violation: none
    source: FR8.4, FR8.5, FR12.3 [Q1]

  # ---------------- BR26 Every U8 part ----------------
  - id: BR26.1
    statement: U8 changes only its own files, plus the bill line and the one Menu service line it needs.
    category: constraint
    applies_to: the whole Unit
    trigger: always
    logic: >
      New: server/components/recovery/ (found by U5's folder discovery), server/components/menu/categoryItems.ts,
      client/src/recovery/, and U8's files in the ticket-line, board-top, app-overlay and my-orders-line
      folders. Edited U5 files: the bill line, client/src/screens/staff/bill/billView.ts and OrderCard.tsx (the
      line label, [Q1]), and one line in server/components/menu/index.ts (BR21.4, a C14 addition that
      code-summary.md records as such). No other v1 or U5 file, route or test changes.
      None of these files is planned to be edited by U6, U7 or U9; this is checked again at merge,
      including that line of menu/index.ts. code-summary.md
      lists the exact changed lines, and any touched v1 bill test under "v1 tests changed".
    violation: a review finding
    source: FR12.3, C14, ADR-011 [Q1]

  - id: BR26.2
    statement: Every U8 control is keyboard-reachable with a 44 px touch area, nothing relies on colour alone, and motion stops under reduced motion.
    category: policy
    applies_to: marks, sheet, fold bar, My orders link
    trigger: always
    logic: The sheet is a dialog labelled by its heading, not focus-trapping while folded; chips and marks carry words; the sheet and bar appear without sliding under reduced motion.
    violation: the Build and Test keyboard and accessibility checks
    source: NFR3

  - id: BR26.3
    statement: Every offer, answer and settlement reaches the table's phones, the board and the bill within 2 seconds.
    category: policy
    applies_to: recovery.* events, order.line_* events
    trigger: BR21.1, BR23.2, BR23.3, BR23.4
    logic: Events are published in the same transaction as the change and applied by each screen as soon as U5's live client delivers them.
    violation: the Unit's live browser tests time it
    source: NFR1
```

## Rules Summary

| Rule | Says | Source |
|---|---|---|
| BR21.1 | One offer per affected line of every open order | FR8.1 |
| BR21.2 | Offer holds the line, reason, 5 minutes, alternatives | FR8.2, FR8.6 |
| BR21.3 | Unavailable means Sold out; delayed stays orderable | FR8.1 |
| BR21.4 | Category dishes through one new Menu read | C14 |
| BR22.1 | Same category, no slower, no dearer, not sold out; up to 10 | FR8.2, FR8.8 |
| BR22.2 | Each phone shows the first 3 safe for its allergies | FR8.2, FR8.3, FR8.7 |
| BR23.1 | Own table, open visit, open offer; first answer wins | FR8.7 |
| BR23.2 | Swap and remove through Ordering; keep changes nothing | FR8.4, FR8.5, FR8.8 |
| BR23.3 | Settle at 5 minutes, checked every second and at start-up | FR8.6 |
| BR23.4 | Order finished first closes its offers | FR8.7 |
| BR23.5 | Phone reads every offer of the open visit | FR8.6 |
| BR23.6 | Never a higher total | FR8.8 |
| BR24.1 | Unavailable and Delayed per line; lit mark sends nothing | FR8.1 |
| BR24.2 | Toast names the tables asked | FR8.1 |
| BR24.3 | "Asked table · m:ss" and "⇄ Changed" on the ticket | FR8.1, FR8.4 |
| BR25.1 | Sheet over any tab, one offer at a time | FR8.2, FR8.3, FR8.6 |
| BR25.2 | Folds into a bar; Escape folds | FR8.6 |
| BR25.3 | Answer sent once; "already chose" shows the result | FR8.4, FR8.7 |
| BR25.4 | My orders: "Choose by", "Changed", "Removed: unavailable" | FR8.4 to FR8.6 |
| BR25.5 | Bill: "Changed", "Removed: unavailable · not charged" | FR8.4, FR8.5, FR12.3 |
| BR26.1 | Own files plus the bill line (two files) and one Menu line | FR12.3, C14 |
| BR26.2 | Keyboard, 44 px, words not colour, reduced motion | NFR3 |
| BR26.3 | Everything on screen within 2 seconds | NFR1 |

## Assumptions & Open Questions

None.
