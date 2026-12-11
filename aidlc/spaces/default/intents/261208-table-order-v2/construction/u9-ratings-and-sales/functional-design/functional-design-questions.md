# Functional Design: Questions for U9 `u9-ratings-and-sales`

U9 builds what happens after a table closes, and the owner's look back:
- the new server parts Ratings and SalesReport (C17, C18);
- the Tables and Billing read answers they need (C14);
- the diner's rating smileys in the closed card;
- the staff Ratings and Sales screens.

Its stories are US10.1, US10.2, US11.1 and US11.2.

These are already settled and are not asked again:
- which dishes can be rated, one rating per dish per phone with a later tap replacing it, and until when (FR11.1, FR11.4, C17);
- the score, the 2-rating floor, the tie rules and "Not enough ratings yet" (FR11.3);
- what each day row holds, "n/a" and the zero cases, and that a visit counts on the day it closed (FR3.1 to FR3.4, C18);
- the restaurant's local time (NFR7);
- the chart above the table, with bars that are not links (interaction spec);
- the tab order: Kitchen board, ★ Specials, Sales, Ratings;
- the words the screens must match.

This stage may ask up to 2 questions for this Unit, and only for a gap the earlier answers leave open. It found one.

## Q1. [Architect] A day's visits open at `/staff/sales/<YYYY-MM-DD>`, but U5's staff routes match a tab's path exactly. How does U9 reach the day page?

U5 builds one route per staff tab file, for its exact path. So `/staff/sales` opens Sales, but `/staff/sales/2026-12-08` opens the "page not found" screen. The interaction spec names `/staff/sales/<YYYY-MM-DD>` for a day, and "← All days" goes back to `/staff/sales`. U6 adds only its own tab file and does not edit the staff routes.

A. U9 makes one small, additive change to U5's staff routes: each tab's route also matches the paths under it (`<path>/*`). `/staff/sales/2026-12-08` then opens the Sales screen, which reads the day from the address and shows that day's visits. The Kitchen board keeps its own exact route, and the change is listed in `code-summary.md`. (Recommended)
B. U9 changes no U5 file. The day page opens at `/staff/sales?day=2026-12-08` instead, and the different address is listed against the interaction spec.
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

The design also takes these choices. Accept them as a list, or turn them into questions.

- **The dishes to rate** (FR11.1, AC10.1.4):
  - The list holds one row per dish on the closed visit's bill: active and changed lines of orders that were not cancelled.
  - A dish ordered on several lines, or with different options, is one row, rated once, under its menu name.
  - A swapped-in dish is listed. A dish removed by recovery, or by the diner, is not.
- **The rating card** (FR11.1, interaction spec):
  - The smileys show in the "This table was closed" card from the `after-close` mount point, with "😊 Happy", "😐 Neutral" and "☹️ Unhappy" as real buttons with `aria-pressed`.
  - A tap shows the choice at once and saves it. A failed save puts the earlier choice back and shows the error.
  - After the first tap, "Thanks! <n> of <m> dishes rated." appears.
  - The phone keeps a random id under `table-order:phone-id`, made the first time it rates.
  - A `RATING_NOT_ALLOWED` answer (a new visit has opened) hides the smileys.
- **Today on the Ratings screen** (FR11.2, AC10.2.4):
  - "Today" is the local day on which each rating was last saved.
  - The screen updates live from `ratings.saved` on the staff stream, and reads today's figures again after a reconnect.
  - A dish's name is its current menu name.
- **The Sales figures** (FR3.1 to FR3.4):
  - A day holds the visits closed on that local day.
  - Takings are the sum of those visits' bills (the same rules as the table bill).
  - Best sellers count the quantity on those bills by dish, removed lines left out.
  - The average covers the Completed orders of those visits, from placed to Completed, rounded to whole minutes.
  - All 30 days are listed. The mockup's "…23 more days" is only a shortcut in the mockup.
  - A day with visits but only cancelled orders shows $0.00, "— (every order was cancelled)" and "n/a".
- **Computing on request** (C18): the figures are worked out each time the screen asks, in one read transaction, with no stored totals. The day list reads only the 30 days it shows.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B

## Follow-up questions (from the assumptions)

## Q2. [Product] Which dishes does the rating list hold?

A. One row per dish on the closed visit's bill: active and changed lines of orders that were not cancelled. A dish ordered on several lines, or with different options, is one row, rated once, under its menu name. A swapped-in dish is listed; a dish removed by recovery or by the diner is not. (Recommended)
B. One row per bill line, so the same dish with different options is rated separately.
X. Other (please specify)

[Answer]: A

## Q3. [Product] How does the rating card behave?

A. The smileys show in the "This table was closed" card as "😊 Happy", "😐 Neutral" and "☹️ Unhappy" buttons with `aria-pressed`. A tap shows the choice at once and saves it; a failed save puts the earlier choice back and shows the error. "Thanks! <n> of <m> dishes rated." appears after the first tap. The phone keeps a random id under `table-order:phone-id`, made the first time it rates. When a new visit opens, the smileys hide. (Recommended)
B. The same, but a tap shows as chosen only once the server has saved it.
X. Other (please specify)

[Answer]: A

## Q4. [Product] What does "today" mean on the Ratings screen, and does it update by itself?

A. Today is the local day on which each rating was last saved. The screen updates live when a rating is saved, and reads today's figures again after a reconnect. A dish shows its current menu name. (Recommended)
B. The same day rule, but the screen only updates when it is opened or reloaded.
X. Other (please specify)

[Answer]: A

## Q5. [Product] How are the Sales figures worked out?

A. A day holds the visits closed on that local day. Takings are the sum of those visits' bills (the table bill's rules). Best sellers count the quantity on those bills by dish, removed lines left out. The average covers the Completed orders of those visits, from placed to Completed, in whole minutes. All 30 days are listed. A day whose visits had only cancelled orders shows $0.00, "— (every order was cancelled)" and "n/a". (Recommended)
B. The same, but the average covers every order Completed on that day, whatever day its visit closed.
X. Other (please specify)

[Answer]: A

## Q6. [Architect] Are the Sales figures stored or worked out each time?

A. Worked out each time the screen asks, in one read transaction, with no stored totals; the day list reads only the 30 days it shows. (Recommended)
B. Stored as a daily summary when each table closes, and read from there.
X. Other (please specify)

[Answer]: A
