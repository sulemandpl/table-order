# Requirements Analysis: Questions

These build on the approved intent statement (`ideation/intent-capture/intent-statement.md`), the scope document (`ideation/scope-definition/scope-document.md`) and the v1 code notes (`aidlc/spaces/default/codekb/table-order/`). Anything those already settle is not asked again.

The brief's open questions come first. Of its five, Q1 (which features) and Q2 (which v1 screens change) were settled in Intent Capture and Scope Definition; Q4 (second language) and Q5 (wait-time display) belong to features the team did not pick. Q3 (do staff-only actions sit behind the PIN?) was settled in Scope Definition: the PIN protects every staff step, including specials, sales and ratings. Q1 below asks what that still leaves open.

## Q1. [Product owner] Staff PIN: where does the PIN come from, and how long does a sign-in last?

Follow-up to the brief's open question 3. The PIN guards the kitchen board, the table bill, the chef's special, past visits and sales, and today's ratings. A PIN can never be written into the code, so it has to come from somewhere when the app starts.

A. The PIN (4 to 6 digits) is set in the `STAFF_PIN` setting when the app starts; if it is not set, the app makes up a random PIN and prints it once in the terminal. One PIN for all staff. A sign-in lasts 12 hours (one shift) on that browser, or until staff tap Sign out (Recommended)
B. As A, but the sign-in ends when the browser is closed
C. Two PINs: a kitchen PIN for the board and the bill, and a manager PIN that also opens past visits, sales and ratings
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] Smart Order Recovery: what happens if the diner does not pick an alternative?

When staff mark a dish unavailable or delayed, the diner is shown suitable alternatives. Nothing yet says what happens if no alternative fits, if the diner wants none of them, or if they never answer.

A. Next to the alternatives the diner can tap "Remove this dish" and, for a delay only, "Keep waiting". With no answer within 5 minutes, an unavailable dish is removed from the order and the total goes down; a delayed dish stays on the order. With no suitable alternative, the diner sees only those choices (Recommended)
B. Without the diner's answer nothing changes; staff decide on the kitchen board
C. The choice stays open until the table is closed; an unavailable dish still on the order then is left off the bill
X. Other (please specify)

[Answer]: A

## Q3. [Product owner] Kitchen ticket timers: when does a ticket turn amber, and when red?

Tickets turn amber, then red, as an order ages. This sets the two limits, counted from when the order was placed until it is Completed.

A. Amber after 10 minutes, red after 20 minutes (Recommended)
B. Amber after 5 minutes, red after 10 minutes
C. Per order: amber once it is older than the longest typical preparation time of its dishes, red at twice that
X. Other (please specify)

[Answer]: A

## Q4. [Product owner] Chef's special drop: what dish can staff launch as a special?

A special shows live on every open menu with a countdown and a stock count. Allergy shield and Smart Order Recovery need every dish to have its allergens, options and preparation time, so this decides where a special's dish comes from.

A. Staff pick one of a few special dishes that come with the app (each with its name, picture, price, allergens and preparation time, hidden until launched), then set how long it runs (5 to 120 minutes) and how many there are (1 to 99) (Recommended)
B. Staff type in a new dish on the spot: name, description, price, emoji, allergens and preparation time, then the time and stock
C. Staff pick an existing menu dish and give it a special price, a time and a stock
X. Other (please specify)

[Answer]: A

## Q5. [Product owner] Rate your meal: how does a diner rate, and what do staff see?

After the table is closed, the diner rates each dish with one tap; staff see today's best- and worst-rated dishes.

A. Thumbs up or thumbs down per dish, shown with the "This table was closed" notice until the diner leaves the page. Staff see today's 3 best and 3 worst dishes by share of thumbs up, counting only dishes with at least 2 ratings (Recommended)
B. 1 to 5 stars per dish; staff see today's 3 highest and 3 lowest average scores
C. One smiley per dish out of three (happy, neutral, unhappy); staff see each dish's counts for today
X. Other (please specify)

[Answer]: C

## Q6. [Developer] Make it yours: how is the "one dish once per order" rule lifted without breaking the database rule?

v1's database allows each dish only once per order (`order_lines` has a unique rule on order and dish), and a v1 test checks that. Make it yours needs the same dish more than once with different options (change C2). The database this kind of app uses cannot remove a unique rule in place, and the project rule says the database only gains new tables and columns, with v1 data migrated, never wiped.

A. Add a new order-lines table without that rule, copy every v1 order line into it once when v2 first starts, and read and write lines only there from then on. The old table stays as it was, so nothing v1 stored is changed or lost (Recommended)
B. Rebuild the existing order-lines table once without the rule, copying all its rows across. A one-off exception to "only add" that the team accepts here
C. Keep the rule: a dish with different options goes in a second order. This changes the approved change C2
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

Every other open point is settled below with the recommended choice. Accept them as a list, or turn them into questions.

- **Wrong PIN:** after 5 wrong PINs in a row, that browser waits 30 seconds before it can try again.
- **Order ready banner:** when an order turns Completed, the diner sees a banner on whichever diner screen is open, and the phone vibrates briefly where it can. No sound.
- **New-order alert:** a new ticket on the kitchen board is highlighted for 10 seconds with a short chime; staff can mute the chime on the board.
- **Call the waiter / Ask for the bill:** both buttons sit on the diner screens. The table's card on the kitchen board pulses until staff tap Done on it; the diner sees "Staff are on the way" until then; pressing again meanwhile changes nothing.
- **Which orders recovery affects:** orders holding the dish that are not yet Completed (Pending or Preparing). Marking a dish unavailable also marks it sold out on the Menu.
- **Which alternatives:** dishes from the same category, safe for the diner's allergies, at the same price or cheaper with the chosen options carried over where they apply, with the same or a shorter preparation time; at most 3, quickest first.
- **The swapped dish:** keeps its quantity; the kitchen ticket shows it as changed, and the bill and My orders show the new total.
- **Dish facts for v1's 12 dishes:** each gets its allergens (from the 14 food allergens restaurants must declare), a typical preparation time and its options, added once by a data step, because v1's menu seed never runs again.
- **Options:** each option group is either one choice (spice level, size) or several (no onions, extra cheese), and each option adds 0 or more cents to the price. Each customised dish is its own line in the Cart.
- **Allergies:** kept on the diner's phone and remembered across visits on that phone; there are no diner accounts. The Cart warns before an unsafe order, but the diner can still place it after confirming.
- **Past visits and sales:** the last 30 days, one row per day, newest first, in the restaurant's local time; staff open a day to see its visits.
- **Ticket timers:** the time on each ticket updates every second, and its colour changes within 5 seconds of crossing a limit.
- **Design system:** the diner screens get their own set of design values, so the kitchen board and the table bill keep v1's look exactly.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B. Convert to follow-up questions

## Q7. [Product owner] Rate your meal: with smileys, how are today's best and worst dishes picked?

Follow-up to Q5. The diner rates each dish happy, neutral or unhappy, and staff see each dish's counts for today. The feature also promises today's best- and worst-rated dishes, which needs a rule for ranking smileys.

A. Each dish's score is its share of happy ratings minus its share of unhappy ones. Staff see every rated dish's counts for today, with the 3 best and 3 worst dishes at the top, counting only dishes with at least 2 ratings (Recommended)
B. Best are the dishes with the most happy ratings, worst those with the most unhappy ratings
C. Counts only, with no best and worst list (this narrows the approved feature F10)
X. Other (please specify)

[Answer]: A

## Q8. [Product owner] Staff PIN: what happens after wrong PINs?

Follow-up to the assumption on wrong PINs. Anyone on the restaurant's network can reach the staff sign-in, so repeated guessing needs a limit.

A. After 5 wrong PINs in a row, that browser waits 30 seconds before it can try again (Recommended)
B. After 3 wrong PINs in a row, that browser waits 5 minutes
C. No limit on tries
X. Other (please specify)

[Answer]: A

## Q9. [Product owner] Notifications: how is the diner told an order is ready?

Follow-up to the assumption on the order-ready banner. Phones often block sound until the person has tapped the page.

A. A banner on whichever diner screen is open, plus a short vibration where the phone can; no sound (Recommended)
B. The banner and vibration, plus a short sound where the phone allows it
C. The banner only
X. Other (please specify)

[Answer]: A

## Q10. [Product owner] Notifications: how are kitchen staff alerted to a new order?

Follow-up to the assumption on the new-order alert.

A. The new ticket is highlighted for 10 seconds with a short chime; staff can mute the chime on the board (Recommended)
B. The ticket is highlighted only, with no sound
C. A chime that repeats every 30 seconds until staff start preparing the order
X. Other (please specify)

[Answer]: A

## Q11. [Product owner] Call the waiter / Ask for the bill: when does the pulse stop?

Follow-up to the assumption on call pulses. Both buttons sit on the diner screens and make the table's card pulse on the kitchen board.

A. The card pulses until staff tap Done on it; until then the diner sees "Staff are on the way", and pressing again changes nothing (Recommended)
B. As A, and the diner can also cancel the call
C. The pulse stops by itself after 2 minutes if nobody taps Done
X. Other (please specify)

[Answer]: A

## Q12. [Product owner] Smart Order Recovery: which orders does it reach, and does the Menu change too?

Follow-up to the assumption on affected orders. Staff mark a dish unavailable or delayed with one tap on a ticket.

A. Every order with that dish that is not yet Completed (Pending or Preparing). Marking a dish unavailable also marks it sold out on the Menu (Recommended)
B. Only Pending orders; an order already being prepared is left alone
C. As A, but the Menu is unchanged; staff mark it sold out separately
X. Other (please specify)

[Answer]: A

## Q13. [Product owner] Smart Order Recovery: which dishes are suggested?

Follow-up to the assumption on alternatives. Q11 and Q12 of Intent Capture already settled price (same or cheaper) and preparation time (same or shorter, quickest first), and every suggestion is safe for the diner's allergies with their chosen options carried over where they apply.

A. Dishes from the same category as the affected dish, at most 3 (Recommended)
B. Dishes from any category, at most 3
C. Every dish from the same category that fits
X. Other (please specify)

[Answer]: A

## Q14. [Product owner] Smart Order Recovery: how does a swapped dish show?

Follow-up to the assumption on the swapped dish.

A. It keeps the affected dish's quantity; the kitchen ticket marks it "Changed", and the bill and My orders show the new total (Recommended)
B. As A, and the ticket also shows the old dish crossed out
C. The swap becomes a new order of its own, and the old dish is cancelled
X. Other (please specify)

[Answer]: A

## Q15. [Product owner] Dish facts: what do v1's 12 dishes get?

Follow-up to the assumption on dish facts. v1's menu seed never runs again, so v2 adds the facts with a one-time data step.

A. Every dish gets its allergens (from the 14 food allergens restaurants must declare) and a typical preparation time; dishes where options make sense get them (for example spice level for mains, size for drinks) (Recommended)
B. Every dish gets allergens, a preparation time and at least one option group
C. Allergens and preparation time only; options come from the chef's specials
X. Other (please specify)

[Answer]: A

## Q16. [Product owner] Make it yours: how do options price, and how do they show in the Cart?

Follow-up to the assumption on options.

A. Each option group is one choice (spice level, size) or several (no onions, extra cheese); each option adds 0 or more cents. Each customised dish is its own line in the Cart (Recommended)
B. As A, but an option may also lower the price (a small size costs less)
C. As A, but dishes with the same options are merged into one Cart line with a higher quantity, and different options get their own line
X. Other (please specify)

[Answer]: A

## Q17. [Product owner] Allergy shield: where are allergies kept, and does the Cart block an unsafe order?

Follow-up to the assumption on allergies. There are no diner accounts in v2.

A. Kept on the diner's phone and remembered across visits on that phone. The Cart warns before an unsafe order, and the diner can still place it after confirming (Recommended)
B. As A, but they are forgotten when the table is closed
C. As A, but the Cart refuses an unsafe order until the dish is removed
X. Other (please specify)

[Answer]: A

## Q18. [Product owner] Past visits and sales: which days does it cover?

Follow-up to the assumption on past visits.

A. The last 30 days, one row per day, newest first, in the restaurant's local time; staff open a day to see its visits (Recommended)
B. Any range of dates staff choose
C. The last 7 days
X. Other (please specify)

[Answer]: A

## Q19. [Product owner] Kitchen ticket timers: how often do they update?

Follow-up to the assumption on timers. v1's board refreshes its "placed … ago" text every 30 seconds.

A. Every second; a ticket's colour changes within 5 seconds of crossing a limit (Recommended)
B. Every 30 seconds, as v1 does
C. Every 10 seconds
X. Other (please specify)

[Answer]: B

## Q20. [Developer] Design system: how is the staff screens' v1 look protected?

Follow-up to the assumption on the design system. v1 keeps its colours and sizes in one file shared by the diner and staff screens, and only the diner screens get the new look (Scope Q3).

A. The diner screens get their own set of design values; the kitchen board and table bill keep v1's file and look exactly (Recommended)
B. Change the shared file and adjust the staff screens so they still look like v1
X. Other (please specify)

[Answer]: A
