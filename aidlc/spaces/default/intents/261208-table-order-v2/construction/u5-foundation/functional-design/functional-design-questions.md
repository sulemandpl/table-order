# Functional Design: Questions for U5 `u5-foundation`

U5 is v2's walking skeleton: the data upgrade, dish facts and options, the new order lines, staff sign-in, the Specials and Calls server parts, the new live event names, the diner design system with the restyled diner screens, the "My allergies" and 🛎 sheets, and the PIN screen with the staff tabs. Its stories are US1.1 to US1.5, US2.1, US2.2, US3.1 to US3.3, US4.1 and US8.1.

Already settled, and not asked again: the routes, error codes, event names and payloads (Contract Design C8 to C15); the data step order and "the database only adds" (Domain Design, ADR-011); the cookie, the 12-hour sign-in and the wrong-PIN wait (FR1, C8); options as choice ids priced on the server (Contract Design Q4); the line shape with `lineId`, `state` and `replacedBy` (C10); the mount points and the staff tabs folder (C15).

This stage may ask up to 2 questions for this Unit, and only for a gap the earlier answers leave open. It found one.

## Q1. [Architect] US8.1 is checked at U5's sign-off, but the kitchen board's call pulse is U7's. How is MT8.1.1 run at U5?

US8.1's acceptance criteria and its manual test case MT8.1.1 expect table 5's card on the kitchen board to pulse with "Waiter" after a diner taps "Call the waiter". The story map tests US8.1 at U5, but Units Generation gave the board's call chips and pulse to U7 (filling the `board-table` mount point), so after U5 a call is stored and sent live but nothing on the board shows it yet.

A. U5's sign-off checks the diner's side of MT8.1.1: "Staff are on the way" shows, and a second tap changes nothing. U5's automated tests check the call reaches the staff list and the staff live stream. The board's pulse and its "Waiter" label (the board part of AC8.1.1 and AC8.1.3) are checked at U7's sign-off, where MT8.2.1 already makes both calls before tapping Done. No file is shared between U5 and U7. (Recommended)
B. U5 also shows a plain, still label ("🛎 Waiter", "🧾 Bill") on the board's table card, so MT8.1.1 runs in full at U5. U7 then replaces that label with the pulsing chips and Done, so U7 has to remove a U5 file.
C. Move US8.1 to U7, so the whole story is tested there. U5 still builds the 🛎 sheet and the Calls server part. This changes the approved story map.
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

The design also takes these choices. Accept them as a list, or turn them into questions.

- **Dish facts for v1's 12 dishes** (FR4.1). Allergens and preparation time:
  - Starters: Tomato Bruschetta (gluten; 8 min), Crispy Calamari (molluscs, gluten, eggs; 10 min), Garden Soup (celery, gluten; 6 min).
  - Mains: Margherita Pizza (gluten, milk; 15 min), Chicken Burger (gluten, eggs, mustard, sesame; 14 min), Mushroom Risotto (milk, sulphites; 20 min).
  - Desserts: Chocolate Lava Cake (gluten, eggs, milk; 12 min), Lemon Cheesecake (gluten, eggs, milk; 4 min), Vanilla Ice Cream (milk, gluten; 2 min).
  - Drinks: Fresh Lemonade (none; 3 min), Iced Coffee (milk; 3 min), Sparkling Water (none; 1 min).
- **Option groups per dish** (FR4.2), matching the approved mockups. A one-choice group starts on its first choice.
  - Every Main has **Spice level**, one choice: Mild, Medium, Hot, all +$0.00.
  - Margherita Pizza: **Extras**, any: Extra cheese +$1.50, No basil +$0.00.
  - Chicken Burger: **Extras**, any: No onions +$0.00, Extra cheese +$1.50.
  - Mushroom Risotto: **Extras**, any: Extra parmesan +$1.50.
  - Tomato Bruschetta: **Extras**, any: No garlic +$0.00, Add mozzarella +$1.00.
  - Every Drink has **Size**, one choice: Regular +$0.00, Large +$1.00.
  - Iced Coffee also has **Milk**, one choice: Whole milk +$0.00, Oat milk +$0.50, No milk +$0.00.
  - Crispy Calamari, Garden Soup and the desserts have no options, so they add straight away, as in v1.
  - Groups with the same name share one id across dishes (`spice`, `size`, `extras`, `milk`), and a choice keeps the same id on every dish (for example `spice:hot`). That is how U8's swap carries options over to an alternative with the same group.
- **The special dishes that come with the app** (FR7.1), hidden until launched:
  - Truffle Tagliatelle (Mains, $16.00, 15 min; gluten, eggs, milk; Spice level, and Extras: Extra parmesan +$1.50), as in the mockups.
  - Pan-fried Sea Bass (Mains, $18.50, 18 min; fish, milk; Spice level, and **Side**, one choice: Fries, Green salad, both +$0.00).
  - Strawberry Pavlova (Desserts, $7.50, 5 min; eggs, milk; no options).

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B

## Follow-up Questions

The team turned the assumptions above into questions.

## Q2. [Architect] What allergens and preparation time does each of v1's 12 dishes get?

The data upgrade adds them to a v1 database, and the seed adds them to a fresh one (FR4.1, FR4.3). Allergies, recovery alternatives (same or shorter preparation time) and U7's timers rely on them.

A. As listed above: Tomato Bruschetta (gluten; 8 min), Crispy Calamari (molluscs, gluten, eggs; 10 min), Garden Soup (celery, gluten; 6 min), Margherita Pizza (gluten, milk; 15 min), Chicken Burger (gluten, eggs, mustard, sesame; 14 min), Mushroom Risotto (milk, sulphites; 20 min), Chocolate Lava Cake (gluten, eggs, milk; 12 min), Lemon Cheesecake (gluten, eggs, milk; 4 min), Vanilla Ice Cream (milk, gluten; 2 min), Fresh Lemonade (none; 3 min), Iced Coffee (milk; 3 min), Sparkling Water (none; 1 min). (Recommended)
B. The same allergens, but one preparation time per category (Starters 8, Mains 15, Desserts 5, Drinks 2 min). Simpler, but recovery would then treat every Main as equally quick.
X. Other (please specify)

[Answer]: A

## Q3. [Architect] Which option groups does each dish get?

FR4.2's minimums: every Main has a spice level, every Drink a size, and at least one Starter and one Main a several-choice group. The approved mockups show the pizza's Spice level and Extras, and the burger's "Hot · No onions".

A. As listed above: Spice level (Mild, Medium, Hot) on every Main; Extras on the pizza (Extra cheese +$1.50, No basil), burger (No onions, Extra cheese +$1.50), risotto (Extra parmesan +$1.50) and bruschetta (No garlic, Add mozzarella +$1.00); Size (Regular, Large +$1.00) on every Drink; Milk (Whole, Oat +$0.50, None) on the iced coffee; no options on the calamari, soup and desserts. Groups and choices with the same name share one id across dishes, so a recovery swap carries them over. (Recommended)
B. Only FR4.2's minimums: Spice level on every Main, Size on every Drink, and Extras on the pizza and the bruschetta. Fewer options to test, but the burger loses "No onions", which the mockups show.
X. Other (please specify)

[Answer]: A

## Q4. [Architect] Which special dishes come with the app?

Staff launch one of these from the Specials screen (FR7.1, U6); they stay hidden from the Menu until launched. The mockups show Truffle Tagliatelle.

A. Three: Truffle Tagliatelle (Mains, $16.00, 15 min; gluten, eggs, milk; Spice level, Extras: Extra parmesan +$1.50), Pan-fried Sea Bass (Mains, $18.50, 18 min; fish, milk; Spice level, Side: Fries or Green salad), Strawberry Pavlova (Desserts, $7.50, 5 min; eggs, milk; no options). (Recommended)
B. Only Truffle Tagliatelle, the one in the mockups. Simplest, but the Specials screen has nothing to choose between.
X. Other (please specify)

[Answer]: A

## Q5. [Architect] Follow-up to Q2 to Q4: the approved mockups already name the dish facts

The answers to Q2 to Q4 contradict the approved Refined Mockups. Their "Dish Facts Shown in the Mockups" table (`inception/refined-mockups/mockups.md`) already proposed these values for Functional Design, and the mockup screens show them. The proposal in Q2 to Q4 missed that table. The differences:
- **Preparation time:** Margherita Pizza 14 min (Q2: 15), Chicken Burger 15 (14), Mushroom Risotto 18 (20), Lemon Cheesecake 3 (4).
- **Allergens:** Mushroom Risotto has milk and celery (Q2: milk, sulphites); Chocolate Lava Cake also has soya; Vanilla Ice Cream has milk and eggs (Q2: milk, gluten). The mockup state where the desserts each show "Contains eggs, milk" depends on the ice cream's eggs.
- **Options:** Tomato Bruschetta's Extras are No garlic and Extra basil +$0.50 (Q3: Add mozzarella +$1.00); Chicken Burger's Extras also have Add bacon +$2.00; Mushroom Risotto has Spice level only (Q3 also gave it Extra parmesan); Sparkling Water's sizes are Small and Large (Q3: Regular, Large); Iced Coffee has no Milk group.
- **Specials:** Truffle Tagliatelle ($16.00), Spiced Lamb Flatbread ($15.00, 14 min; gluten, sesame, milk; Spice level) and Mango Passion Pavlova ($8.50, 5 min; eggs, milk; no options). Q4 had Pan-fried Sea Bass and Strawberry Pavlova; the Specials mockup's "busy" state names Mango Passion Pavlova.

Both sets meet FR4.2's minimums and give the same recovery example (a milk-allergic phone sees only Chicken Burger in place of Mushroom Risotto; a delayed Margherita Pizza has no alternative).

A. Use the values in the approved mockups' table, so the built screens match the mockups and their mockup-match checks. Groups and choices with the same name still share one id across dishes (`spice`, `size`, `extras`). (Recommended)
B. Keep the values approved in Q2 to Q4, and change v2's mockups and their mockup-match expectations to match.
X. Other (please specify)

[Answer]: A
