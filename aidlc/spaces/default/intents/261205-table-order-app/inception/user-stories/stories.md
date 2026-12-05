# User Stories

Written from `inception/requirements-analysis/requirements.md` for the two personas in `personas.md`: P1 Dana the Diner and P2 Sam the Staff Member. Every story is Must Have (scope document: all three features are Must Have). Stories are grouped by user journey within each feature. The build slices are decided at Units Generation.

Each story ends with its manual test cases: steps a person runs by hand in the browser at the sign-off of the Unit that finishes the story. "Phone width" means the browser's device mode.

## Story Map

| Group | Journey | Stories | Feature |
|---|---|---|---|
| 1 | Diner orders | US1.1 to US1.6 | F1 |
| 2 | Diner follows orders | US2.1, US2.2 | F1 |
| 3 | Kitchen board | US3.1 to US3.3 | F2 |
| 4 | Bill and close | US4.1 to US4.3 | F3 |
| 5 | Running the app | US5.1 | All |

## Group 1. Diner orders

### US1.1 Browse the menu by category

As Dana the Diner, I want to browse the menu by category with each item's name, price, description and image, so that I can choose what to order without waiting for staff.

- **Priority:** Must Have
- **Requirements:** FR1.1, FR1.2, FR1.4, NFR3
- **Depends on:** none

Acceptance criteria:
- **AC1.1.1** Given I open `/table/5`, when the page loads, then I see the menu grouped under Starters, Mains, Desserts and Drinks, and every item shows its name, price, description and image.
- **AC1.1.2** Given the menu is open, when I choose the Desserts category, then the first Desserts item is shown on screen, below the category bar.
- **AC1.1.3** Given I open `/table/99` or `/table/abc`, when the page loads, then I see "Table not found" and no menu or cart.
- **AC1.1.4** Given a phone 360 px wide, when I open the menu, then nothing needs scrolling sideways.

Manual test cases:
- **MT1.1.1 Browse the menu by category** (AC1.1.1, AC1.1.2, AC1.1.4)
  - **Before:** the app is running; no other setup.
  - **Steps:** 1. Switch the browser to phone width. 2. Open `/table/5`. 3. Look over the four categories. 4. Choose the Desserts category.
  - **Expected:** four categories (Starters, Mains, Desserts, Drinks), each item with a name, price, description and image; choosing Desserts shows the first Desserts item on screen; no sideways scrolling.
- **MT1.1.2 A table that does not exist** (AC1.1.3)
  - **Before:** the app is running.
  - **Steps:** 1. Open `/table/99`.
  - **Expected:** "Table not found" is shown, with no menu and no cart.

### US1.2 See which items are sold out

As Dana the Diner, I want sold-out items marked on the menu, so that I don't choose something the kitchen can't make.

- **Priority:** Must Have
- **Requirements:** FR1.3, FR8.2
- **Depends on:** US3.3 (staff mark the item)

Acceptance criteria:
- **AC1.2.1** Given an item is sold out, when I view the menu, then the item shows "Sold out" and its add control is disabled.
- **AC1.2.2** Given my menu is open, when staff mark an item sold out, then my menu shows "Sold out" on it within 2 seconds without a refresh.
- **AC1.2.3** Given an item was sold out, when staff mark it available again, then my menu lets me add it again within 2 seconds.

Manual test cases:
- **MT1.2.1 An item sells out while the menu is open** (AC1.2.1, AC1.2.2, AC1.2.3)
  - **Before:** every item is available; open `/table/5` in one browser tab and `/staff` in another.
  - **Steps:** 1. In `/staff`, mark the first Drinks item as sold out. 2. Switch to the `/table/5` tab without refreshing. 3. Try to add that item. 4. In `/staff`, mark it available again. 5. Switch back to `/table/5`.
  - **Expected:** after step 2 the item shows "Sold out" and cannot be added; after step 5 it can be added again.

### US1.3 Build a cart

As Dana the Diner, I want to add, remove and change the quantity of items in a cart with a live total, so that I know exactly what I'm ordering and what it costs.

- **Priority:** Must Have
- **Requirements:** FR2.1, FR2.2, FR2.3, FR2.5, FR2.6, FR2.7
- **Depends on:** US1.1

Acceptance criteria:
- **AC1.3.1** Given the menu, when I add an item, then the cart shows a line for it with quantity 1 and the cart count goes up.
- **AC1.3.2** Given a cart line, when I raise or lower its quantity, then the line and the total update straight away; lowering below 1 removes the line.
- **AC1.3.3** Given a line at quantity 20, when I look at it, then the increase control is disabled.
- **AC1.3.4** Given an empty cart, when I open it, then it says the cart is empty, offers a way back to the menu, and "Place order" is unavailable.
- **AC1.3.5** Given two phones at the same table, when one adds an item, then the other phone's cart is unchanged.
- **AC1.3.6** Given a line whose item has sold out since I added it, when I open the cart, then the line shows "Sold out", is left out of the total, and can only be removed.

Manual test cases:
- **MT1.3.1 Build a cart with a live total** (AC1.3.1, AC1.3.2, AC1.3.4)
  - **Before:** open `/table/5` with an empty cart.
  - **Steps:** 1. Open the cart. 2. Go back to the menu and add one Starter and one Main. 3. Open the cart. 4. Raise the Main's quantity to 2. 5. Lower the Starter's quantity below 1.
  - **Expected:** step 1 shows the empty-cart message with no active "Place order"; after step 4 the total equals the Starter plus two Mains; after step 5 only the Main line is left and the total matches it.
- **MT1.3.2 The 20 limit** (AC1.3.3)
  - **Before:** open `/table/5` with one item in the cart.
  - **Steps:** 1. Open the cart. 2. Raise that line's quantity until it stops.
  - **Expected:** it stops at 20 and the increase control is disabled.

### US1.4 Keep my cart after a refresh

As Dana the Diner, I want my cart kept when the page reloads, so that I don't lose a half-built order.

- **Priority:** Must Have
- **Requirements:** FR2.4
- **Depends on:** US1.3

Acceptance criteria:
- **AC1.4.1** Given a cart with 2 lines, when I refresh the page, then the same 2 lines, quantities and total are shown.
- **AC1.4.2** Given a cart on `/table/5`, when I open `/table/6` on the same phone, then `/table/6` starts with its own empty cart.
- **AC1.4.3** Given a cart restored after a refresh holds an item that sold out meanwhile, when the cart opens, then that line shows "Sold out" as in AC1.3.6.

Manual test cases:
- **MT1.4.1 Refresh keeps the cart** (AC1.4.1)
  - **Before:** on `/table/5`, add two different items to the cart.
  - **Steps:** 1. Refresh the page. 2. Open the cart.
  - **Expected:** the same two lines, quantities and total as before the refresh.

### US1.5 Place an order

As Dana the Diner, I want to place my cart as an order and get its number, so that I know the kitchen has it.

- **Priority:** Must Have
- **Requirements:** FR3.1, FR3.2, FR3.4, FR3.5
- **Depends on:** US1.3

Acceptance criteria:
- **AC1.5.1** Given a cart with items, when I press "Place order", then I see the order's number and the cart is empty.
- **AC1.5.2** Given orders from two different tables, when both are placed, then they get different order numbers.
- **AC1.5.3** Given I press "Place order" twice quickly, or the app retries after a dropped connection, when the order goes through, then exactly one order is created and the same order number is shown.
- **AC1.5.4** Given the app cannot reach the server, when I press "Place order", then I am told the order was not placed and my cart is kept.

Manual test cases:
- **MT1.5.1 Place an order** (AC1.5.1, AC1.5.3)
  - **Before:** on `/table/5`, add one item to the cart.
  - **Steps:** 1. Open the cart. 2. Double-click "Place order".
  - **Expected:** one order number is shown (for example "#1"); the cart is empty; "My orders" lists exactly one new order.

### US1.6 Hear about a sold-out item when I place my order

As Dana the Diner, I want to be told if an item in my cart sold out before I placed my order, so that the rest of my order still goes through.

- **Priority:** Must Have
- **Requirements:** FR3.3
- **Depends on:** US1.5, US3.3

Acceptance criteria:
- **AC1.6.1** Given my cart holds an item that sold out after I added it, when I press "Place order", then I am told which item sold out and nothing is placed yet.
- **AC1.6.2** Given that message, when I look at my cart, then the sold-out item is gone and the rest of the cart is kept.
- **AC1.6.3** Given the cart after the message, when I press "Place order" again, then the order is placed without the sold-out item.

Manual test cases:
- **MT1.6.1 An item sells out before I order** (AC1.6.1, AC1.6.2, AC1.6.3)
  - **Before:** every item is available; on `/table/5`, add one Starter and the first Drinks item to the cart, and keep `/staff` open in another tab.
  - **Steps:** 1. In `/staff`, mark that Drinks item as sold out. 2. Back on `/table/5`, open the cart. 3. Press "Place order". 4. Read the message. 5. Press "Place order" again. 6. In `/staff`, mark the drink available again.
  - **Expected:** step 3 names the sold-out drink and places nothing; the drink is gone and the Starter is kept; step 5 places an order with the Starter only.

## Group 2. Diner follows orders

### US2.1 See my table's orders with live status

As Dana the Diner, I want to see my table's orders for this visit with their live status, so that I know where each order is without asking.

- **Priority:** Must Have
- **Requirements:** FR4.1, FR4.2, FR4.3, NFR1, NFR2
- **Depends on:** US1.5

Acceptance criteria:
- **AC2.1.1** Given no orders yet at my table, when I open "My orders", then it says there are no orders and points me to the menu.
- **AC2.1.2** Given orders placed from two phones at my table, when I open "My orders", then both orders are listed, newest first, each with its number, items, quantities and status.
- **AC2.1.3** Given "My orders" is open, when staff move my order to Preparing, then the status changes on my screen within 2 seconds without a refresh.
- **AC2.1.4** Given my phone lost its connection for a few seconds, when it reconnects, then "My orders" catches up with any change I missed, within 2 seconds.

Manual test cases:
- **MT2.1.1 Status changes reach my phone** (AC2.1.2, AC2.1.3)
  - **Before:** table 5 has no open orders (if it has, finish and close it from `/staff` first); place an order from `/table/5`; keep `/staff` open in another tab.
  - **Steps:** 1. On `/table/5`, open "My orders". 2. In `/staff`, move the order to Preparing. 3. Switch back to `/table/5` without refreshing. 4. In `/staff`, move it to Completed. 5. Switch back again.
  - **Expected:** the order's status reads Preparing after step 3 and Completed after step 5, each within 2 seconds.
- **MT2.1.2 No orders yet** (AC2.1.1)
  - **Before:** use a table with no orders this visit, for example `/table/8`.
  - **Steps:** 1. Open `/table/8`. 2. Open "My orders".
  - **Expected:** a message that there are no orders yet, with a way to the menu.

### US2.2 Cancel an order the kitchen hasn't started

As Dana the Diner, I want to cancel an order while it is still Pending, so that I can fix a mistake before the kitchen starts on it.

- **Priority:** Must Have
- **Requirements:** FR5.1, FR5.2, FR5.3
- **Depends on:** US2.1

Acceptance criteria:
- **AC2.2.1** Given a Pending order in "My orders", when I cancel it, then it shows as Cancelled on my screen and on the kitchen board.
- **AC2.2.2** Given an order that is Preparing or Completed, when I look at it, then there is no cancel control.
- **AC2.2.3** Given the kitchen moved my order to Preparing just before my cancel arrived, when the cancel is processed, then it is refused with a message and the order stays Preparing.
- **AC2.2.4** Given a cancelled order, when staff open my table's bill, then the cancelled order is not on it.

Manual test cases:
- **MT2.2.1 Cancel a Pending order** (AC2.2.1, AC2.2.4)
  - **Before:** table 6 has no orders this visit (if it has, finish and close it from `/staff` first); place an order from `/table/6`; keep `/staff` open in another tab.
  - **Steps:** 1. On `/table/6`, open "My orders". 2. Cancel the order. 3. Look at table 6's card in `/staff`. 4. Open table 6's bill in `/staff`.
  - **Expected:** the order reads Cancelled on both screens; it is not on the bill.
- **MT2.2.2 No cancel once the kitchen starts** (AC2.2.2)
  - **Before:** table 10 has no open orders (if it has, finish and close it from `/staff` first); place an order from `/table/10`, then move it to Preparing in `/staff`.
  - **Steps:** 1. On `/table/10`, open "My orders". 2. Look for a cancel control on that order.
  - **Expected:** the order reads Preparing and has no cancel control.

## Group 3. Kitchen board

### US3.1 See new orders arrive live

As Sam the Staff Member, I want new orders to appear on the board within 2 seconds, highlighted, so that nothing a diner orders is missed.

- **Priority:** Must Have
- **Requirements:** FR6.1, FR6.2, FR6.3, NFR1, NFR2, NFR3
- **Depends on:** US1.5

Acceptance criteria:
- **AC3.1.1** Given the board is open, when it loads, then it shows a card for each of the 10 tables; a table with no orders this visit shows as free.
- **AC3.1.2** Given the board is open, when a diner places an order, then it appears on that table's card within 2 seconds, highlighted as new, with its number, items, quantities and status Pending.
- **AC3.1.3** Given a highlighted new order, when staff move it to Preparing or the diner cancels it, then the highlight goes.
- **AC3.1.4** Given the board lost its connection for a few seconds, when it reconnects, then it shows any order placed meanwhile within 2 seconds.
- **AC3.1.5** Given a screen 1024 px wide, when the board is open, then all cards fit with no sideways scrolling.

Manual test cases:
- **MT3.1.1 A new order arrives on the board** (AC3.1.1, AC3.1.2, AC3.1.3)
  - **Before:** table 3 has no orders this visit (if it has, finish and close it from `/staff` first); open `/staff` in one tab and `/table/3` in another, with one item in table 3's cart.
  - **Steps:** 1. Look at the board: 10 table cards. 2. On `/table/3`, place the order. 3. Switch to `/staff` without refreshing. 4. Move the new order to Preparing.
  - **Expected:** within 2 seconds table 3's card shows the order highlighted as new, status Pending; after step 4 the highlight is gone and the status reads Preparing.

### US3.2 Move an order through the kitchen

As Sam the Staff Member, I want to move an order from Pending to Preparing to Completed, so that the diner and the rest of the staff know where it is.

- **Priority:** Must Have
- **Requirements:** FR7.1, FR7.2, FR7.3
- **Depends on:** US3.1

Acceptance criteria:
- **AC3.2.1** Given a Pending order, when I move it on, then it becomes Preparing; given a Preparing order, when I move it on, then it becomes Completed.
- **AC3.2.2** Given any order, when I look at its controls, then none moves it backwards or skips a step, and a Completed or Cancelled order has no status control; a backward or skipped move that still reaches the app is refused with a message and the status is unchanged.
- **AC3.2.3** Given two staff screens open on the same order, when both move it on at the same moment, then one change wins, the other screen gets a message, and both screens show the same status within 2 seconds.

Manual test cases:
- **MT3.2.1 Pending to Preparing to Completed** (AC3.2.1, AC3.2.2)
  - **Before:** table 2 has no open orders (if it has, finish and close it from `/staff` first); place an order from `/table/2`.
  - **Steps:** 1. Open `/staff`. 2. Move table 2's order on once. 3. Move it on again. 4. Look for any further status control.
  - **Expected:** it reads Preparing, then Completed; once Completed it has no status control.
- **MT3.2.2 Two staff screens at once** (AC3.2.3)
  - **Before:** table 4 has no open orders (if it has, finish and close it from `/staff` first); place an order from `/table/4`; open `/staff` in two tabs.
  - **Steps:** 1. In tab 1, move table 4's order to Preparing. 2. In tab 2, without refreshing, try to move the same order on from Pending.
  - **Expected:** tab 2 shows the order as Preparing within 2 seconds, or shows a message that it already changed; both tabs end on the same status.

### US3.3 Mark an item sold out

As Sam the Staff Member, I want to mark a menu item as sold out and back again, so that diners stop ordering what the kitchen has run out of.

- **Priority:** Must Have
- **Requirements:** FR8.1, FR8.2, FR11.3
- **Depends on:** none

Acceptance criteria:
- **AC3.3.1** Given the staff view, when I mark an item sold out, then it shows as sold out in the staff view.
- **AC3.3.2** Given an item is sold out, when I mark it available, then it shows as available again.
- **AC3.3.3** Given I mark an item sold out, when any diner's menu is open, then that menu shows "Sold out" within 2 seconds.
- **AC3.3.4** Given an item is sold out, when the app is restarted, then it is still sold out.

Manual test cases:
- **MT3.3.1 Mark an item sold out and back** (AC3.3.1, AC3.3.2, AC3.3.3)
  - **Before:** every item is available; open `/staff` in one tab and `/table/4` in another.
  - **Steps:** 1. In `/staff`, mark the first Mains item sold out. 2. Switch to `/table/4` without refreshing. 3. In `/staff`, mark the item available again. 4. Switch back to `/table/4`.
  - **Expected:** the staff view shows the item sold out after step 1; the menu shows "Sold out" after step 2 and lets you add it after step 4.

## Group 4. Bill and close

### US4.1 See a table's bill

As Sam the Staff Member, I want to open a table's bill listed per order with one total, so that I can settle up with the diners.

- **Priority:** Must Have
- **Requirements:** FR9.1, FR9.2, FR9.3
- **Depends on:** US1.5

Acceptance criteria:
- **AC4.1.1** Given a table with orders this visit, when I open its bill, then each order is listed with its number, items, quantities, prices and subtotal, followed by one total for the table.
- **AC4.1.2** Given the bill, when I add up the order subtotals, then they equal the table total.
- **AC4.1.3** Given a cancelled order at the table, when I open the bill, then it is not listed and not in the total.
- **AC4.1.4** Given orders that are still Pending or Preparing, when I open the bill, then the bill names each of them as still open.

Manual test cases:
- **MT4.1.1 Bill listed per order** (AC4.1.1, AC4.1.2, AC4.1.4)
  - **Before:** table 7 has no orders this visit (if it has, finish and close it from `/staff` first); place two orders from `/table/7` (one item each), then move only the first to Completed in `/staff`.
  - **Steps:** 1. Open `/staff`. 2. Open table 7's bill.
  - **Expected:** two orders, each with its number, items, quantity, price and subtotal; one table total equal to the two subtotals; the second order is named as still open.

### US4.2 Close a finished table

As Sam the Staff Member, I want to close a table once every order is finished, so that the visit is archived and the table is ready for the next diner.

- **Priority:** Must Have
- **Requirements:** FR10.1, FR10.2, FR10.3, FR10.5, FR10.7
- **Depends on:** US4.1

Acceptance criteria:
- **AC4.2.1** Given every order at the table is Completed or Cancelled, when I choose "Close table" and confirm, then the visit is archived and the table's card shows as free with an empty bill.
- **AC4.2.2** Given an order at the table is still Pending or Preparing, when I look at the bill, then "Close table" is unavailable; a close that still reaches the app is refused with a message naming the open order, and the table stays open.
- **AC4.2.3** Given a table with no orders, when I look at its bill, then "Close table" is unavailable.
- **AC4.2.4** Given the close confirmation naming the table, when I cancel it, then the table stays open.
- **AC4.2.5** Given a diner places an order at the moment I close the table, when both arrive, then either the close is refused with a message naming the new order, or the order is refused and the table is closed; the order is never archived unseen.

Manual test cases:
- **MT4.2.1 Close a finished table** (AC4.2.1, AC4.2.4)
  - **Before:** table 8 has no orders this visit (if it has, finish and close it from `/staff` first); place an order from `/table/8`, then move it to Preparing and then Completed in `/staff`.
  - **Steps:** 1. Open table 8's bill in `/staff`. 2. Choose "Close table" and cancel the confirmation. 3. Choose "Close table" again and confirm. 4. Look at table 8's card.
  - **Expected:** after step 2 the table is still open; after step 3 table 8's card shows as free and its bill is empty.
- **MT4.2.2 Cannot close with an open order** (AC4.2.2)
  - **Before:** table 1 has no orders this visit (if it has, finish and close it from `/staff` first); place an order from `/table/1` and leave it Pending.
  - **Steps:** 1. Open table 1's bill in `/staff`. 2. Look at "Close table".
  - **Expected:** "Close table" is unavailable and the bill names the Pending order as still open.

### US4.3 Diner phones reset when the table closes

As Dana the Diner, I want my phone to show that the table was closed when staff close it, so that the next diner starts with an empty cart and no orders.

- **Priority:** Must Have
- **Requirements:** FR10.4, FR10.6, NFR1
- **Depends on:** US4.2

Acceptance criteria:
- **AC4.3.1** Given my phone is open on the table's page with items in the cart, when staff close the table, then within 2 seconds my phone shows "This table was closed", an empty cart and no orders.
- **AC4.3.2** Given my phone was offline when the table closed, when it reconnects, then it shows the same closed-table state.
- **AC4.3.3** Given the table was closed, when anyone opens the table's page afterwards, then it shows an empty cart and an empty "My orders", ready for the next diner.

Manual test cases:
- **MT4.3.1 An open phone resets on close** (AC4.3.1, AC4.3.3)
  - **Before:** table 9 has no orders this visit (if it has, finish and close it from `/staff` first); place an order from `/table/9`, move it to Preparing and then Completed in `/staff`, then on `/table/9` add one item to the cart and leave that tab open.
  - **Steps:** 1. In `/staff`, close table 9 and confirm. 2. Switch to the `/table/9` tab without refreshing. 3. Open the cart and "My orders". 4. Refresh the page.
  - **Expected:** within 2 seconds "This table was closed" is shown; the cart is empty and "My orders" has no orders, before and after the refresh.

## Group 5. Running the app

### US5.1 Start the app with one command

As Sam the Staff Member, I want to start the whole app with one command, so that service can begin without setup work.

- **Priority:** Must Have
- **Requirements:** FR11.1, FR11.2, FR11.3, NFR4
- **Depends on:** none

Acceptance criteria:
- **AC5.1.1** Given a fresh copy of the project, when I run `npm install && npm start`, then the app opens at http://localhost:3000.
- **AC5.1.2** Given the first start, when I open the menu and the board, then there are 10 tables, 4 categories and 12 items.
- **AC5.1.3** Given orders were placed and an item marked sold out, when the app is stopped and started again, then the same orders and sold-out marks are there and there are still 12 items.

Manual test cases:
- **MT5.1.1 The app starts and keeps its data across a restart** (AC5.1.1, AC5.1.2, AC5.1.3)
  - **Before:** the AI has started the app with `npm install && npm start`; place an order from `/table/1` and mark the last Desserts item sold out in `/staff`; then the AI restarts the app. (Starting and restarting the app is the AI's job, because the team never runs commands by hand; the tester only uses the browser.)
  - **Steps:** 1. Open http://localhost:3000/staff and count the tables. 2. Look at table 1's card. 3. Open `/table/1` and look at the menu. 4. In `/staff`, mark the last Desserts item available again.
  - **Expected:** the app opens at http://localhost:3000 with 10 tables; table 1's order is still there; the last Desserts item still shows "Sold out"; the menu has 12 items in 4 categories.

## Dependencies

- The diner journey runs US1.1, US1.3, US1.5, US2.1; the staff journey runs US3.1, US3.2, US4.1, US4.2, US4.3.
- US1.2 and US1.6 need US3.3 (staff mark items sold out); US4.3 needs US4.2.
- A story is testable on its own once the stories it lists under "Depends on" exist: the "Before" line of each manual test sets up what it needs by hand in the browser. So US1.2, US1.6 and US4.3 are tested at the Unit that delivers the staff-side story they need, or later.
- Every manual test case starts from a clean table (its "Before" line says so) and puts back any item it marks sold out, so the cases can be run in any order.

## INVEST Notes

- **Independent:** each story delivers one observable behaviour; where a story needs another's state, its test sets it up in the browser once that story exists.
- **Negotiable:** screen layout is left to Refined Mockups.
- **Valuable:** every story names its persona and benefit.
- **Estimable and Small:** each covers one requirement group (FR1 to FR11) or part of one.
- **Testable:** every story has 3 to 6 Given/When/Then criteria and 1 or 2 manual test cases.

## Assumptions & Open Questions

- Stories are grouped by journey; the build slices come at Units Generation.
- The one-command start story is written for staff.
- No questions were asked.
- Item names and prices are not fixed until Refined Mockups, so the manual test cases refer to items by category and position (for example "the first Drinks item").
- The start and restart in MT5.1.1 are done by the AI, because the team never runs commands by hand; the tester only checks the result in the browser.
