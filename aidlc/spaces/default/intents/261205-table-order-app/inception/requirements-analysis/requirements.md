# Requirements: Table Order Web App

Sources: the project brief (`ideas/table-order/IDEA.md`), the approved intent statement (`ideation/intent-capture/intent-statement.md`, success measures SM1 to SM6), the approved scope document (`ideation/scope-definition/scope-document.md`, features F1 to F3 and backlog items IB1 to IB9), and this stage's answers (Q1 to Q5 in `requirements-analysis-questions.md`). Each requirement names its source.

## Intent Analysis

- **Goal:** remove the diner's wait to order and the guesswork about where an order is, and give staff one live view of every table, from the moment a diner sits down until the table is reset for the next diner (intent statement, Problem Statement).
- **Type:** a new application (greenfield), one responsive web app with two views: the customer view at `/table/:id` and the staff view at `/staff` (brief).
- **Scope:** three Must Have features, all in the first version: F1 order from the table, F2 live kitchen board, F3 bill and close table (scope document).
- **Complexity:** standard. The hard parts are the live updates between devices (2 seconds) and the order lifecycle rules (cancel, sold out, close).
- **Success:** the six success measures SM1 to SM6 of the intent statement. They prove the product works; they do not measure restaurant outcomes such as waiting time (intent statement, accepted assumption).

## Functional Requirements

Every requirement below is Must Have (scope document). Pass and fail criteria are written as "Pass when".

### F1. Order from the table (diners)

**FR1. Browse the menu** (brief Feature 1; IB1; SM5)
- **FR1.1** The customer view at `/table/:id` shows the menu grouped by category (Starters, Mains, Desserts, Drinks), and each item shows its name, price, description and image. Pass when every seeded item appears once, under its own category, with all four fields.
- **FR1.2** The menu offers one navigation control per category; choosing it brings that category into view. Pass when choosing each of the four categories shows that category's first item.
- **FR1.3** An item marked sold out shows the words "Sold out" and cannot be added to the cart (Q4). Pass when the item's add control is disabled and "Sold out" is visible.
- **FR1.4** A table id that does not exist (not one of the seeded tables, or not a whole number) shows a "Table not found" message instead of the menu, and nothing can be ordered. Pass when `/table/99` and `/table/abc` show that message.

**FR2. Cart** (brief Feature 1; IB2; SM3)
- **FR2.1** The diner can add an item, remove it, and change its quantity. Pass when each action changes the cart line straight away.
- **FR2.2** A cart line holds 1 to 20 of an item; the quantity cannot go below 1 (the line is removed instead) or above 20 (the increase control is disabled at 20). Pass at 1, at 20 and when trying 21.
- **FR2.3** The cart shows a live total: the sum of each line's price times quantity, updated on every change. Pass when the total matches the lines after each add, remove and quantity change.
- **FR2.4** The cart survives a page refresh on the same device and table. Pass when a cart with 2 lines shows the same 2 lines and total after a refresh.
- **FR2.5** Each device keeps its own cart; two phones at the same table do not share a cart. Pass when adding on one device leaves the other device's cart unchanged.
- **FR2.7** A cart line whose item has sold out since it was added (for example a cart restored after a refresh) is flagged "Sold out", left out of the total, and can only be removed (review finding R-04). Pass when such a line shows "Sold out" and the total excludes it.
- **FR2.6** An empty cart says it is empty and offers a way back to the menu; "Place order" is unavailable. Pass when the empty cart shows that message and no active "Place order".

**FR3. Place an order** (brief Feature 1; IB3; SM1)
- **FR3.1** Placing the order sends the whole cart as one order, empties the cart and shows the order's number. Pass when the number is shown and the cart is empty afterwards.
- **FR3.2** Order numbers are unique across the restaurant and increase by one per order. Pass when two orders from different tables get different numbers.
- **FR3.3** If an item in the cart sold out before the order is placed, placing it tells the diner which item sold out, takes that item out of the cart, keeps the rest of the cart, and places nothing until the diner places again (Q4). Pass when the message names the item and the remaining lines are kept.
- **FR3.4** Pressing "Place order" twice, or a retry after a dropped connection, creates exactly one order: each placement carries a key that stays the same for that cart submission, and a repeat of the same key returns the order already created. Pass when a double press produces one order on the board, and when the same submission repeated after a simulated dropped response returns the same order number with one order on the board.
- **FR3.5** If the order cannot be sent (the server cannot be reached), the diner sees that it was not placed and the cart is kept for a retry. Pass when the cart is unchanged after a failed attempt.

**FR4. "My orders"** (brief Feature 1; IB4; SM2)
- **FR4.1** "My orders" lists the whole table's orders for the current visit, newest first, each with its number, items, quantities and status. Pass when an order placed from a second device at the same table also appears.
- **FR4.2** When staff change an order's status, the diner's "My orders" shows the new status within 2 seconds, without a refresh (SM2). Pass when the status word changes within 2 seconds of the staff action.
- **FR4.3** With no orders yet, "My orders" says so and points the diner to the menu. Pass when a fresh table shows that message.

**FR5. Cancel an order** (Q1)
- **FR5.1** The diner can cancel an order while it is Pending. Pass when a Pending order shows a cancel control and becomes Cancelled when it is used.
- **FR5.2** Once an order is Preparing or Completed, it cannot be cancelled. Pass when the cancel control is gone for those orders, and a cancel that arrives after the kitchen moved the order to Preparing is refused with a message.
- **FR5.3** A cancelled order shows as Cancelled under "My orders" and on the kitchen board, and is left off the bill. Pass when all three hold.

### F2. Live kitchen board (staff)

**FR6. Kitchen board** (brief Feature 2; IB5; SM1)
- **FR6.1** The staff view at `/staff` shows a grid of table cards, one per seeded table, each listing that table's current orders with number, items, quantities and status. Pass when all 10 tables appear.
- **FR6.2** A new order appears on its table's card within 2 seconds of being placed, highlighted as new, and stays highlighted until a member of staff moves the order to Preparing (or the diner cancels it) (SM1). Pass when the order appears within 2 seconds with the highlight, and the highlight goes once it is Preparing.
- **FR6.3** A table with no orders in the current visit shows as free. Pass when an unused table's card says so.

**FR7. Change an order's status** (brief Feature 2; IB6; SM2)
- **FR7.1** Staff move an order forward one step at a time: Pending to Preparing, Preparing to Completed. Pass when each step shows on the board.
- **FR7.2** Statuses never move backwards or skip a step, and a Cancelled or Completed order cannot change. Pass when no control offers a backward or skipped move, and such a request is refused.
- **FR7.3** If two staff screens change the same order at once, the first change wins and the second is refused with a message; both screens then show the same status. Pass when both screens agree within 2 seconds.

**FR8. Mark an item sold out** (Q4)
- **FR8.1** Staff mark a menu item as sold out, and back again, from the staff view. Pass when the item's state changes from the staff view.
- **FR8.2** Diners' menus show the change within 2 seconds without a refresh. Pass when an open menu shows "Sold out" within 2 seconds.

### F3. Bill and close table (staff)

**FR9. Table bill** (brief Feature 3; IB7; Q5)
- **FR9.1** Staff open a table to see its bill for the current visit, listed per order: each order's number, items, quantities, prices and subtotal, then one combined total for the table. Pass when the total equals the sum of the order subtotals.
- **FR9.2** Cancelled orders are left off the bill and its total (Q1). Pass when a cancelled order does not appear on the bill.
- **FR9.3** The bill screen says which orders are still open (Pending or Preparing). Pass when each open order is named.

**FR10. Close table** (brief Feature 3; IB8; SM4; Q2)
- **FR10.1** "Close table" archives the visit (its orders and bill) and resets the table for the next diner. Pass when the table's card shows as free and its bill is empty afterwards.
- **FR10.2** "Close table" stays unavailable until every order at the table is Completed or Cancelled (Q2). Pass when the control is disabled with an open order, and a close request is refused.
- **FR10.3** "Close table" is unavailable when the table has no orders. Pass when an unused table cannot be closed.
- **FR10.4** After a table is closed, its customer view shows an empty cart and no orders, ready for the next diner (intent statement, accepted assumption; scope document). Pass when `/table/<id>` opened after the close shows an empty cart and an empty "My orders".
- **FR10.5** Closing asks for confirmation that names the table. Pass when cancelling the confirmation leaves the table open.
- **FR10.6** The close reaches devices already open at that table live: within 2 seconds every open customer view for the table empties its cart, clears "My orders" and shows "This table was closed"; a device that was offline does the same when it reconnects (review finding R-01, decided by the team as option A). Pass when a phone left open on `/table/<id>` with items in its cart shows "This table was closed", an empty cart and no orders within 2 seconds of the close.
- **FR10.7** A close and a new order from the same table are resolved one after the other, never both half-applied: if an order arrives before the close takes effect, the close is refused with a message naming the new open order; if it arrives after, the order is refused and the device shows the closed-table state of FR10.6 (review finding R-01). Pass when an order placed at the same moment as the close is either on the still-open table with the close refused, or refused with the table closed; never archived unseen.

### Whole app

**FR11. Start and seed** (brief Tech & data; IB9; SM6)
- **FR11.1** One command, `npm install && npm start`, starts everything, and the app opens at http://localhost:3000. Pass on a clean checkout.
- **FR11.2** On first start the app has 10 tables, 4 categories and 12 menu items. Pass when the menu and the board show them.
- **FR11.3** Starting again keeps the orders already placed and every sold-out mark, and does not duplicate or re-apply the seed (review finding R-03). Pass when a restart shows the same orders, the same sold-out items and still 12 items.

## Non-Functional Requirements

- **NFR1. Live update time.** A new order reaches the staff board, and a status, cancel, sold-out or close change reaches every open screen it affects, within 2 seconds on the local machine (SM1, SM2; brief). Pass when measured in the browser tests.
- **NFR2. Reconnection.** A screen that loses its live connection reconnects by itself and catches up with what it missed, with no refresh. Pass when a screen that was disconnected for 5 seconds shows the current state within 2 seconds of reconnecting.
- **NFR3. Responsive layout.** Diner screens work at 360 px wide and up; staff screens at 1024 px wide and up, with no horizontal scrolling (brief: one responsive web app). Pass at those widths.
- **NFR4. Durability.** An order the diner was told was placed is never lost: it survives a server restart. Pass when an order placed before a restart is still there after it.
- **NFR5. Input safety.** The server checks every input it receives (table id, item id, quantity, status change) and refuses invalid ones with a clear message, whatever the screens allow; text from the menu is always shown as text, never run as markup. Pass when invalid requests are refused and the screens are unchanged.
- **NFR6. Accessibility.** Every function works with the keyboard alone; the screens meet WCAG 2.1 AA contrast; status is shown with words or icons, never by colour alone; touch targets are at least 44 px. Pass with a keyboard-only test of the whole journey.
- **NFR7. Design match.** The five screens (Menu, Cart, My Orders, Kitchen Board, Table Bill) match their refined mockups (SM5; brief Design). Pass when each screen shows its mockup's headings, labels, buttons, messages and status words.
- **NFR8. Verification.** `npm test && npm run test:e2e` runs every unit, integration and browser test and exits 0 only when all pass. Pass when the command exits 0 on the finished app.
- **NFR9. Response time.** Every screen shows its content within 1 second on the local machine with the seeded data. Pass when measured in the browser tests.

## Constraints

- **Technology (brief):** a React single-page app, a Node.js and Express server, SQLite storage and Server-Sent Events for live updates.
- **Running (brief, intent statement):** locally only, started by `npm install && npm start`, at http://localhost:3000.
- **Design (brief):** high-fidelity mockups as standalone HTML files, with an index linking all five screens; the built app matches them.
- **Time (scope document):** the whole app is built, tested and signed off within the workshop session of about 5 hours.
- **Seed (brief):** 10 tables, 4 categories, 12 menu items.

## Out of Scope

From the brief and the intent statement: payments, QR code generation (opening `/table/:id` stands in for a scan), multi-language, menu management (adding, editing or pricing items), past-visit history, notifications, cloud deployment. Also out of scope, from this stage's answers: staff accounts or a PIN (Q3), removing an item from an order already placed (Q4), tax and service charges.

## Assumptions & Open Questions

Each takes the recommended choice; the team accepts the list at the gate or turns an item back into a question.

1. A status change reaches the diner within 2 seconds. (Confirms the intent statement's SM2 assumption; see FR4.2.)
2. Each device keeps its own cart, and "My orders" shows the whole table's orders for the visit. (FR2.5, FR4.1.)
3. Order numbers are unique across the restaurant. (FR3.2.)
4. A cart line holds 1 to 20 of an item. (FR2.2.)
5. A new order stays highlighted until it moves to Preparing. (FR6.2.)
6. Statuses only move forward, one step at a time. (FR7.1, FR7.2.)
7. A sold-out mark is not menu management. (FR8; menu management stays out of scope.)
8. Prices use one currency, with no tax or service charge. The currency is chosen at Refined Mockups.
9. Archived visits are stored but shown nowhere. (FR10.1; past-visit history stays out of scope.)
10. "Close table" is unavailable when a table has no orders. (FR10.3.)
11. Status is shown with words or icons, never by colour alone. (NFR6.)
12. The corner-case requirements are recommended defaults: the unknown table id (FR1.4), the empty cart (FR2.6), the double press (FR3.4), the failed send (FR3.5), the empty "My orders" (FR4.3), the late cancel (FR5.2), two staff screens at once (FR7.3), the free table (FR6.3), the close confirmation (FR10.5), the restart (FR11.3) and reconnection (NFR2).

Staff access: per Q3 the staff view has no protection, because the app runs only on the local machine. This is a deliberate, accepted security choice for the workshop, not an oversight. The accepted risk is that every staff action (changing an order's status, marking an item sold out, closing a table) can be called by anyone who can reach the app, including from a diner's device. A diner's cancel is still limited to Pending orders that belong to the table in that diner's own page address (`/table/:id`); a cancel for another table's order is refused (review finding R-02).
