# Refined Mockups: Questions

These build on the approved stories (`inception/user-stories/stories.md`) and requirements (`inception/requirements-analysis/requirements.md`). There are no rough mockups for v2: the workshop scope goes straight to high fidelity, as in v1. This stage asks 4 questions, its limit. The team then chose "B. Convert to follow-up questions" at the assumption check, which turned the listed assumptions into follow-up questions Q5 to Q14, so 14 questions are answered in all.

Already settled, and not asked again:
- Menu, Cart and My orders get the new look on a design system with their own design values; the kitchen board and table bill keep v1's look, gaining only their additions (Scope Definition Q3, Requirements Q20).
- The bottom tab bar with the Cart count, the sticky category pills, the "+ Add" pill, 44 px touch areas, reduced motion and keyboard access stay (team screen rules, FR12.2).
- WCAG 2.1 AA; breakpoints of 360 px for diner screens and 1024 px for staff screens; prices in US dollars (v1).
- The order-ready banner with vibration and no sound, the new-order highlight with a mutable chime, the pulsing table card, the amber and red timers, the three smileys (Requirements Q3, Q5, Q9 to Q11, Q19).

## Q1. [Designer] What should the diner screens' new design system look like?

It is written down once and used by Menu, Cart, My orders and every new diner screen and sheet.

A. Warm and premium: v1's terracotta kept as the accent but deepened, a cream background, a serif display face for headings with a clean sans-serif for text, larger dish tiles, softer layered shadows, and a dark charcoal for the main buttons. It feels like a good restaurant, and diners still recognise v1. (Recommended)
B. Fresh and modern: white background, a deep green accent, one sans-serif throughout, flat cards with thin borders.
C. Bold and dark: a charcoal background with bright accents, like a cocktail bar menu.
X. Other (please specify)

[Answer]: A

## Q2. [Designer] How does a diner choose a dish's options?

Spice level, size, no onions and extra cheese (Make it yours), with the price changing as they choose.

A. A bottom sheet that slides up over the Menu when they tap "+ Add" on a dish with options: the dish at the top, each option group as a row of choices, a quantity stepper, and a sticky "Add 2 · $27.00" button. The Menu stays behind it, and a dish without options is still added in one tap. (Recommended)
B. A dish page of its own, `/table/<id>/dish/<dish>`, with a back button to the Menu.
C. The dish card opens in place on the Menu and shows its options inside the card.
X. Other (please specify)

[Answer]: A

## Q3. [Designer] Where do "Call the waiter", "Ask for the bill" and "My allergies" sit on the diner screens?

They must be in reach from every tab without crowding the bottom tab bar, which keeps its three tabs.

A. In the frosted header of every diner tab: a "🛎 Service" button that opens a small sheet with "Call the waiter" and "Ask for the bill", and a "My allergies" chip showing how many are set (for example "🛡 2 allergies"), which opens the allergy sheet. (Recommended)
B. A floating round button above the tab bar that opens one sheet with all three.
C. On the Cart and My orders tabs only, as buttons at the top of the screen.
X. Other (please specify)

[Answer]: B

## Q4. [Designer] How do staff reach the new staff screens, and what do they look like?

The new staff screens are the PIN screen, Specials, Sales (past visits) and Ratings. The kitchen board and table bill keep v1's look.

A. A row of tabs in the staff header, "Kitchen board · Specials · Sales · Ratings", with "Sign out" at the far right; each tab is its own page under `/staff` (`/staff/specials`, `/staff/sales`, `/staff/ratings`). The new pages use the design system's components with the staff screens' v1 colours, so they sit well next to the kitchen board. (Recommended)
B. As A, but the new pages use the diner screens' new look in full, so the staff area mixes two looks.
C. Specials as a side panel on the kitchen board (like v1's Menu availability), with Sales and Ratings together on one Manager page.
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

The mockups also take these choices. Accept them as a list, or turn them into questions.

- Dish images stay emoji tiles, as in v1, shown larger.
- The floating "🛎" button (Q3) sits at the bottom right, just above the "View cart" or "Place order" bar, and opens one sheet with "Call the waiter", "Ask for the bill" and "My allergies".
- While a chef's special runs, it shows as a highlighted card at the top of the Menu, and a "★ Special" pill is added at the front of the category pills.
- A recovery offer opens as a bottom sheet over whichever diner tab is open, with the time left to answer. It can be folded into a bar above the tab bar, but it stays until the diner chooses or the 5 minutes run out.
- The order-ready banner slides down just under the header and never covers the tab bar.
- The Cart's allergy warning is a dialog over the Cart, with "Go back" as the first, focused button and "Order anyway" second.
- The rating smileys sit inside the "This table was closed" card on My orders.
- The PIN screen is a centred card with dots for the digits and an on-screen number pad with 56 px keys; typing on a keyboard works too.
- On the kitchen board, each ticket line gets small "Unavailable" and "Delayed" buttons, the ticket shows its wait time, the header gets a chime mute switch, and a calling table's card shows "🛎 Waiter" or "🧾 Bill" chips, each with a "Done" button.
- Sales is a table of days; tapping a day opens that day's visits at `/staff/sales/<date>`.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B. Convert to follow-up questions

## Q5. [Designer] How are dishes pictured?

Follow-up to the first assumption. v1 shows each dish as an emoji tile.

A. Emoji tiles as in v1, shown larger (72 px on the Menu, 96 px in the options sheet) on a soft tinted background per category (Recommended)
B. Emoji tiles at v1's size, unchanged
C. Drawn illustrations made for each of the 12 dishes and the specials
X. Other (please specify)

[Answer]: C

## Q6. [Designer] Where exactly does the floating 🛎 button sit, and what does its sheet hold?

Follow-up to the second assumption, after Q3 chose a floating button.

A. At the bottom right, just above the "View cart" or "Place order" bar (above the tab bar where there is no such bar); its sheet holds "Call the waiter", "Ask for the bill" and "My allergies" (Recommended)
B. At the bottom left, so it never sits under the right thumb's "Place order"; same sheet
C. At the bottom right, holding only the two calls; "My allergies" moves to the Menu's header
X. Other (please specify)

[Answer]: A

## Q7. [Designer] How does a running chef's special show on the Menu?

Follow-up to the third assumption.

A. A highlighted card at the top of the Menu with its countdown and portions left, and a "★ Special" pill added at the front of the category pills (Recommended)
B. A banner across the top of the Menu that opens the special's card when tapped
C. Only inside its own category, with a "★ Special" badge on the card
X. Other (please specify)

[Answer]: A

## Q8. [Designer] How does a recovery offer appear to the diner?

Follow-up to the fourth assumption.

A. A bottom sheet over whichever tab is open, with the time left to answer; it can be folded into a bar above the tab bar but stays until the diner chooses or the 5 minutes run out (Recommended)
B. A full-screen page the diner must answer before going on
C. A card at the top of My orders, with a badge on the My orders tab
X. Other (please specify)

[Answer]: A

## Q9. [Designer] Where does the order-ready banner appear?

Follow-up to the fifth assumption.

A. It slides down just under the header and never covers the tab bar (Recommended)
B. It slides up just above the tab bar
C. It shows in the middle of the screen as a card that must be dismissed
X. Other (please specify)

[Answer]: A

## Q10. [Designer] How does the Cart warn about an unsafe dish?

Follow-up to the sixth assumption.

A. A dialog over the Cart naming each unsafe dish and its allergens, with "Go back" as the first, focused button and "Order anyway" second (Recommended)
B. A red box at the top of the Cart, and "Place order" becomes "Order anyway"
C. The dialog of A, with "Order anyway" first
X. Other (please specify)

[Answer]: A

## Q11. [Designer] Where are the rating smileys?

Follow-up to the seventh assumption.

A. Inside the "This table was closed" card on My orders, one row per dish (Recommended)
B. On a screen of their own, "Rate your meal", opened from that card
C. In a bottom sheet that opens by itself when the table closes
X. Other (please specify)

[Answer]: A

## Q12. [Designer] What does the staff PIN screen look like?

Follow-up to the eighth assumption.

A. A centred card with dots for the digits and an on-screen number pad with 56 px keys; typing on a keyboard works too (Recommended)
B. A single PIN field and a "Sign in" button
C. The number pad only, filling the screen like a till
X. Other (please specify)

[Answer]: A

## Q13. [Designer] How do the kitchen board's additions look?

Follow-up to the ninth assumption. The board keeps v1's look; these are its additions.

A. Each ticket line gets small "Unavailable" and "Delayed" buttons; each ticket shows its wait time; the header gets a chime mute switch; a calling table's card shows "🛎 Waiter" or "🧾 Bill" chips, each with "Done" (Recommended)
B. As A, but "Unavailable" and "Delayed" are in a "⋯" menu on each line, so tickets stay as compact as v1's
C. As A, but the calls are listed in a strip across the top of the board instead of on the table cards
X. Other (please specify)

[Answer]: A

## Q14. [Designer] How does Sales show past visits?

Follow-up to the tenth assumption.

A. A table of the last 30 days; tapping a day opens that day's visits at `/staff/sales/<date>` (Recommended)
B. A table of days that opens a day's visits in a side panel on the same page
C. A bar chart of takings by day above the table of days, each day opening its visits
X. Other (please specify)

[Answer]: C
