# Scope Definition & Prioritization: Questions

These build on the approved intent statement (`ideation/intent-capture/intent-statement.md`): all 10 features stay in v2, and this stage sets their priority, build order, and which parts of v1 may change. The hand-in date (Friday 11 December 2026) is already settled, so it is not asked again.

## Q1. [Product owner] Confirm the 10 features and rank them

All 10 features are in. Ranking them says which come first and which are built last, in case time runs short before the hand-in. A common rule of thumb keeps Must-haves to about 60% of the work.

A. Confirm all 10, ranked. **Must (6):** Make it yours, Allergy shield, Smart Order Recovery, Staff PIN, Kitchen ticket timers, Call the waiter / Ask for the bill. **Should (4):** Notifications, Chef's special drop, Rate your meal, Past visits and sales. All 10 are built; the Should ones come last (Recommended)
B. Confirm all 10, all Must, with no ranking
C. Confirm all 10, ranked with the staff features first: Staff PIN, Kitchen ticket timers, Call the waiter / Ask for the bill, Chef's special drop, Past visits and sales, then the diner features
D. Change the list (say what to add or drop)
X. Other (please specify)

[Answer]: B

## Q2. [Product owner] What order should the work be built in?

Several features share the same groundwork: Make it yours, Allergy shield and Smart Order Recovery all need more facts about each dish (its options, allergens and typical preparation time), and every new screen uses the new look. This decides what is built first.

A. Dependency-first: the shared groundwork first (the extra dish facts, the Staff PIN and the new look), then the features that don't depend on each other side by side, then the ones that need several others (Recommended)
B. Value-first: the headline diner features first (Make it yours, Allergy shield, Smart Order Recovery), then the staff features
C. Risk-first: Smart Order Recovery first, since it is the team's own and the least certain, then the rest
D. Not yet defined: leave it to Delivery Planning
X. Other (please specify)

[Answer]: A

## Q3. [Product owner] Which v1 screens get the new professional look?

Every new screen is built on a small design system (colours, type, spacing, rounded cards, shadows). v1 screens keep their look unless picked here. v1's bottom tab bar, sticky category pills, 44 px touch areas, reduced motion and keyboard access stay whatever is picked.

A. The diner screens (Menu, Cart, My orders): diners see them most, and the new diner features appear on them; the staff screens (kitchen board, table bill and Close table) keep v1's look (Recommended)
B. Every v1 screen, diner and staff, so the whole app looks the same
C. None: only the new screens use the new look
D. The staff screens only (kitchen board, table bill and Close table)
X. Other (please specify)

[Answer]: A

## Q4. [Product owner] Which v1 behaviours may change?

Some picked features cannot work without changing what v1 does: Make it yours lets one dish appear on an order more than once with different options; Allergy shield marks dishes on the Menu and adds a warning to the Cart; Smart Order Recovery swaps a dish on a placed order and changes its total; Staff PIN puts a PIN in front of the staff view; Kitchen ticket timers and Call the waiter change the kitchen board. Anything not allowed here stays exactly as v1.

A. Allow exactly the v1 changes the picked features need (the five above), and nothing else (Recommended)
B. Allow those five, and also let the team change other v1 behaviours it finds awkward along the way, each one listed in the scope document first
C. Allow those five except Staff PIN: the v1 staff view stays open, and the PIN only guards the new staff screens
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q5. [Product owner] May the other features add to v1 screens?

Follow-up to Q1 and Q4. All 10 features are Must, but Q4 allowed only five changes to v1. Three more features add something to a v1 screen without changing what v1 already does there: Notifications (an order-ready banner on the diner screens, a new-order alert on the kitchen board), Chef's special drop (the special appears on the Menu) and Rate your meal (a rating prompt for the diner once the table is closed). Without this, those three cannot be built.

A. Yes: these three may add to v1 screens, as additions only; nothing v1 already does changes because of them (Recommended)
B. Yes, but only on the diner screens; the kitchen board gets no new-order alert
C. No: build them on new screens only, and leave every v1 screen untouched by them
D. Not yet defined
X. Other (please specify)

[Answer]: A
