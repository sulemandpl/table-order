# Functional Specification: U2 `u2-diner-screens`

U2 builds the diner's three screens inside U1's diner shell: **Menu** (`/table/:id`), **Cart** (`/table/:id/cart`) and **My orders** (`/table/:id/orders`). It finishes stories US1.1 to US1.6, US2.1 and US2.2 (`stories.md`). The server, the cart store, the live client, the header, the bottom tab bar, the reconnecting banner and the closed-table reset are U1's, and U2 uses them as they are (contract C6).

This is a screen-only Unit: it adds no data and no server rule. Its screen rules are in `rules.md` (BR1.1 to BR4.3), and its component design is in `frontend-components.md`.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- U2 in `unit-of-work.md` and its rows in `unit-of-work-story-map.md`.
- The acceptance criteria of US1.1 to US2.2 in `stories.md`; FR1 to FR5, FR8.2, FR10.6, FR10.7 and NFR1 to NFR6 in `requirements.md`.
- The DinerApp component in `components.md`, and contracts C1 to C4 and C6 in `contract-summary.md`.
- The refined mockups `menu.html`, `cart.html` and `my-orders.html`, `interaction-spec.md` and the project's screen design rules.

## Workflows

### W1. Browse the menu (US1.1, US1.2)

1. The shell has checked the table (BR1.7) and mounts the Menu with the table id.
2. While the stream connects, the Menu shows skeleton pills and cards.
3. On opening (without waiting for the stream), and again on the stream's first-connect reload, the Menu loads `GET /api/menu` (C1) and shows the 4 categories in order, each with its cards (BR1.1).
4. The diner presses a category pill: the list scrolls so that the category's heading sits under the pill bar, and focus goes to the heading (BR1.2).
5. As the diner scrolls, the pill of the category on screen is filled in.
6. `item.availability_changed` arrives (C4): the card's pill turns to "⊘ Sold out", or back to "+ Add", with no refresh (BR1.4).
7. On any `stream.reload` (a reconnect gap too old to replay), the Menu loads the menu again.

### W2. Add to the cart from the Menu (US1.3)

1. The diner presses "+ Add": one is added to this phone's cart for this table (BR1.5, BR2.4).
2. The card shows "✓ N in cart", the Cart tab's badge goes up (shell), and "View cart · N items · $x.xx" shows above the tab bar (BR1.6).
3. At 20 of one item, the pill is disabled and reads "20 in cart, the most per item".
4. "View cart" opens the Cart.

### W3. Review the cart (US1.3, US1.4)

1. The Cart loads the menu (as W1, step 3) to know names, prices and sold-out marks, showing skeleton lines meanwhile, then shows this phone's lines for this table (BR2.4). If the menu cannot be loaded, it says "We couldn't load the menu" with "Try again" and "Place order" is disabled (BR2.12).
2. An empty cart shows "Your cart is empty", "Add something from the menu to get started." and "Browse the menu"; "Place order" is disabled with "Add an item to place an order." (BR2.3).
3. Minus and plus change a line at once; the line amount, the item count and the total follow (BR2.1, BR2.2).
4. Minus at 1 removes the line; plus stops at 20 with "20 is the most per item".
5. A line whose item is sold out shows "Sold out" and "Not in your total", and only "Remove" (BR2.5). This also holds for a cart restored after a refresh. When every line is sold out, "Place order" is disabled with "Remove the sold-out items to place your order." (BR2.3).

### W4. Place the order (US1.5, US1.6)

1. The diner presses "Place order". It reads "Placing…" and is disabled (BR2.6).
2. The Cart sends `POST /api/tables/:id/orders` (C3) with the cart's visit, the submission key and every line.
3. The server answers:
   - **201 or 200 (a replayed key):** "Order placed" with "Order #<n>" and "The kitchen has your order. Follow its status under My orders."; the cart store's `finishSubmission(order)` empties the cart and keeps the order's visit, and "See My orders" and "Back to the menu" are offered (BR2.7). The placed panel stays until the cart gains a line.
   - **ITEM_SOLD_OUT:** "<Item> just sold out" names every sold-out item; those lines are removed and `finishSubmission()` clears only the key; nothing is placed; the rest stays (BR2.9). The diner presses "Place order" again.
   - **TABLE_CLOSED:** the Cart calls the cart store's `resetForClosedTable()`, and the shell shows "This table was closed" (BR2.10).
   - **No answer, or INTERNAL_ERROR:** "Your order wasn't placed"; the cart and its key are kept; the button reads "Try again", which resends with the same key (BR2.8).
   - **Any other refusal:** the server's own sentence under "Your order wasn't placed"; the cart is kept (BR2.11).

### W5. Follow the orders (US2.1)

1. On opening, and again on the stream's first-connect reload, My orders loads `GET /api/tables/:id/orders` (C3), with skeleton cards meanwhile, and lists the visit's orders, newest first (BR3.1), under "Everything ordered at Table <n> this visit, newest first."
2. With none, it shows "No orders yet", "Orders placed at Table <n> show up here, with their status." and "Browse the menu" (BR3.2).
3. `order.placed`, `order.status_changed` and `order.cancelled` for this table update the list within 2 seconds, with no refresh (BR3.3).
4. While the connection is down, the list keeps its last statuses and says so; on reconnect the stream replays what was missed, or sends `stream.reload` and the list loads again (BR3.6).

### W6. Cancel an order (US2.2)

1. A Pending order shows "Cancel order" (BR3.4). Preparing shows "The kitchen has started it"; Completed shows "Served"; neither has a button.
2. The diner presses "Cancel order". It reads "Cancelling…" and is disabled.
3. The screen sends `POST /api/tables/:id/orders/:number/cancel` (C3):
   - **200:** the order shows "✕ Cancelled", greyed, with no progress bar; focus goes to its heading.
   - **STATUS_CONFLICT:** "Order #<n> can't be cancelled" with "The kitchen has already started preparing it."; the order shows `details.currentStatus` with no button (BR3.5).
   - **Anything else, or no answer:** an error notice with the server's sentence, and the list loads again, so the card shows the real state (a cancel that went through shows Cancelled).

## State Machines

### Cart screen

```mermaid
stateDiagram-v2
  [*] --> Empty: no lines
  [*] --> Filled: lines
  Empty --> Filled: item added
  Filled --> Empty: last line removed
  Filled --> Placing: Place order
  Placing --> Placed: 201 or 200
  Placing --> Failed: no answer or INTERNAL_ERROR
  Placing --> Filled: ITEM_SOLD_OUT (lines removed) or other refusal
  Placing --> Closed: TABLE_CLOSED
  Failed --> Placing: Try again (same key)
  Placed --> Filled: item added
  Placed --> [*]: See My orders or Back to the menu
  Closed --> [*]: shell reset
```

Text version: an empty cart fills when an item is added; "Place order" moves a filled cart to Placing. Placing ends in Placed (the cart empties), Failed (the cart and key are kept, "Try again" goes back to Placing), Filled again (sold-out lines removed, or another refusal), or Closed (the shell resets the phone).

### Order card (diner)

```mermaid
stateDiagram-v2
  [*] --> Pending
  Pending --> Cancelling: Cancel order
  Cancelling --> Cancelled: 200
  Cancelling --> Preparing: STATUS_CONFLICT (current status)
  Cancelling --> Pending: other error (list reloaded)
  Pending --> Preparing: order.status_changed
  Pending --> Cancelled: order.cancelled
  Preparing --> Completed: order.status_changed
  Completed --> [*]
  Cancelled --> [*]
```

Text version: Pending can be cancelled from this phone (through Cancelling) or moved on by the kitchen; Preparing and Completed only follow live events; Cancelled and Completed are final.

### Menu item pill

Available → "+ Add". Available with N in the cart → "+ Add" and "✓ N in cart". 20 in the cart → disabled, "20 in cart, the most per item". Sold out → disabled "⊘ Sold out". Each changes live (BR1.4, BR1.5).

## Entity Relationships (derived)

U2 adds no entity. It reads U1's: a **Category** has many **MenuItems**; a **Table** has at most one open **Visit**; a Visit has many **Orders**; an Order has many **OrderLines**. The phone's **Cart** belongs to one table and remembers the visit it was built in.

```mermaid
erDiagram
  CATEGORY ||--o{ MENU_ITEM : lists
  TABLE ||--o| VISIT : "has open"
  VISIT ||--o{ ORDER : holds
  ORDER ||--|{ ORDER_LINE : has
  CART }o--|| TABLE : "per phone, for"
```

## Rules Summary (derived from `rules.md`)

- **Menu:** BR1.1 to BR1.7 cover the categories, the sticky pills, the 360 px layout, sold out live, "+ Add" with the 20 limit, the "View cart" bar and the table check.
- **Cart:** BR2.1 to BR2.11 cover the stepper, the total, the empty cart, the cart per phone and table, sold-out lines, "Placing…", order placed, a failed send, sold out on placing, a closed table and other refusals.
- **My orders:** BR3.1 to BR3.6 cover the list, the empty list, live updates, cancel while Pending, a lost cancel race and reconnecting.
- **Every screen:** BR4.1 to BR4.3 cover plain text, reduced motion, and keyboard use with polite announcements.

## What U2 Tests Prove

- **Component tests** (`test/u2-diner-screens/`) run each screen against a fake API and fake live events. They cover every rule above, including the refusals (ITEM_SOLD_OUT, TABLE_CLOSED, STATUS_CONFLICT, a network failure) and a name holding markup.
- **Browser tests** (`e2e/u2-diner-screens/`) run the real app:
  - browse and category scroll;
  - add up to the 20 limit;
  - a refresh keeps the cart;
  - place an order with a double press, which creates one order;
  - sold out live and on placing;
  - a status change reaching My orders;
  - cancel, and a lost cancel race;
  - a 360 px phone with no sideways scrolling.
- **Mockup match** (`e2e/u2-diner-screens/mockup-match.spec.ts`) sets up each state of `menu.html`, `cart.html` and `my-orders.html` and checks their words. Screenshots go to `test-results/mockup-match/u2-diner-screens/`.

## Assumptions & Open Questions

- The screens use the diner shell's dock slot, live events and live status, which U1 built as additions to contract C6 (`frontend-components.md`, Shell Integration).
- The Cart loads the menu itself, so it can show names, prices and sold-out marks for the lines the cart store keeps as item ids and quantities. [assumption]
- The rest of the open points are listed in `rules.md`.
