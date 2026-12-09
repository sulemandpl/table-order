# Story Map by Unit: Table Order v2

Every story is mapped to the one Unit that finishes it, which runs its manual test cases at that Unit's sign-off [Q6]. Where an earlier Unit builds a server part the story needs, that part is built and tested there and listed under "Built earlier".

## Sources

- The team's answers in `units-generation-questions.md` [Q1] [Q2] [Q6].
- Stories US1.1 to US11.2 in `inception/user-stories/stories.md`; `unit-of-work.md`.

## Map

| Story | Unit ID | Directory | Built earlier |
|---|---|---|---|
| US1.1 | U5 | u5-foundation | |
| US1.2 | U5 | u5-foundation | |
| US1.3 | U5 | u5-foundation | |
| US1.4 | U5 | u5-foundation | |
| US1.5 | U5 | u5-foundation | |
| US2.1 | U5 | u5-foundation | |
| US2.2 | U5 | u5-foundation | |
| US3.1 | U5 | u5-foundation | |
| US3.2 | U5 | u5-foundation | |
| US3.3 | U5 | u5-foundation | |
| US4.1 | U5 | u5-foundation | |
| US4.2 | U6 | u6-diner-extras | Dish allergens (U5) |
| US4.3 | U6 | u6-diner-extras | Dish allergens, allergy store (U5) |
| US5.1 | U6 | u6-diner-extras | Specials server part (U5) |
| US5.2 | U6 | u6-diner-extras | Specials server part, special dishes (U5) |
| US5.3 | U6 | u6-diner-extras | Portion action in the place-order transaction (U5) |
| US5.4 | U6 | u6-diner-extras | End check and `special.ended` (U5) |
| US6.1 | U8 | u8-order-recovery | Ticket slots (U5) |
| US6.2 | U8 | u8-order-recovery | Dish facts, allergy store (U5) |
| US6.3 | U8 | u8-order-recovery | Ordering's swap a line (U5) |
| US6.4 | U8 | u8-order-recovery | Ordering's remove a line (U5) |
| US6.5 | U8 | u8-order-recovery | |
| US7.1 | U6 | u6-diner-extras | |
| US7.2 | U7 | u7-kitchen-extras | |
| US8.1 | U5 | u5-foundation | |
| US8.2 | U7 | u7-kitchen-extras | Calls server part, calls ended at close (U5) |
| US9.1 | U7 | u7-kitchen-extras | Ticket slots (U5) |
| US10.1 | U9 | u9-ratings-and-sales | |
| US10.2 | U9 | u9-ratings-and-sales | |
| US11.1 | U9 | u9-ratings-and-sales | |
| US11.2 | U9 | u9-ratings-and-sales | |

## Stories that span Units

- **US5.1 to US5.4 (Chef's Special):** server rules in U5, screens in U6. Tested at U6.
- **US8.1 and US8.2 (Calls):** the server and the diner's 🛎 sheet are in U5 (US8.1, tested at U5); the kitchen's call chips are in U7 (US8.2, tested at U7). US8.2's manual test cases start by calling from U5's 🛎 sheet, so they need only v1 and U5.
- **US6.3 and US6.4 (Recovery):** the line changes are Ordering's, in U5; the offer and answers are U8's. Tested at U8.
- **US4.x and US6.2 (allergies):** the allergy store and the "My allergies" sheet are U5's (US4.1, tested at U5), so U6 (US4.2, US4.3) and U8 (US6.2, whose test cases start by setting Milk on that sheet) each use it without needing each other.

## Order within each Unit

- **U5:** data steps and dish facts, then order lines and options, then staff sign-in and the staff check, then Specials and Calls server parts, then live event names, then the diner design system, restyled screens and mount points, then the "My allergies" and 🛎 sheets, then the PIN screen and staff tabs.
- **U6:** allergy marks and the warning, then the special, then the ready banner, then the Specials screen.
- **U7:** timers, then the new-order alert and chime, then call chips.
- **U8:** Recovery offers and the settle check, then the kitchen marks, then the diner's offer.
- **U9:** the Tables and Billing read answers, then Ratings, then Sales.

## Coverage Check

- All 31 stories are assigned to exactly one Unit.
- Every Unit has stories: U5 12, U6 7, U7 3, U8 5, U9 4 (31 in all).

## Assumptions & Open Questions

None.
