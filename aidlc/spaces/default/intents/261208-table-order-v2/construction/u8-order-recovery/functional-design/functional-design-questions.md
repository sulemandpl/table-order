# Functional Design: Questions for U8 `u8-order-recovery`

U8 builds Smart Order Recovery end to end:
- the new server part Recovery, with its offers, the 5-minute settle check and the Recovery API (C16);
- the kitchen's "Unavailable" and "Delayed" marks on ticket lines;
- the diner's recovery sheet.

Its stories are US6.1 to US6.5. Swapping and removing lines are U5's Ordering services (C14, ADR-011): U8 calls them and never writes order lines itself.

These are already settled and are not asked again:
- who gets an offer: every active or changed line of the dish on a Pending or Preparing order, one offer per line (FR8.1, C16);
- the alternative rules and their order (FR8.2, C16): up to 10 from the server, and each phone shows the first 3 that are safe for its own allergies;
- the choices, and that "Keep waiting" is only for a delayed dish (FR8.3);
- swap, remove, the 5-minute outcome, the first answer wins, and the order finishing first (FR8.4 to FR8.8, the settle table in C16);
- the recovery sheet that folds into a bar, with Escape folding it (interaction spec);
- the words the screens must match;
- the mount points U8 fills: `ticket-line`, `app-overlay` and `my-orders-line` (C15).

This stage may ask up to 2 questions for this Unit, and only for a gap the earlier answers leave open. It found two.

## Q1. [Architect] The approved table bill mockup shows "⇄ Changed" and "Removed: unavailable · not charged" on bill lines, but the bill has no mount point. How does U8 show them?

U5's bill already lists a swapped line as its new dish and a removed line struck through at $0.00. The words "Changed" and "Removed: unavailable · not charged" are in the mockup and in the list of words the app must match. FR12.3 allows the bill to change for the "Changed" mark, with every touched v1 test listed under "v1 tests changed". No Unit built alongside U8 (U6, U7, U9) edits the bill screen: U9 adds only server services.

A. U8 makes one small, additive change to the table bill's line: a changed line shows "⇄ Changed", and a line removed because the dish was unavailable shows "Removed: unavailable · not charged". The words come from one shared helper in U8's own folder, which the kitchen ticket and My orders use too, so the three screens use the same words. The change is listed in `code-summary.md`, and any touched v1 bill test under "v1 tests changed". (Recommended)
B. U8 leaves the bill as U5 built it: the new dish, and the removed line struck through at $0.00 with no words. The mockup-match check leaves these two labels out and lists them.
X. Other (please specify)

[Answer]: A

## Q2. [Product] Several dishes of the same table can be marked at once, for example two Mains off in one rush. What does a phone show when more than one offer is open?

A. One recovery sheet at a time, the offer that ends soonest first, with "1 of 2" beside the heading. When it is answered or settles, the next one shows. The fold bar shows the soonest countdown and "2 dishes to choose". On My orders, each affected line shows its own "Choose by m:ss" link, which opens the sheet on that offer. (Recommended)
B. One sheet that lists every open offer, one section per dish, each with its own choices and countdown.
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

The design also takes these choices. Accept them as a list, or turn them into questions.

- **The kitchen marks** (FR8.1, the `marked` mockup state):
  - Every active or changed line of a Pending or Preparing ticket shows "⊘ Unavailable" and "⏳ Delayed", with accessible names "Mark <dish> unavailable" and "Mark <dish> delayed".
  - Pressing one marks the dish for every open order that holds it. The pressed button then stays on ("marked unavailable") while any offer for that dish is open, and pressing it again sends nothing.
  - A line that already has an open offer is not offered again.
  - The board shows a toast, for example "Mushroom Risotto marked unavailable · Tables 3 and 9 are choosing what to do. It now shows Sold out on the Menu."
  - If no open order holds the dish, the toast says "No open order holds Mushroom Risotto.", and "Unavailable" still marks it sold out.
  - Each line with an open offer shows "⏳ Asked table · m:ss", counting down every second.
  - The kitchen makes the dish orderable again with v1's sold-out switch in the board's availability panel.
- **The settle check** (FR8.6): the server checks every second, as the specials end check does. When the server starts, it also settles any offer whose 5 minutes ran out while it was stopped. Settling takes its own transaction for each offer, so one failure does not stop the others.
- **The recovery sheet** (FR8.2 to FR8.7):
  - It opens over any diner tab from the `app-overlay` mount point. It shows the dish, why ("is off" or "is running late"), the m:ss countdown, and up to 3 alternatives safe for this phone's allergies, each with "Swap →". Then "Remove this dish", with "Keep waiting" first for a delayed dish.
  - The pressed button shows a spinner and every choice is disabled until the answer is back, so a double tap swaps once.
  - When another phone answered first (`OFFER_SETTLED`), the sheet shows "Someone at your table already chose" with what was chosen, then closes.
  - A phone that opens later reads `GET /api/tables/{id}/offers` and shows each open offer for the time left.
- **My orders** (FR8.4 to FR8.6): a swapped-in line shows "⇄ Changed". A line removed because the dish was unavailable shows "Removed: unavailable", struck through at $0.00. A line with an open offer shows "Choose by m:ss".
- **Offers a phone reads** (C16): `GET /api/tables/{id}/offers` returns every offer of the table's open visit, open or settled, so a phone opened later can still show what happened.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B

## Follow-up questions (from the assumptions)

## Q3. [Product] How do the kitchen's marks work on a ticket line?

A. Every active or changed line of a Pending or Preparing ticket shows "⊘ Unavailable" and "⏳ Delayed" ("Mark <dish> unavailable" / "delayed"). One press marks the dish for every open order holding it; the button then stays on while any offer for it is open, and pressing again sends nothing. A line that already has an open offer is not offered again. A toast names the tables asked ("Tables 3 and 9 are choosing what to do. It now shows Sold out on the Menu."), or says "No open order holds <dish>." Each asked line shows "⏳ Asked table · m:ss", counting down every second. The dish is made orderable again with v1's sold-out switch in the board's availability panel. (Recommended)
B. The same, but pressing a lit mark again withdraws it: open offers close with no change and an unavailable dish goes back on the Menu.
X. Other (please specify)

[Answer]: A

## Q4. [Architect] How does the server settle offers after 5 minutes?

A. It checks every second, as the specials end check does. At start-up it also settles any offer whose 5 minutes ran out while it was stopped. Each offer settles in its own transaction, so one failure does not stop the others; a failure is logged and retried on the next check. (Recommended)
B. A separate timer per offer, set when the offer is made and set again at start-up.
X. Other (please specify)

[Answer]: A

## Q5. [Product] What does the recovery sheet show, and how does it handle answers?

A. It opens over any diner tab and shows the dish, why ("is off" or "is running late"), an m:ss countdown, up to 3 alternatives safe for this phone's allergies each with "Swap →", then "Remove this dish", with "Keep waiting" first for a delayed dish. The pressed button shows a spinner and every choice is disabled until the answer is back. If another phone answered first, it shows "Someone at your table already chose" with what was chosen, then closes. A phone opened later shows each open offer for the time left. (Recommended)
B. The same, but the sheet stays open after another phone answers, showing the result until the diner closes it.
X. Other (please specify)

[Answer]: A

## Q6. [Product] How do affected lines read on My orders?

A. A swapped-in line shows "⇄ Changed". A line removed because the dish was unavailable shows "Removed: unavailable", struck through at $0.00. A line with an open offer shows "Choose by m:ss". (Recommended)
B. The same, but a removed line is hidden from My orders instead of struck through.
X. Other (please specify)

[Answer]: A

## Q7. [Architect] Which offers does a phone read when it opens?

A. Every offer of the table's open visit, open or settled, so a phone opened later still shows what happened. Offers of an earlier visit are never sent. (Recommended)
B. Only open offers, plus offers settled in the last 10 minutes.
X. Other (please specify)

[Answer]: A
