# Screen Rules: U2 `u2-diner-screens`

The rules the three diner screens follow: Menu, Cart and My orders. The server rules they rely on are U1's (`construction/u1-walking-skeleton/functional-design/rules.md`), and this Unit never changes them. The YAML block is the source of truth.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The Unit's definition in `unit-of-work.md` (U2) and its stories in `unit-of-work-story-map.md`: US1.1 to US1.6, US2.1 and US2.2, which U2 finishes.
- The stories' acceptance criteria in `stories.md`, and FR1 to FR5, FR8.2, FR10.6, FR10.7 and NFR1 to NFR6 in `requirements.md`.
- The DinerApp component and its use of Menu, Ordering and LiveUpdates in `components.md`.
- Contracts C1 (Menu), C2 (Tables), C3 (Orders), C4 (Live Events) and C6 (Screen Shell) in `contract-summary.md`.
- The refined mockups `menu.html`, `cart.html`, `my-orders.html` and `interaction-spec.md`, and the project rules for screen design.

## Rules

```yaml
rules:
  # Menu screen
  - id: BR1.1
    statement: The Menu shows the 4 categories in seed order, each under its own heading, and every item as a card with its emoji image, name, description and price.
    category: policy
    applies_to: Menu screen
    trigger: the screen opens (at once, without waiting for the stream), then every stream.reload, the stream's first-connect reload included
    logic: IF the menu loads THEN show Starters, Mains, Desserts and Drinks in that order, each item with image, name, description and "$x.xx"; WHILE it loads THEN show skeleton cards with aria-busy
    violation: IF the menu cannot be loaded THEN show the error notice "We couldn't load the menu" with "Try again", and keep the tab bar
    source: FR1.1, FR1.2
  - id: BR1.2
    statement: The category pills stay at the top while the diner scrolls; a pill scrolls to its category, and the pill of the category on screen is filled in.
    category: policy
    applies_to: CategoryPills
    trigger: a pill is pressed, or the menu is scrolled
    logic: IF a pill is pressed THEN scroll so the category heading sits just below the pill bar (smoothly, or at once under reduced motion) and move focus to that heading; the filled pill is the last category whose heading has passed under the bar, and the last category at the end of the list
    violation: none
    source: FR1.1
  - id: BR1.3
    statement: Every diner screen fits a 360 px wide phone with no sideways scrolling, and every control has a touch area of at least 44 by 44 px.
    category: constraint
    applies_to: Menu, Cart and My orders screens
    trigger: rendering at any width from 360 px
    logic: text wraps; the "+ Add" pill looks about 32 px tall but its touch area is 44 px; the stepper buttons are 44 px
    violation: a browser test at 360 px fails when the page is wider than the screen
    source: NFR3, NFR4
  - id: BR1.4
    statement: A sold-out item shows a disabled "Sold out" pill and a greyed image, and the change reaches an open menu live.
    category: policy
    applies_to: MenuItemCard
    trigger: the menu loads, or item.availability_changed arrives
    logic: IF item.soldOut THEN replace "+ Add" with the disabled "⊘ Sold out" (aria-label "<Item> is sold out") and grey the image; IF it becomes available THEN bring "+ Add" back; both without a refresh
    violation: none
    source: FR1.3, FR8.2, NFR1
  - id: BR1.5
    statement: "+ Add" adds one of the item to this phone's cart; the card then shows "✓ N in cart", and at 20 the pill is disabled with "20 in cart, the most per item".
    category: validation
    applies_to: AddPill
    trigger: "+ Add" pressed
    logic: IF the item is available AND its quantity is below 20 THEN add one and announce "<Item> added. N items in cart." politely; IF the quantity is 20 THEN disable the pill and show "20 in cart, the most per item"
    violation: the pill is disabled, so no 21st item is ever added
    source: FR2.1, FR2.2
  - id: BR1.6
    statement: While the cart has items, the Menu shows "View cart · N items · $x.xx" just above the tab bar; it is hidden when the cart is empty.
    category: calculation
    applies_to: CartSummaryBar
    trigger: any cart change, or a sold-out change
    logic: N counts every item in the cart; the amount leaves out sold-out lines (BR2.2)
    violation: none
    source: FR2.5, FR2.6
  - id: BR1.7
    statement: The diner screens show only after the shell has checked the table, so an unknown table shows "Table not found" and no menu, cart or tab bar.
    category: authorization
    applies_to: Menu, Cart and My orders screens
    trigger: opening `/table/<id>`
    logic: the shell (U1) answers TABLE_NOT_FOUND with its own screen; U2's screens are never mounted for it
    violation: none
    source: FR1.4

  # Cart screen
  - id: BR2.1
    statement: Each cart line shows the item's image, name, "$x.xx each", the line amount and a stepper; minus at 1 removes the line, and plus is disabled at 20 with "20 is the most per item".
    category: validation
    applies_to: Cart line and QuantityStepper
    trigger: minus or plus pressed
    logic: IF quantity becomes 0 THEN remove the line and move focus to the next line's stepper, or to "Browse the menu" when the cart is empty; IF quantity is 20 THEN disable plus and show the reason
    violation: none
    source: FR2.2, FR2.3
  - id: BR2.2
    statement: The total and the item count update at once on every change; sold-out lines are left out of the total.
    category: calculation
    applies_to: PlaceOrderBar
    trigger: any cart change, or a sold-out change
    logic: total = sum of priceCents × quantity over lines whose item is available; the bar reads "Total · N items" and "$x.xx"
    violation: none
    source: FR2.5, FR2.6
  - id: BR2.3
    statement: An empty cart says "Your cart is empty", offers "Browse the menu", and "Place order" is disabled with "Add an item to place an order."
    category: validation
    applies_to: Cart screen
    trigger: the cart has no lines
    logic: IF no lines THEN show the empty state and disable "Place order"; IF every line is sold out THEN disable "Place order" with "Remove the sold-out items to place your order."
    violation: none
    source: FR2.7
  - id: BR2.4
    statement: The cart belongs to this phone and this table only; it is kept across a refresh and is never shared with another phone or another table.
    category: policy
    applies_to: Cart (through U1's cart store)
    trigger: any cart change, a refresh, or opening another table
    logic: read and write only the cart store of this table id; a refresh restores the same lines and quantities; `/table/6` starts with its own cart
    violation: none
    source: FR2.4, FR2.1
  - id: BR2.5
    statement: A line whose item has sold out shows "Sold out" and "Not in your total", and offers only "Remove".
    category: policy
    applies_to: Cart line
    trigger: the menu loads, or item.availability_changed arrives, while the line is in the cart
    logic: IF the line's item is sold out THEN replace the stepper with "Remove", show "Sold out" and "Not in your total", and leave the line out of the total; IF it becomes available again THEN the stepper comes back
    violation: none
    source: FR2.6, FR8.2
  - id: BR2.6
    statement: "Place order" sends the whole cart once; while it waits it reads "Placing…" and is disabled, and a retry reuses the same submission key.
    category: constraint
    applies_to: PlaceOrderBar
    trigger: "Place order" or "Try again" pressed
    logic: take the cart store's submission key (beginSubmission keeps it until the order is placed or the cart is cleared), send visitId, key and every line; ignore presses while the request is out
    violation: a second press while "Placing…" sends nothing
    source: FR3.1, FR3.4
  - id: BR2.7
    statement: When the order is placed, the Cart shows "Order placed" and "Order #<n>", empties the cart and offers "See My orders" and "Back to the menu".
    category: policy
    applies_to: Cart screen
    trigger: the server answers with the order (201, or 200 for a replayed key)
    logic: call the cart store's finishSubmission(order), which empties the cart, clears the key and keeps the order's visit; show the placed panel until the cart gains a line again; announce "Order placed. Order #<n>." and move focus to the "Order #<n>" heading
    violation: none
    source: FR3.2
  - id: BR2.8
    statement: When the order cannot be sent or the server fails, the Cart says "Your order wasn't placed", keeps the cart, and the button reads "Try again".
    category: policy
    applies_to: Cart screen
    trigger: no answer, a network error, or INTERNAL_ERROR
    logic: keep the lines and the submission key; show the error notice above the lines, "Your order wasn't placed" with "We couldn't reach the kitchen. Your cart is kept: check your connection and try again."; "Try again" resends with the same key, so the order is never placed twice
    violation: none
    source: FR3.5, FR3.4
  - id: BR2.9
    statement: When an item sold out before the order was placed, the Cart names each sold-out item, removes those lines, places nothing, and keeps the rest.
    category: validation
    applies_to: Cart screen
    trigger: ITEM_SOLD_OUT with details.soldOutItems
    logic: show "<Item> just sold out" (every item named) with "We took it out of your cart. Nothing was placed yet: check your cart and press Place order again.", remove those lines, call finishSubmission() with no order, which clears only the key (nothing was stored under it); the next "Place order" sends the remaining lines
    violation: none
    source: FR3.3
  - id: BR2.10
    statement: A placement refused because the table was closed resets the phone, as the shell does for a closed table.
    category: policy
    applies_to: Cart screen
    trigger: TABLE_CLOSED
    logic: call the cart store's resetForClosedTable(), which empties the cart and sets the closed notice; the diner shell (U1) then shows "This table was closed" in place of the screen
    violation: none
    source: FR10.7, FR10.6
  - id: BR2.11
    statement: Any other refusal keeps the cart and shows the server's own sentence as an error notice.
    category: policy
    applies_to: Cart screen
    trigger: VALIDATION_FAILED, ITEM_NOT_FOUND or any other refusal
    logic: show the notice titled "Your order wasn't placed" with the server's message; keep the lines; finish nothing
    violation: none
    source: FR3.5

  - id: BR2.12
    statement: The Cart shows skeleton lines while it loads the menu, and when the menu cannot be loaded it says so, keeps the cart and disables "Place order".
    category: policy
    applies_to: Cart screen
    trigger: the screen opens (at once, without waiting for the stream), then every stream.reload, the stream's first-connect reload included
    logic: WHILE the menu loads THEN show skeleton lines with aria-busy; IF it fails THEN show "We couldn't load the menu" with "Try again" and disable "Place order"; the lines stay in the cart store
    violation: none
    source: FR2.5, FR3.5

  # My orders screen
  - id: BR3.1
    statement: My orders lists every order of the table's current visit, newest first, each with its number, how long ago it was placed, its lines with quantities and amounts, its subtotal and its status.
    category: policy
    applies_to: My orders screen
    trigger: the screen opens (at once, without waiting for the stream), then every stream.reload, the stream's first-connect reload included
    logic: load the table's orders; each card shows "Order #<n>", "Just now" or "<m> min ago", "q × name" with the amount, the subtotal, a status chip with its icon and word, and a 3-step progress bar (none when Cancelled)
    violation: WHILE it loads THEN show skeleton cards with aria-busy; IF the list cannot be loaded THEN show "We couldn't load your orders" with "Try again"
    source: FR4.1, FR4.2
  - id: BR3.2
    statement: With no orders this visit, My orders says "No orders yet" and offers "Browse the menu".
    category: policy
    applies_to: My orders screen
    trigger: the list is empty
    logic: IF no orders THEN show the empty state
    violation: none
    source: FR4.1
  - id: BR3.3
    statement: Orders placed from another phone at the table, status moves and cancels appear on an open My orders without a refresh.
    category: policy
    applies_to: My orders screen
    trigger: order.placed, order.status_changed or order.cancelled for this table
    logic: add or replace the order by number, keep newest first, and announce the change politely; the live client never passes the same event twice
    violation: none
    source: FR4.3, NFR1
  - id: BR3.4
    statement: Only a Pending order has "Cancel order"; pressing it reads "Cancelling…" until the server answers, then the order shows "✕ Cancelled", greyed.
    category: authorization
    applies_to: OrderCard
    trigger: "Cancel order" pressed
    logic: IF status is Pending THEN show the button; send the cancel once; on success show Cancelled with no progress bar and no button, and move focus to the order's heading; Preparing shows "The kitchen has started it" and Completed shows "Served", with no button
    violation: no button is shown for any other status; any refusal other than STATUS_CONFLICT, or no answer, shows an error notice with the server's sentence and reloads the list, so the card shows the real current state
    source: FR5.1, FR5.3
  - id: BR3.5
    statement: When the kitchen started the order first, the cancel is refused with "Order #<n> can't be cancelled" and the order shows its current status.
    category: policy
    applies_to: OrderCard
    trigger: STATUS_CONFLICT with details.currentStatus
    logic: show the info notice "Order #<n> can't be cancelled" with "The kitchen has already started preparing it."; set the order to details.currentStatus, which removes the button
    violation: none
    source: FR5.2
  - id: BR3.6
    statement: While the live connection is down, My orders keeps the last statuses it received and says so; on reconnect it catches up.
    category: policy
    applies_to: My orders screen
    trigger: the shell's live status (useShellLive) reports connected false, then true again
    logic: show "Showing the last status we received. It updates as soon as you're back online." under the header while reconnecting; the shell shows the banner and the "Reconnecting" chip; on reconnect the stream's catch-up or reload brings the list up to date
    violation: none
    source: NFR2, FR4.3

  # Every diner screen
  - id: BR4.1
    statement: Names, descriptions and messages are shown as plain text, never as markup.
    category: constraint
    applies_to: Menu, Cart and My orders screens
    trigger: rendering any text from the server
    logic: render as text only
    violation: a test with a name holding markup shows the characters as written
    source: NFR5
  - id: BR4.2
    statement: All motion stops when the device asks for reduced motion.
    category: constraint
    applies_to: Menu, Cart and My orders screens
    trigger: prefers-reduced-motion is set
    logic: no smooth scroll, no transitions, no shimmer, no press scaling
    violation: none
    source: NFR6
  - id: BR4.3
    statement: Every screen works with the keyboard alone, and its live changes are announced politely.
    category: constraint
    applies_to: Menu, Cart and My orders screens
    trigger: keyboard use, or a live change
    logic: every control is a native link or button with a visible 3 px focus ring; the order list and the cart total are polite live regions; errors use role="alert"
    violation: none
    source: NFR6
```

## Rules Summary

| ID | Rule | Source |
|---|---|---|
| BR1.1 | The Menu shows 4 categories in order, each item with image, name, description and price | FR1.1, FR1.2 |
| BR1.2 | Sticky category pills scroll to their category; the pill on screen is filled | FR1.1 |
| BR1.3 | Fits 360 px; 44 px touch areas | NFR3, NFR4 |
| BR1.4 | Sold out shows a disabled "Sold out", live | FR1.3, FR8.2 |
| BR1.5 | "+ Add" adds one; "✓ N in cart"; the 20 limit | FR2.1, FR2.2 |
| BR1.6 | "View cart · N items · $x.xx" while the cart has items | FR2.5, FR2.6 |
| BR1.7 | An unknown table never shows the diner screens | FR1.4 |
| BR2.1 | Cart line stepper; minus at 1 removes; plus stops at 20 | FR2.2, FR2.3 |
| BR2.2 | The total updates at once and leaves out sold-out lines | FR2.5, FR2.6 |
| BR2.3 | An empty cart can't be placed | FR2.7 |
| BR2.4 | The cart is per phone and per table, kept across a refresh | FR2.4 |
| BR2.5 | A sold-out line shows "Sold out" and offers only "Remove" | FR2.6 |
| BR2.6 | "Placing…" sends once; a retry reuses the key | FR3.1, FR3.4 |
| BR2.7 | "Order placed · Order #n" and the cart empties | FR3.2 |
| BR2.8 | A failed send keeps the cart; "Try again" | FR3.5 |
| BR2.9 | Sold out on placing names the items and removes them | FR3.3 |
| BR2.10 | A closed table resets the phone | FR10.7 |
| BR2.11 | Other refusals keep the cart and show the server's sentence | FR3.5 |
| BR2.12 | The Cart's loading and menu-failure states | FR2.5, FR3.5 |
| BR3.1 | My orders lists the visit's orders newest first | FR4.1, FR4.2 |
| BR3.2 | "No orders yet" | FR4.1 |
| BR3.3 | Live placed, moved and cancelled orders | FR4.3 |
| BR3.4 | "Cancel order" only while Pending | FR5.1, FR5.3 |
| BR3.5 | A lost cancel race says "Order #n can't be cancelled" | FR5.2 |
| BR3.6 | Reconnecting keeps the last statuses, then catches up | NFR2 |
| BR4.1 | Plain text only | NFR5 |
| BR4.2 | Reduced motion stops all motion | NFR6 |
| BR4.3 | Keyboard only, polite announcements | NFR6 |

## Assumptions & Open Questions

- A menu or order list that fails to load shows an error notice with "Try again", in the notice style of `interaction-spec.md`. The mockups draw no such state, so the words "We couldn't load the menu" and "We couldn't load your orders" are chosen here. [assumption]
- A cart whose lines are all sold out disables "Place order" with "Remove the sold-out items to place your order." The mockups draw no such state, so these words are chosen here. [assumption]
- The screens use the diner shell's additions to contract C6 that U1 built and tested: the dock slot just above the tab bar, the shell's live events and its live status (`client/src/shell/ShellContext.tsx`). [assumption]
- "How long ago" refreshes every 30 seconds while the screen is open. [assumption]
- "Not in your total" sits under the sold-out line's name, as `cart.html?state=soldout-line` draws it. [assumption]
