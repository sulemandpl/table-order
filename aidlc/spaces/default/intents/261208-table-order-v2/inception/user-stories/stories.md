# User Stories: Table Order v2

Written from `inception/requirements-analysis/requirements.md` for the four personas in `personas.md`: P1 Dana the Diner, P2 Kai the Kitchen Cook, P3 Fran the Floor Staff Member and P4 Morgan the Manager. Stories are grouped by feature (Q1), one story per thing a person does (Q3). Every story is Must Have, because every feature is Must (Scope Definition Q1). Rules that are not a person's action (protecting v1, the database only adding, live updates within 2 seconds, accessibility) are acceptance criteria inside the stories they affect (Q4). The Units that build the stories are decided at Units Generation.

Each story ends with its manual test cases: steps a person runs by hand in the browser at the sign-off of the Unit that finishes the story. "Phone width" means the browser's device mode. "Sign in at `/staff`" means entering the staff PIN shown or set when the app was started.

## Story Map

| Group | Feature | Stories | Persona |
|---|---|---|---|
| 1 | Staff PIN (F1) | US1.1 to US1.5 | Morgan, Kai, Fran |
| 2 | Dish facts and the new look (C1, groundwork) | US2.1, US2.2 | Morgan, Dana |
| 3 | Make it yours (F4) | US3.1 to US3.3 | Dana, Kai |
| 4 | Allergy shield (F6) | US4.1 to US4.3 | Dana |
| 5 | Chef's special drop (F5) | US5.1 to US5.4 | Kai, Dana |
| 6 | Smart Order Recovery (F7) | US6.1 to US6.5 | Kai, Dana |
| 7 | Notifications (F2) | US7.1, US7.2 | Dana, Kai |
| 8 | Call the waiter / Ask for the bill (F8) | US8.1, US8.2 | Dana, Fran |
| 9 | Kitchen ticket timers (F9) | US9.1 | Kai |
| 10 | Rate your meal (F10) | US10.1, US10.2 | Dana, Morgan |
| 11 | Past visits and sales (F3) | US11.1, US11.2 | Morgan |

## Group 1. Staff PIN

### US1.1 Start the app with a staff PIN

As Morgan the Manager, I want to start the app with a staff PIN of my choosing, or be given a random one when I set none, so that only my staff can open the staff screens and no PIN is ever written into the code.

- **Priority:** Must Have
- **Requirements:** FR1.3, NFR2, NFR9
- **Depends on:** none

Acceptance criteria:
- **AC1.1.1** Given `STAFF_PIN` is set to 4 to 6 digits, when I start the app with `npm start`, then that PIN signs staff in and the terminal does not show it.
- **AC1.1.2** Given `STAFF_PIN` is not set, when I start the app, then the terminal shows a random 6-digit PIN once, and that PIN signs staff in.
- **AC1.1.3** Given `STAFF_PIN` is set to something other than 4 to 6 digits (for example `12ab`), when I start the app, then it stops with a message naming `STAFF_PIN` and the expected form.
- **AC1.1.4** Given the app is running, when I look at the code, the committed test files and the app's log, then no PIN appears in any of them, apart from the one line printed at start when no PIN was set (AC1.1.2).

Manual test cases:
- **MT1.1.1 Sign in with the PIN shown at start** (AC1.1.2)
  - **Before:** the app was started with no `STAFF_PIN` set; note the PIN shown in the terminal.
  - **Steps:** 1. Open `/staff`. 2. Enter the PIN from the terminal.
  - **Expected:** the kitchen board opens.
- **MT1.1.2 Sign in with the PIN the manager chose** (AC1.1.1)
  - **Before:** the app was started with `STAFF_PIN` set to a PIN the team chose; use a private browser window.
  - **Steps:** 1. Open `/staff`. 2. Enter the chosen PIN.
  - **Expected:** the kitchen board opens, and the terminal never showed the PIN.

### US1.2 Sign in to the staff screens

As Kai the Kitchen Cook, I want the staff screens to ask for the PIN before they open, so that guests can't move orders or see the sales.

- **Priority:** Must Have
- **Requirements:** FR1.1, FR1.4, FR1.6
- **Depends on:** US1.1

Acceptance criteria:
- **AC1.2.1** Given a browser that is not signed in, when I open `/staff`, `/staff/tables/5` or any new staff screen, then I see the PIN screen and no order data.
- **AC1.2.2** Given the PIN screen, when I enter the right PIN, then the screen I asked for opens.
- **AC1.2.3** Given I signed in less than 12 hours ago on this browser, when I open a staff screen again, then it opens without asking for the PIN.
- **AC1.2.4** Given my sign-in is more than 12 hours old, when I open a staff screen or press a staff button, then I see the PIN screen again.
- **AC1.2.5** Given any browser, when a diner opens `/table/5`, orders and follows the order, then no PIN is asked for, exactly as in v1.
- **AC1.2.6** Given only a keyboard, when I use the PIN screen and the new staff controls (Sign out, Unavailable, Delayed, Done, the chime mute, Specials, Sales and Ratings), then each can be reached and used, and each has a touch target of at least 44 px.

Manual test cases:
- **MT1.2.1 The staff view asks for the PIN, the diner view doesn't** (AC1.2.1, AC1.2.2, AC1.2.5)
  - **Before:** the app is running; use a private browser window so nobody is signed in.
  - **Steps:** 1. Open `/staff`. 2. Enter the staff PIN. 3. In a new tab, open `/table/5`.
  - **Expected:** step 1 shows the PIN screen with no orders; after step 2 the kitchen board opens; step 3 shows the Menu with no PIN screen.

### US1.3 Staff actions are refused without sign-in

As Morgan the Manager, I want every staff action refused unless the browser is signed in, so that nobody can move orders, close tables or read sales by going around the PIN screen.

- **Priority:** Must Have
- **Requirements:** FR1.2, NFR2
- **Depends on:** US1.1

Acceptance criteria:
- **AC1.3.1** Given a browser that is not signed in, when it asks the app to move an order, mark a dish sold out or back, load a bill, close a table, or listen to the staff live updates, then each request is refused with "sign-in required" and nothing changes.
- **AC1.3.2** Given a browser that is not signed in, when it asks the app to launch a special, mark a dish unavailable or delayed, answer a call, or read sales or ratings, then each request is refused the same way.
- **AC1.3.3** Given a signed-in browser, when it makes the same requests, then they work as described in their own stories.
- **AC1.3.4** Given any request with a bad value (an option the dish does not have, an allergen not among the 14, a smiley that is not one of the three, an answer to a recovery offer that does not exist, a PIN that is not digits), when it reaches the app, then it is refused with a message naming the field and nothing changes.

Manual test cases:
- **MT1.3.1 The board shows nothing until sign-in** (AC1.3.1)
  - **Before:** use a private browser window; place an order from `/table/5` in a normal window.
  - **Steps:** 1. In the private window, open `/staff/tables/5`. 2. Look for the bill.
  - **Expected:** only the PIN screen shows; no bill, total or Close table button is visible.

### US1.4 Wrong PINs make the device wait

As Morgan the Manager, I want a device that gets the PIN wrong 5 times in a row to wait 30 seconds, so that nobody can guess the PIN by trying every number.

- **Priority:** Must Have
- **Requirements:** FR1.5
- **Depends on:** US1.2

Acceptance criteria:
- **AC1.4.1** Given I entered 5 wrong PINs in a row on this device, when I try again within 30 seconds, then the PIN is not checked and the screen says how many seconds are left.
- **AC1.4.2** Given the 30 seconds have passed, when I enter the right PIN, then I am signed in and the wrong-PIN count starts again from 0.
- **AC1.4.3** Given I clear the browser's data after 5 wrong PINs, when I try again within 30 seconds, then I still have to wait.
- **AC1.4.4** Given 4 wrong PINs, when I enter the right PIN, then I am signed in.

Manual test cases:
- **MT1.4.1 Five wrong PINs** (AC1.4.1, AC1.4.2)
  - **Before:** a browser that is not signed in.
  - **Steps:** 1. Open `/staff`. 2. Enter a wrong PIN 5 times. 3. Enter the right PIN at once. 4. Wait until the countdown ends. 5. Enter the right PIN.
  - **Expected:** after step 3 the screen shows a countdown and stays on the PIN screen; after step 5 the kitchen board opens.

### US1.5 Sign out

As Fran the Floor Staff Member, I want to sign out of the staff screens, so that a tablet left on the counter can't be used by guests.

- **Priority:** Must Have
- **Requirements:** FR1.4
- **Depends on:** US1.2

Acceptance criteria:
- **AC1.5.1** Given I am signed in, when I tap Sign out, then I see the PIN screen.
- **AC1.5.2** Given I signed out, when I go back to any staff screen, then the PIN screen shows and no order data is visible.

Manual test cases:
- **MT1.5.1 Sign out ends the sign-in** (AC1.5.1, AC1.5.2)
  - **Before:** sign in at `/staff`.
  - **Steps:** 1. Tap Sign out. 2. Use the browser's Back button. 3. Open `/staff` again.
  - **Expected:** the PIN screen shows after each step, with no orders visible.

## Group 2. Dish Facts and the New Look

### US2.1 Upgrade v1's data without losing anything

As Morgan the Manager, I want v2 to add dish facts, the special dishes and the new order-lines store to my existing v1 data without changing anything v1 saved, so that my past visits and bills stay exactly as they were.

- **Priority:** Must Have
- **Requirements:** FR4.1, FR4.2, FR4.3, FR4.4, FR5.6, FR13.1, FR13.2
- **Depends on:** none

Acceptance criteria:
- **AC2.1.1** Given a database saved by v1, when v2 starts on it for the first time, then all 12 v1 dishes have their allergens (from the 14 declared allergens) and a preparation time, every Main has a spice-level option, every Drink has a size option, and at least one Starter and one Main have a several-choice option group.
- **AC2.1.2** Given a database saved by v1, when v2 starts on it, then the special dishes are ready to launch and hidden from the Menu.
- **AC2.1.3** Given a database saved by v1 with past orders, when v2 starts on it, then every v1 order shows the same lines, prices and total as before, and v1's own order-lines table still holds its original rows.
- **AC2.1.4** Given v2 has already upgraded the database, when v2 starts again, then nothing changes.
- **AC2.1.5** Given an empty database, when v2 starts, then v1's 10 tables, 4 categories and 12 dishes load with their facts and the special dishes.
- **AC2.1.6** Given the upgrade has run, when the whole test suite runs, then v1's tests pass, changed only where a chosen change made one out of date, each listed under "v1 tests changed".

Manual test cases:
- **MT2.1.1 A v1 bill looks the same after the upgrade** (AC2.1.3)
  - **Before:** while the app still runs as v1, place two orders from `/table/3`, complete both on the board, and note the bill total at `/staff/tables/3`; the AI then starts the app as v2 on the same database; sign in at `/staff`.
  - **Steps:** 1. Open `/staff/tables/3`.
  - **Expected:** the same orders, lines and total as noted in v1.

### US2.2 Order on diner screens with the new look

As Dana the Diner, I want the Menu, Cart and My orders to look polished and consistent while working the way I know, so that ordering feels like a product I can trust.

- **Priority:** Must Have
- **Requirements:** FR12.1, FR12.2, FR12.4, NFR3
- **Depends on:** none

Acceptance criteria:
- **AC2.2.1** Given I open `/table/5`, when I move between Menu, Cart and My orders, then all three use the same colours, type sizes, spacing, rounded cards and shadows as the v2 refined mockups made at the Refined Mockups stage.
- **AC2.2.2** Given any diner screen, when I look at the bottom of the screen, then the tab bar with Menu, Cart (with its item count) and My orders is there, fixed, with the current tab highlighted.
- **AC2.2.3** Given the Menu, when I scroll, then the category pills stay at the top and the pill of the category on screen is filled in.
- **AC2.2.4** Given my device asks for reduced motion, when I use the diner screens, then nothing animates.
- **AC2.2.5** Given only a keyboard, when I place an order and follow it, then every control can be reached and used, and every touch target is at least 44 px.
- **AC2.2.6** Given each new or changed diner screen, when its mockup-match check runs, then the screen shows the mockup's headings, labels, buttons and messages.
- **AC2.2.7** Given the design system is written down once (colours, type scale, spacing, radius, shadows and components), when any new screen or the changed Menu, Cart and My orders are built, then they use only its values and components.

Manual test cases:
- **MT2.2.1 The new look keeps v1's handholds** (AC2.2.1, AC2.2.2, AC2.2.3)
  - **Before:** the app is running.
  - **Steps:** 1. Switch the browser to phone width. 2. Open `/table/5`. 3. Scroll down to Drinks. 4. Tap the Cart tab, then the My orders tab.
  - **Expected:** the screens look like the v2 mockups; the tab bar stays at the bottom with the current tab highlighted; the pills stay at the top and Drinks is filled in at step 3.

## Group 3. Make It Yours

### US3.1 Choose options for a dish

As Dana the Diner, I want to choose options for a dish (spice level, size, no onions, extra cheese) and see the price change before I add it, so that I get the dish the way I like it and know what it costs.

- **Priority:** Must Have
- **Requirements:** FR5.1, FR5.2, NFR6
- **Depends on:** US2.1

Acceptance criteria:
- **AC3.1.1** Given a dish with options, when I open it, then each one-choice group has its first option selected and each several-choice group has none selected.
- **AC3.1.2** Given the options are open, when I choose an option that costs extra, then the price shown goes up by that amount straight away.
- **AC3.1.3** Given a dish of 12.00 with options adding 1.50 and 0.00, when I add 2 to the cart, then the cart line shows 27.00.
- **AC3.1.4** Given a one-choice group, when I pick another option in it, then the first is unselected; a one-choice group can never be left empty.
- **AC3.1.5** Given a dish without options, when I tap "+ Add", then it is added straight away, as in v1.

Manual test cases:
- **MT3.1.1 Options change the price** (AC3.1.1, AC3.1.2, AC3.1.3)
  - **Before:** open `/table/5` with an empty cart.
  - **Steps:** 1. Open a Main that has options. 2. Note the price. 3. Choose an option that costs extra. 4. Add 2 to the cart. 5. Open the Cart.
  - **Expected:** step 1 shows the first spice level selected; after step 3 the price has gone up by the option's price; the cart line shows 2 × the new price.

### US3.2 Order the same dish twice with different options

As Dana the Diner, I want to order the same dish more than once in one order with different options, so that each person at my table gets their dish their way.

- **Priority:** Must Have
- **Requirements:** FR5.3, FR5.5, FR13.2
- **Depends on:** US3.1

Acceptance criteria:
- **AC3.2.1** Given I added a dish with mild spice, when I add the same dish with hot spice, then the cart shows two lines, each with its own options and quantity.
- **AC3.2.2** Given a cart with two lines of the same dish, when I place the order, then the order is accepted and keeps both lines.
- **AC3.2.3** Given a dish without options in the cart, when I add it again, then that line's quantity goes up, as in v1.
- **AC3.2.4** Given a cart with 12 lines, when I try to add a 13th, then I am told an order holds at most 12 lines; a line's quantity stops at 20.

Manual test cases:
- **MT3.2.1 Two of the same dish, two ways** (AC3.2.1, AC3.2.2)
  - **Before:** open `/table/5` with an empty cart.
  - **Steps:** 1. Add a Main with the mildest spice level. 2. Add the same Main with the hottest spice level. 3. Open the Cart. 4. Place the order. 5. Open My orders.
  - **Expected:** the Cart shows two lines of that Main with different spice levels; the order is placed and My orders shows both lines.

### US3.3 See the options on the ticket and the bill

As Kai the Kitchen Cook, I want every chosen option shown under the dish on the ticket, so that I cook each dish exactly as ordered.

- **Priority:** Must Have
- **Requirements:** FR5.4, FR13.1
- **Depends on:** US3.2

Acceptance criteria:
- **AC3.3.1** Given an order with options, when it reaches the kitchen board, then each line shows its options under the dish name.
- **AC3.3.2** Given the same order, when the diner opens My orders and staff open the table bill, then both show the same options and line prices.
- **AC3.3.3** Given an order with no options, when it reaches the board, then the ticket looks as in v1.
- **AC3.3.4** Given the table bill, when I compare it with v1, then everything except the option lines and "Changed" marks looks as in v1.

Manual test cases:
- **MT3.3.1 Options reach the kitchen and the bill** (AC3.3.1, AC3.3.2)
  - **Before:** sign in at `/staff`; from `/table/5`, place an order with one Main on hot spice and extra cheese.
  - **Steps:** 1. Look at table 5's ticket on the board. 2. Open `/staff/tables/5`.
  - **Expected:** the ticket and the bill both show "Hot" and "Extra cheese" under the Main, and the bill's line price includes the extra cheese.

## Group 4. Allergy Shield

### US4.1 Set my allergies once

As Dana the Diner, I want to set my allergies once on my phone, so that the app keeps me safe on every visit without asking again.

- **Priority:** Must Have
- **Requirements:** FR6.1
- **Depends on:** US2.1

Acceptance criteria:
- **AC4.1.1** Given any diner screen, when I open My allergies, then I can choose any of the 14 declared allergens and save.
- **AC4.1.2** Given I saved milk and peanuts, when I come back to the page later, even after the table was closed and a new visit opened, then milk and peanuts are still chosen.
- **AC4.1.3** Given I chose allergies, when I clear them all, then no allergies are kept.

Manual test cases:
- **MT4.1.1 Allergies are remembered** (AC4.1.1, AC4.1.2)
  - **Before:** open `/table/5` on a phone-width browser.
  - **Steps:** 1. Open My allergies. 2. Choose Milk and Peanuts and save. 3. Refresh the page. 4. Open My allergies again.
  - **Expected:** Milk and Peanuts are still chosen.

### US4.2 See unsafe dishes marked on the Menu

As Dana the Diner, I want dishes containing my allergens marked on the Menu, so that I can avoid them at a glance.

- **Priority:** Must Have
- **Requirements:** FR6.2, FR6.4, NFR3
- **Depends on:** US4.1

Acceptance criteria:
- **AC4.2.1** Given I am allergic to milk, when I view the Menu, then every dish with milk shows "Contains milk" with an icon, and no other dish does.
- **AC4.2.2** Given I chose more than one allergen, when a dish contains several of them, then the mark names each one.
- **AC4.2.3** Given I chose no allergies, when I view the Menu, then no dish is marked, exactly as in v1.
- **AC4.2.4** Given the mark, when I look at it without colour, then its words and icon still say the dish is unsafe.

Manual test cases:
- **MT4.2.1 Unsafe dishes are marked** (AC4.2.1, AC4.2.3)
  - **Before:** open `/table/5` with no allergies set.
  - **Steps:** 1. Look over the Menu. 2. Open My allergies, choose Milk, and save. 3. Look over the Menu again.
  - **Expected:** step 1 shows no marks; step 3 shows "Contains milk" on exactly the dishes listed with milk.

### US4.3 Be warned before ordering something unsafe

As Dana the Diner, I want the Cart to warn me before I order a dish with my allergens, so that I don't order one by mistake, while still letting me decide.

- **Priority:** Must Have
- **Requirements:** FR6.3
- **Depends on:** US4.2

Acceptance criteria:
- **AC4.3.1** Given my cart holds a dish with one of my allergens, when I tap Place order, then a warning names each unsafe dish and its allergens before anything is sent.
- **AC4.3.2** Given the warning, when I choose to go back, then no order is placed and my cart is unchanged.
- **AC4.3.3** Given the warning, when I confirm, then the order is placed.
- **AC4.3.4** Given my cart holds no unsafe dish, when I tap Place order, then no warning appears.

Manual test cases:
- **MT4.3.1 The Cart warns, the diner decides** (AC4.3.1, AC4.3.2, AC4.3.3)
  - **Before:** open `/table/5`, set Milk as an allergy, and add one dish that contains milk.
  - **Steps:** 1. Open the Cart. 2. Tap Place order. 3. Choose to go back. 4. Tap Place order again. 5. Confirm.
  - **Expected:** step 2 shows a warning naming the dish and milk; after step 3 nothing is placed; after step 5 the order is placed.

## Group 5. Chef's Special Drop

### US5.1 Launch a special

As Kai the Kitchen Cook, I want to launch one of our special dishes with a time limit and a number of portions, so that I can sell a limited dish while it lasts.

- **Priority:** Must Have
- **Requirements:** FR7.1, FR7.5
- **Depends on:** US1.2, US2.1

Acceptance criteria:
- **AC5.1.1** Given I am signed in, when I open Specials, then I see the special dishes we can launch, each with its picture, price and allergens.
- **AC5.1.2** Given I pick a special, when I set 30 minutes and 10 portions and launch it, then it shows as running with its countdown and portions left.
- **AC5.1.3** Given I enter a time outside 5 to 120 minutes or portions outside 1 to 99, when I try to launch, then it is refused and the allowed range is shown.
- **AC5.1.4** Given a special is running, when I try to launch another, then it is refused, naming the running one.

Manual test cases:
- **MT5.1.1 Launch a special** (AC5.1.1, AC5.1.2)
  - **Before:** sign in at `/staff`; no special is running.
  - **Steps:** 1. Open Specials. 2. Pick a special. 3. Set 30 minutes and 10 portions. 4. Launch it.
  - **Expected:** the special shows as running, with a countdown from 30:00 and "10 left".
- **MT5.1.2 Out-of-range values** (AC5.1.3)
  - **Before:** sign in at `/staff`; no special is running.
  - **Steps:** 1. Open Specials. 2. Pick a special. 3. Set 200 minutes and 10 portions. 4. Try to launch.
  - **Expected:** it is not launched and the screen says the time must be 5 to 120 minutes.

### US5.2 See the special on the Menu and order it

As Dana the Diner, I want the chef's special to appear on my Menu the moment it launches, with its countdown and portions left, so that I can grab it before it's gone.

- **Priority:** Must Have
- **Requirements:** FR7.2, NFR1
- **Depends on:** US5.1, US3.1, US4.2

Acceptance criteria:
- **AC5.2.1** Given my Menu is open, when staff launch a special, then within 2 seconds it appears on my Menu without a reload, with its countdown and portions left.
- **AC5.2.2** Given the special is on my Menu, when I add it, then it goes into my cart like any dish, with its options and any allergy mark.
- **AC5.2.3** Given the countdown, when a minute passes, then it shows a minute less.
- **AC5.2.4** Given my phone lost its connection while the special was launched, when it reconnects, then the special appears without a reload, as v1's screens catch up on missed changes.

Manual test cases:
- **MT5.2.1 The special appears live** (AC5.2.1, AC5.2.2)
  - **Before:** open `/table/5` in one tab; sign in at `/staff` in another; no special is running.
  - **Steps:** 1. In `/staff`, launch a special for 30 minutes with 10 portions. 2. Switch to `/table/5` without refreshing. 3. Add the special to the cart. 4. Open the Cart.
  - **Expected:** the special is on the Menu with a countdown and "10 left"; it is in the Cart at its price.

### US5.3 Portions go down as orders come in

As Dana the Diner, I want to see how many portions of the special are left and be told if it ran out before my order went through, so that I'm never charged for a dish the kitchen can't make.

- **Priority:** Must Have
- **Requirements:** FR7.3, NFR8
- **Depends on:** US5.2

Acceptance criteria:
- **AC5.3.1** Given 10 portions left, when an order with 2 of the special is placed, then every open Menu shows "8 left" within 2 seconds.
- **AC5.3.2** Given 2 portions left, when I place an order with 3, then it is refused, naming the special, and nothing is ordered.
- **AC5.3.3** Given 2 portions left, when I place an order with 2, then it is accepted and, as the last portions are gone, the special leaves every open Menu (US5.4).
- **AC5.3.4** Given two diners order the last portion at the same moment, when both orders arrive, then exactly one gets it and the other is refused.
- **AC5.3.5** Given the special's time ran out while it was in my cart, when I place the order, then it is refused, naming the special, and nothing is ordered.

Manual test cases:
- **MT5.3.1 Portions go down, and more than is left is refused** (AC5.3.1, AC5.3.2, AC5.3.3)
  - **Before:** sign in at `/staff` and launch a special with 3 portions; open `/table/2` and `/table/5` in two tabs.
  - **Steps:** 1. On `/table/2`, order 1 of the special. 2. Look at the special on `/table/5`. 3. On `/table/5`, add the special with quantity 3 and place the order. 4. Lower the quantity to 2 and place the order. 5. Look at the Menu on `/table/5`.
  - **Expected:** step 2 shows "2 left"; step 3 is refused with a message naming the special; step 4 is placed; at step 5 the special is no longer on the Menu.

### US5.4 The special ends

As Dana the Diner, I want the special to disappear from my Menu when it sells out or its time runs out, so that I don't try to order something that has ended.

- **Priority:** Must Have
- **Requirements:** FR7.4, NFR1
- **Depends on:** US5.2

Acceptance criteria:
- **AC5.4.1** Given the special is on my Menu, when its last portion is ordered, then within 2 seconds it disappears from my Menu.
- **AC5.4.2** Given the special is on my Menu, when its countdown reaches 0, then within 2 seconds it disappears from my Menu.
- **AC5.4.3** Given the special is in my cart when it ends, when I open the Cart, then its line says it is no longer available and is left out of the total, as v1 does for a sold-out dish.

Manual test cases:
- **MT5.4.1 The special runs out of time** (AC5.4.2, AC5.4.3)
  - **Before:** sign in at `/staff` and launch a special for 5 minutes; open `/table/5` and add the special to the cart.
  - **Steps:** 1. Stay on the Menu until the countdown reaches 0. 2. Open the Cart.
  - **Expected:** the special disappears from the Menu; the Cart line says it is no longer available and is left out of the total.

## Group 6. Smart Order Recovery

### US6.1 Mark a dish unavailable or delayed

As Kai the Kitchen Cook, I want to mark a dish on a ticket as unavailable or delayed with one tap, so that every affected diner is told at once without me walking to their tables.

- **Priority:** Must Have
- **Requirements:** FR8.1, NFR1
- **Depends on:** US1.2

Acceptance criteria:
- **AC6.1.1** Given a ticket that is not Completed, when I tap Unavailable on one of its dishes, then every order holding that dish that is Pending or Preparing gets a recovery offer within 2 seconds.
- **AC6.1.2** Given I marked a dish unavailable, when diners view the Menu, then the dish shows "Sold out", as v1's sold-out mark does.
- **AC6.1.3** Given I tap Delayed instead, when the offer goes out, then the dish stays orderable on the Menu.
- **AC6.1.4** Given a Completed order holding the dish, when I mark it, then that order gets no offer.

Manual test cases:
- **MT6.1.1 One tap reaches every affected table** (AC6.1.1, AC6.1.2)
  - **Before:** sign in at `/staff`; place an order with the same Main from `/table/2` and from `/table/5`, in two tabs.
  - **Steps:** 1. On table 2's ticket, tap Unavailable on that Main. 2. Look at the `/table/2` and `/table/5` tabs. 3. Open the Menu on `/table/5`.
  - **Expected:** both tables show a recovery offer for that Main; the Menu shows it "Sold out".

### US6.2 See safe alternatives for an affected dish

As Dana the Diner, I want to be shown up to 3 alternatives that are safe for my allergies, no dearer and no slower than my dish, so that I can still eat without waiting longer or paying more.

- **Priority:** Must Have
- **Requirements:** FR8.2, FR8.3, FR8.7
- **Depends on:** US6.1, US4.1, US3.1

Acceptance criteria:
- **AC6.2.1** Given my dish was marked, when the offer appears, then it names my dish, says whether it is unavailable or delayed, and lists at most 3 alternatives from the same category, quickest first, then cheapest, then by name.
- **AC6.2.2** Given an alternative, when it is listed, then it costs no more than my dish with my options, counting the options it would actually get, takes no longer to prepare, and is not sold out.
- **AC6.2.3** Given I am allergic to milk, when the offer appears, then no listed alternative contains milk; another phone at my table without allergies may see a dish my phone leaves out.
- **AC6.2.4** Given no dish fits, when the offer appears, then it shows only "Remove this dish" and, for a delay, "Keep waiting".
- **AC6.2.5** Given the offer is for an unavailable dish, when I look at the choices, then there is no "Keep waiting".

Manual test cases:
- **MT6.2.1 Alternatives respect my allergies** (AC6.2.1, AC6.2.2, AC6.2.3)
  - **Before:** on `/table/5`, set Milk as an allergy and order the dearest Main; sign in at `/staff`.
  - **Steps:** 1. On the board, tap Unavailable on that Main. 2. Look at the offer on `/table/5`.
  - **Expected:** at most 3 Mains are listed, quickest first, none containing milk, none dearer than the ordered Main.
- **MT6.2.2 Nothing fits** (AC6.2.4)
  - **Before:** on `/table/5`, order the cheapest, quickest Main; sign in at `/staff`.
  - **Steps:** 1. On the board, tap Delayed on that Main. 2. Look at the offer on `/table/5`.
  - **Expected:** no alternatives; only "Remove this dish" and "Keep waiting".

### US6.3 Swap to an alternative with one tap

As Dana the Diner, I want to swap my dish for an alternative with one tap, so that my order carries on without me calling anyone.

- **Priority:** Must Have
- **Requirements:** FR8.4, FR8.8, NFR1, NFR8
- **Depends on:** US6.2

Acceptance criteria:
- **AC6.3.1** Given the offer, when I tap an alternative, then my order holds the alternative in place of my dish, with the same quantity.
- **AC6.3.2** Given the swap, when the kitchen board updates, then within 2 seconds the line shows the new dish marked "Changed".
- **AC6.3.3** Given the swap, when I open My orders and staff open the bill, then both show the new line and the new total, which is never higher than before.
- **AC6.3.4** Given my dish had options, when the alternative has the same option group, then my choice carries over; otherwise the alternative's defaults apply.
- **AC6.3.5** Given I tap the alternative twice quickly, when the swap is saved, then it is applied once.

Manual test cases:
- **MT6.3.1 Swap a dish** (AC6.3.1, AC6.3.2, AC6.3.3)
  - **Before:** sign in at `/staff`; from `/table/5`, order 2 of a Main that has a cheaper, quicker Main alongside it; note the total.
  - **Steps:** 1. On the board, tap Unavailable on that Main. 2. On `/table/5`, tap the first alternative. 3. Look at table 5's ticket. 4. Open My orders. 5. Open `/staff/tables/5`.
  - **Expected:** the ticket shows 2 of the new Main marked "Changed"; My orders and the bill show the new dish and the same new total, lower than or equal to the noted one.

### US6.4 Remove the dish or keep waiting

As Dana the Diner, I want to remove an affected dish, or keep waiting for a delayed one, so that I decide what happens to my order.

- **Priority:** Must Have
- **Requirements:** FR8.5
- **Depends on:** US6.2

Acceptance criteria:
- **AC6.4.1** Given the offer, when I tap "Remove this dish", then the line leaves my order and the total goes down on My orders and the bill within 2 seconds.
- **AC6.4.2** Given the dish was the only line of the order, when I remove it, then the order shows as Cancelled.
- **AC6.4.3** Given an offer for a delayed dish, when I tap "Keep waiting", then the order is unchanged and the offer closes.

Manual test cases:
- **MT6.4.1 Remove an unavailable dish** (AC6.4.1)
  - **Before:** sign in at `/staff`; from `/table/5`, order one Starter and one Main; note the total.
  - **Steps:** 1. On the board, tap Unavailable on the Main. 2. On `/table/5`, tap "Remove this dish". 3. Open My orders.
  - **Expected:** the order now holds only the Starter, and the total has gone down by the Main's price.

### US6.5 When nobody answers

As Kai the Kitchen Cook, I want an offer nobody answers to settle by itself after 5 minutes, so that I know what to cook without chasing the table.

- **Priority:** Must Have
- **Requirements:** FR8.6, FR8.7
- **Depends on:** US6.1

Acceptance criteria:
- **AC6.5.1** Given an offer for an unavailable dish, when 5 minutes pass with no answer, then the dish is removed from the order and the total goes down.
- **AC6.5.2** Given an offer for a delayed dish, when 5 minutes pass with no answer, then the dish stays on the order.
- **AC6.5.3** Given no diner screen at the table was open, when a phone opens the table later, then it shows the offer for the time left, or, once settled, My orders shows "Removed: unavailable".
- **AC6.5.4** Given two phones at the table answer at once, when both answers arrive, then only the first is applied and the other phone shows what was chosen.
- **AC6.5.5** Given an offer for a delayed dish, when the order is Completed before anyone answers, then the offer closes and the order is unchanged.

Manual test cases:
- **MT6.5.1 An unanswered offer** (AC6.5.1, AC6.5.3)
  - **Before:** sign in at `/staff`; from `/table/5`, order one Starter and one Main; then close the `/table/5` tab.
  - **Steps:** 1. On the board, tap Unavailable on the Main. 2. Wait 5 minutes. 3. Open `/table/5` and go to My orders.
  - **Expected:** the Main is shown as "Removed: unavailable", and the order total covers only the Starter.

## Group 7. Notifications

### US7.1 Be told when my order is ready

As Dana the Diner, I want a banner and a short vibration when my order is ready, wherever I am in the app, so that I don't have to keep checking My orders.

- **Priority:** Must Have
- **Requirements:** FR2.1, FR2.3, NFR1
- **Depends on:** US2.2

Acceptance criteria:
- **AC7.1.1** Given I am on the Menu or the Cart, when my order turns Completed, then within 2 seconds a banner names the order number, and the phone vibrates briefly where it can; no sound plays.
- **AC7.1.2** Given the banner, when I dismiss it, then it goes and the bottom tab bar was never covered.
- **AC7.1.3** Given My orders is open, when the order turns Completed, then the status and progress change as in v1, and the banner also shows.

Manual test cases:
- **MT7.1.1 The ready banner on the Menu** (AC7.1.1, AC7.1.2)
  - **Before:** sign in at `/staff`; place an order from `/table/5` and stay on its Menu.
  - **Steps:** 1. On the board, start preparing the order. 2. Mark it completed. 3. Switch to `/table/5`. 4. Dismiss the banner.
  - **Expected:** a banner names the order number as ready; the tab bar stays visible; the banner goes after step 4.

### US7.2 Be alerted to a new order

As Kai the Kitchen Cook, I want a new ticket highlighted with a short chime that I can mute, so that I never miss an order in a rush.

- **Priority:** Must Have
- **Requirements:** FR2.2, FR2.3
- **Depends on:** US1.2

Acceptance criteria:
- **AC7.2.1** Given the board is open, when a new order arrives, then its ticket is highlighted for 10 seconds and a short chime plays.
- **AC7.2.2** Given I muted the chime, when a new order arrives, then the ticket is highlighted with no chime, and the mute is still on after I reload the board.
- **AC7.2.3** Given the device asks for reduced motion, when a new order arrives, then the highlight shows without animation.

Manual test cases:
- **MT7.2.1 Highlight and mute** (AC7.2.1, AC7.2.2)
  - **Before:** sign in at `/staff` with the sound on; open `/table/5` in another tab.
  - **Steps:** 1. Place an order from `/table/5`. 2. Watch the board. 3. Mute the chime on the board. 4. Reload the board. 5. Place another order from `/table/5`.
  - **Expected:** step 2 shows the new ticket highlighted with a chime; after step 5 the new ticket is highlighted with no chime.

## Group 8. Call the Waiter / Ask for the Bill

### US8.1 Call the waiter or ask for the bill

As Dana the Diner, I want to call the waiter or ask for the bill with one tap, so that I don't have to wave across the room.

- **Priority:** Must Have
- **Requirements:** FR9.1, FR9.2, NFR1
- **Depends on:** US2.2

Acceptance criteria:
- **AC8.1.1** Given any diner screen, when I tap "Call the waiter", then I see "Staff are on the way" and my table's card on the kitchen board pulses within 2 seconds, labelled with the call.
- **AC8.1.2** Given I already called, when I tap the same button again, then nothing more happens.
- **AC8.1.3** Given I called the waiter, when I also tap "Ask for the bill", then both calls show on my table's card.

Manual test cases:
- **MT8.1.1 Call the waiter** (AC8.1.1, AC8.1.2)
  - **Before:** sign in at `/staff`; open `/table/5` in another tab.
  - **Steps:** 1. On `/table/5`, tap "Call the waiter". 2. Tap it again. 3. Look at table 5's card on the board.
  - **Expected:** `/table/5` shows "Staff are on the way"; table 5's card pulses with "Waiter"; tapping twice changed nothing.

### US8.2 Answer a call

As Fran the Floor Staff Member, I want to see which tables are calling and mark each call answered, so that every guest gets help and nobody is served twice.

- **Priority:** Must Have
- **Requirements:** FR9.2, FR9.3, FR9.4
- **Depends on:** US8.1, US1.2

Acceptance criteria:
- **AC8.2.1** Given a table's card is pulsing, when I tap Done on its call, then the pulse stops and the diner's "Staff are on the way" goes within 2 seconds.
- **AC8.2.2** Given both calls are open, when I tap Done on one, then the other keeps pulsing.
- **AC8.2.3** Given a call is open, when the table is closed, then the call ends and the card stops pulsing.
- **AC8.2.4** Given the device asks for reduced motion, when a call is open, then the card is highlighted without pulsing.

Manual test cases:
- **MT8.2.1 Answer a call** (AC8.2.1, AC8.2.2)
  - **Before:** sign in at `/staff`; on `/table/5`, tap "Call the waiter" and "Ask for the bill".
  - **Steps:** 1. On the board, tap Done on table 5's waiter call. 2. Look at the card. 3. Look at `/table/5`.
  - **Expected:** the card still shows the bill call; `/table/5` shows only the bill request as waiting.

## Group 9. Kitchen Ticket Timers

### US9.1 See which orders are waiting too long

As Kai the Kitchen Cook, I want each ticket to show how long its order has waited, turning amber after 10 minutes and red after 20, so that I cook the oldest orders first.

- **Priority:** Must Have
- **Requirements:** FR10.1, FR10.2, FR10.3, FR12.3, NFR3, NFR7
- **Depends on:** US1.2

Acceptance criteria:
- **AC9.1.1** Given a ticket that is not Completed, when I look at it, then it shows how long ago the order was placed, updated every 30 seconds.
- **AC9.1.2** Given an order 11 minutes old, when I look at its ticket, then it is amber and says "Waiting long".
- **AC9.1.3** Given an order 21 minutes old, when I look at its ticket, then it is red and says "Late".
- **AC9.1.4** Given an order 9 minutes old, or a Completed order, when I look at its ticket, then it has no timer colour.
- **AC9.1.5** Given the kitchen board, when I compare it with v1, then everything except the timers, call pulses, new-order highlight, options and "Changed" marks looks as in v1.

Manual test cases:
- **MT9.1.1 A ticket turns amber, then red** (AC9.1.1, AC9.1.2, AC9.1.3)
  - **Before:** sign in at `/staff`; place an order from `/table/5`.
  - **Steps:** 1. Look at the ticket. 2. Wait 10 minutes. 3. Look again within 30 seconds. 4. Wait 10 more minutes. 5. Look again within 30 seconds.
  - **Expected:** step 1 shows no colour and "just now" or "0 min"; step 3 shows the ticket amber with "Waiting long"; step 5 shows it red with "Late".

## Group 10. Rate Your Meal

### US10.1 Rate my dishes after the table closes

As Dana the Diner, I want to rate each dish with a smiley after my table is closed, so that the kitchen hears what I thought.

- **Priority:** Must Have
- **Requirements:** FR11.1, FR11.4
- **Depends on:** US2.2, US6.4

Acceptance criteria:
- **AC10.1.1** Given my table was closed, when I see the "This table was closed" notice, then it lists each dish on my bill with three smileys, each labelled happy, neutral or unhappy.
- **AC10.1.2** Given the list, when I tap a smiley for a dish, then it shows as chosen; tapping another smiley replaces it.
- **AC10.1.3** Given I reload the page before a new visit opens at the table, when it loads, then the rating list is still offered; once a new visit opens at the table, it is no longer offered.
- **AC10.1.4** Given a dish removed by Smart Order Recovery or on a cancelled order, when the list shows, then that dish is not on it.
- **AC10.1.5** Given a dish that was not on my visit, when a rating for it is sent, then it is refused.

Manual test cases:
- **MT10.1.1 Rate after closing** (AC10.1.1, AC10.1.2, AC10.1.3)
  - **Before:** sign in at `/staff`; from `/table/5`, order two dishes; complete the order on the board; close table 5 at `/staff/tables/5`.
  - **Steps:** 1. Look at `/table/5`. 2. Tap the happy smiley for the first dish. 3. Tap the unhappy smiley for the same dish. 4. Reload the page.
  - **Expected:** both dishes are listed with three labelled smileys; the first dish ends on unhappy; after the reload the list is still offered.

### US10.2 See today's best and worst dishes

As Morgan the Manager, I want today's ratings per dish, with the 3 best and 3 worst at the top, so that I know what to keep and what to fix.

- **Priority:** Must Have
- **Requirements:** FR11.2, FR11.3, NFR7
- **Depends on:** US10.1, US1.2

Acceptance criteria:
- **AC10.2.1** Given today's ratings, when I open Ratings, then each rated dish shows its counts of happy, neutral and unhappy ratings.
- **AC10.2.2** Given dishes with at least 2 ratings, when the best and worst lists show, then they are ordered by share of happy minus share of unhappy; ties go to more ratings, then name.
- **AC10.2.3** Given fewer than 2 dishes with 2 or more ratings, when I open Ratings, then it says there are not enough ratings yet.
- **AC10.2.4** Given ratings from yesterday, when I open Ratings, then they are not counted.

Manual test cases:
- **MT10.2.1 Today's ratings** (AC10.2.1, AC10.2.2)
  - **Before:** close two tables that ordered the same two dishes; on both phones, rate dish A happy and dish B unhappy.
  - **Steps:** 1. Sign in at `/staff`. 2. Open Ratings.
  - **Expected:** dish A shows 2 happy and is first in the best list; dish B shows 2 unhappy and is first in the worst list.

## Group 11. Past Visits and Sales

### US11.1 See how each day went

As Morgan the Manager, I want the last 30 days listed with visits, takings, best sellers and how fast orders were served, so that I can see how the restaurant is doing.

- **Priority:** Must Have
- **Requirements:** FR3.1, FR3.3, FR3.4, NFR6, NFR7
- **Depends on:** US1.2

Acceptance criteria:
- **AC11.1.1** Given I am signed in, when I open Sales, then I see one row per day for the last 30 days, newest first, by the restaurant's local day.
- **AC11.1.2** Given a day, when I read its row, then it shows the number of closed visits, the takings without cancelled orders, the 3 best-selling dishes by quantity (ties by takings, then name) and the average time from order to Completed.
- **AC11.1.3** Given a day with no Completed orders, when I read its row, then the average shows "n/a"; a day with no visits shows 0 visits and 0.00 takings.
- **AC11.1.4** Given a table still open, when I read today's row, then that visit is not counted until it is closed.

Manual test cases:
- **MT11.1.1 Today's row** (AC11.1.1, AC11.1.2)
  - **Before:** from `/table/5`, order two of a Main and one Drink; complete the order; close table 5; sign in at `/staff`.
  - **Steps:** 1. Open Sales. 2. Read today's row.
  - **Expected:** today is the first row; it counts the closed visit, shows its total as takings, lists the Main first among best sellers, and shows an average time.

### US11.2 Open a day to see its visits

As Morgan the Manager, I want to open a day and see each of its visits, so that I can check a table's bill after the fact.

- **Priority:** Must Have
- **Requirements:** FR3.2
- **Depends on:** US11.1

Acceptance criteria:
- **AC11.2.1** Given the Sales list, when I open a day, then I see each closed visit of that day with its table, opened time, closed time and total.
- **AC11.2.2** Given a day with no visits, when I open it, then it says there were no visits that day.

Manual test cases:
- **MT11.2.1 A day's visits** (AC11.2.1)
  - **Before:** close table 5 and table 7 today after each placed an order; sign in at `/staff`.
  - **Steps:** 1. Open Sales. 2. Open today.
  - **Expected:** two visits are listed, table 5 and table 7, each with its opened and closed times and its total.

## Dependencies

```mermaid
flowchart LR
  US1_1["US1.1 PIN"] --> US1_2["US1.2 Sign in"]
  US1_2 --> US1_4["US1.4 Wrong PINs"]
  US1_2 --> US1_5["US1.5 Sign out"]
  US2_1["US2.1 Upgrade data"] --> US3_1["US3.1 Options"]
  US3_1 --> US3_2["US3.2 Same dish twice"]
  US3_2 --> US3_3["US3.3 Options on ticket"]
  US2_1 --> US4_1["US4.1 Set allergies"]
  US4_1 --> US4_2["US4.2 Menu marks"]
  US4_2 --> US4_3["US4.3 Cart warning"]
  US1_2 --> US5_1["US5.1 Launch special"]
  US5_1 --> US5_2["US5.2 Special on Menu"]
  US3_1 --> US5_2
  US4_2 --> US5_2
  US5_2 --> US5_3["US5.3 Portions"]
  US5_2 --> US5_4["US5.4 Special ends"]
  US1_2 --> US6_1["US6.1 Mark dish"]
  US6_1 --> US6_2["US6.2 Alternatives"]
  US4_1 --> US6_2
  US3_1 --> US6_2
  US6_2 --> US6_3["US6.3 Swap"]
  US6_2 --> US6_4["US6.4 Remove or wait"]
  US6_1 --> US6_5["US6.5 No answer"]
  US8_1["US8.1 Call"] --> US8_2["US8.2 Answer call"]
  US6_4 --> US10_1["US10.1 Rate"]
  US10_1 --> US10_2["US10.2 Best and worst"]
  US11_1["US11.1 Days"] --> US11_2["US11.2 A day's visits"]
```

<!-- Text fallback: The PIN (US1.1) comes before sign-in (US1.2), which comes before wrong PINs (US1.4), sign-out (US1.5), launching a special (US5.1) and marking a dish (US6.1); every other staff story also needs sign-in. The data upgrade (US2.1) comes before options (US3.1) and setting allergies (US4.1). Options lead to the same dish twice (US3.2), then options on the ticket (US3.3). Allergies lead to Menu marks (US4.2), then the Cart warning (US4.3). Launching a special, options (US3.1) and Menu marks (US4.2) lead to the special on the Menu (US5.2), then portions (US5.3) and the special ending (US5.4). Marking a dish (US6.1), allergies and options lead to alternatives (US6.2), then the swap (US6.3) and remove or wait (US6.4); marking a dish also leads to the no-answer case (US6.5). Calling (US8.1) comes before answering (US8.2); remove or wait (US6.4) before rating (US10.1), which leaves removed dishes out; rating before the best and worst lists (US10.2); the days list (US11.1) before a day's visits (US11.2). -->

## INVEST Notes

- **Independent:** each story can be shown working on its own once the stories it depends on exist; staff stories need only sign-in, and diner stories need only the new look or the dish facts.
- **Small:** one action per story (Q3). The largest are US2.1 (the one-time data upgrade) and US2.2 (the new look on three screens); each is one change seen by one person, and Units Generation may split either across Units.
- **Test data:** manual test cases that need a particular dish ("a Main with a cheaper, quicker Main alongside it", "a dish with milk") are written generally here; Functional Design names the dishes, and the test cases are read with those names at each sign-off.
- **Testable:** every story has Given/When/Then criteria and at least one manual test case.
- **Valuable:** every story names the person and the benefit; the two rule-heavy stories (US1.3, US2.1) are written for Morgan, who carries the risk.
