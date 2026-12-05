# Requirements Analysis: Questions

This stage asks 5 questions, its limit: the brief's five open questions. Everything else the brief or the earlier answers leave open is decided with the recommended choice and listed under Assumptions & Open Questions in `requirements.md`.

## Q1. [Product Owner] Can a customer cancel an order, and up to which status?

A. Yes, while the order is still Pending. Once the kitchen moves it to Preparing it can no longer be cancelled. A cancelled order shows as Cancelled under "My orders" and on the kitchen board, and is left off the bill. (Recommended)
B. No: customers cannot cancel; they ask a member of staff.
C. Yes, up to and including Preparing; only a Completed order cannot be cancelled.
D. Not yet defined.
X. Other (please specify)

[Answer]: A

## Q2. [Product Owner] Can a table be closed while it has orders that are Pending or Preparing?

A. No. "Close table" stays unavailable until every order at the table is Completed or Cancelled, and the bill screen says which orders are still open. (Recommended)
B. Yes, after a warning that names the unfinished orders; they are archived as they are.
C. Yes, with no warning.
D. Not yet defined.
X. Other (please specify)

[Answer]: A

## Q3. [Product Owner] How do staff get into the staff view?

A. No protection: the staff view opens directly. The app runs only on the local machine during the workshop, so anyone with access to that machine is treated as staff. (Recommended)
B. A shared staff PIN, asked for once when the staff view opens.
C. A login with a name and password for each member of staff.
D. Not yet defined.
X. Other (please specify)

[Answer]: A

## Q4. [Product Owner] What happens when an item sells out mid-service?

A. Staff mark the item as sold out (and back again) from the staff view. Diners see it as "Sold out" on the menu and cannot add it. If it is already in a diner's cart, placing the order tells them which item sold out and takes it out of the cart, and the rest of the cart is kept. (Recommended)
B. Nothing in the app: staff tell the diner, and the order goes ahead as normal.
C. As A, and staff can also remove a sold-out item from an order already placed.
D. Not yet defined.
X. Other (please specify)

[Answer]: A

## Q5. [Product Owner] Is the bill one combined total, or listed per order?

A. Listed per order: each order with its number, items, quantities, prices and subtotal, then one combined total for the table. (Recommended)
B. One combined list: the same item ordered more than once is merged into one line, then one total.
C. One combined total only, with no item lines.
D. Not yet defined.
X. Other (please specify)

[Answer]: A
