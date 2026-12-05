# Interaction Specification

How each screen of the Table Order app behaves: the flows, the live updates, the components and the exact text the app must show. It goes with `mockups.md` and the HTML in `mockups/`. Requirements come from `requirements.md` (`inception/requirements-analysis/`); stories from `stories.md` (`inception/user-stories/`).

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Look and feel, warm and calm, with status always as a word and an icon. [Q1]
- Prices in US dollars. [Q2]
- Sold-out marking in a "Menu availability" panel on the Kitchen Board. [Q3]

## Navigation

| From | Action | To |
|---|---|---|
| Any diner screen | Tab bar: Menu / Cart / My orders | `/table/:id`, `/table/:id/cart`, `/table/:id/orders` |
| Menu | "View cart" bar | Cart |
| Cart (empty) | "Browse the menu" | Menu |
| Cart (placed) | "See My orders" / "Back to the menu" | My orders / Menu |
| My orders (empty or closed) | "Browse the menu" / "Start a new order" | Menu |
| Kitchen board | "Open bill" on a table card | `/staff/tables/:id` |
| Kitchen board | "Menu availability" | Opens the side panel beside the board, which stays live |
| Table bill | "← Kitchen board", or a confirmed "Close table" | `/staff` |

Every screen is reachable in at most 2 steps. Browser back works between tabs and between the board and a bill, because each has its own address.

## User Flows

```
Flow: Order from the table
Persona: P1 Dana the Diner
Trigger: Dana opens /table/5
Steps:
  1. Menu -> taps a category pill -> the menu scrolls smoothly to that category and the pill fills in
  2. Menu -> taps "+ Add" on an item -> the Cart badge and "View cart" bar update; "✓ 1 in cart" shows by the price
  3. Menu -> taps "View cart" -> Cart shows the lines and the live total
  4. Cart -> uses − / + -> the line amount and the total update at once; − at 1 removes the line
  5. Cart -> taps "Place order" -> the button shows "Placing…" and is disabled -> "Order placed · Order #15"; the cart empties
Success outcome: Dana sees her order number and can follow it under My orders
Error paths:
  - The server cannot be reached -> "Your order wasn't placed" -> the cart is kept; "Try again" resends with the same key, so it is never placed twice
  - An item sold out -> "<Item> just sold out" -> the line is removed and nothing is placed; Dana presses "Place order" again
  - Unknown table id -> "Table not found" -> no menu, cart or tabs
```

```
Flow: Follow and cancel an order
Persona: P1 Dana the Diner
Trigger: Dana opens My orders
Steps:
  1. My orders -> sees every order of the table this visit, newest first, each with a status chip
  2. Staff move an order on -> its chip and progress bar change within 2 seconds, with no refresh
  3. A Pending order -> taps "Cancel order" -> the order shows "✕ Cancelled" here and on the board
Success outcome: Dana always knows where each order is
Error paths:
  - The kitchen started the order first -> "Order #16 can't be cancelled" -> the order shows Preparing with no cancel button
  - The connection drops -> "Reconnecting…" banner -> on reconnect the list catches up within 2 seconds
  - Staff close the table -> "This table was closed" -> the cart and orders are cleared
```

```
Flow: Run the kitchen
Persona: P2 Sam the Staff Member
Trigger: Sam opens /staff
Steps:
  1. Kitchen board -> sees 10 table cards; free tables say "Free"
  2. A diner orders -> within 2 seconds the order appears on its table card with "★ New", a terracotta ring and a short glow
  3. Sam taps "Start preparing →" -> the order becomes Preparing and the highlight goes
  4. Sam taps "Mark completed ✓" -> the order becomes Completed and compact
  5. Sam opens "Menu availability" -> switches an item to Sold out -> diners' menus show "Sold out" within 2 seconds
Success outcome: every order moves Pending -> Preparing -> Completed with one tap each
Error paths:
  - Another staff screen moved the same order first -> toast "Order #16 was already moved" -> the board shows the current status
  - The connection drops -> "Reconnecting…" banner and chip -> on reconnect the board catches up within 2 seconds
```

```
Flow: Bill and close a table
Persona: P2 Sam the Staff Member
Trigger: Sam taps "Open bill" on a table card
Steps:
  1. Table bill -> sees each order with its lines and subtotal, then the table total
  2. Every order is Completed or Cancelled -> "Close table" is active -> Sam taps it
  3. The dialog "Close Table 2?" -> Sam taps "Close table" -> back to the board, where the table shows Free
Success outcome: the visit is archived; the diners' phones at that table reset within 2 seconds
Error paths:
  - An order is still open -> "Close table" is disabled; the "Still open" box names each open order
  - A new order arrives at the moment of closing -> "Table 2 wasn't closed" names the new order; the table stays open
  - Sam taps "Cancel" in the dialog -> the table stays open
  - No orders -> "Close table" is disabled: "There is nothing to close"
```

## Live Updates

| Event | Diner screens | Staff screens | Within |
|---|---|---|---|
| Order placed | The table's other phones: the order appears in My orders | It appears on its table card, highlighted New; the count chips update | 2 s (NFR1) |
| Status changed | The chip, progress bar and cancel button change | Every board shows the new status; the New highlight goes | 2 s |
| Order cancelled | The order shows Cancelled | The ticket greys out and is struck through | 2 s |
| Item sold out / available | The Menu card swaps "+ Add" for "⊘ Sold out" and back; a cart line of that item is flagged | The switch and its word change on every open panel | 2 s |
| Table closed | "This table was closed"; the cart and My orders empty | The card shows Free | 2 s |
| Connection lost / back | On Menu, Cart and My orders: the amber banner "Reconnecting… live updates will catch up." and a "⟳ Reconnecting" chip on My orders; on reconnect, a catch-up (including a table closed meanwhile), then the banner goes | The same banner, plus a "⟳ Reconnecting" chip in place of "● Live" | catch-up 2 s (NFR2) |

Live changes are announced politely to screen readers (`aria-live="polite"` on the order lists and the board). Messages that need action use `role="alert"`.

## Components

### BottomTabBar

| Field | Value |
|---|---|
| Component | BottomTabBar |
| Description | The diner's main navigation, fixed at the bottom of every diner screen |
| Category | navigation |

| State | Description | Trigger |
|---|---|---|
| default | Three tabs, Menu, Cart and My orders, each an icon over a word | page load |
| current | The current tab has a terracotta word on a soft terracotta background (`aria-current="page"`) | route matches |
| badge | Cart shows the number of items, for example 4 | the cart has items |
| hover / focus | Colour shift / 3 px focus ring | mouse / Tab |

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| tableId | number | yes | — | Builds the three links |
| current | 'menu' \| 'cart' \| 'orders' | yes | — | The highlighted tab |
| cartCount | number | no | 0 | The badge; hidden at 0 |

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Full width, frosted, fixed at the bottom; 52 px tall tabs |
| tablet / desktop | The diner view keeps a phone-width column (max 480 px) centred |

| Requirement | Implementation |
|---|---|
| ARIA role | `<nav aria-label="Diner">` with links |
| Keyboard interaction | Tab to each link, Enter to follow |
| Label / aria-label | The visible word; the badge adds hidden text ", 4 items" |
| Contrast ratio | Current tab #9C4522 on #F8E9E1 (5.4:1); others #6B625A on frosted off-white (5.5:1) |
| Screen reader | "Cart, 4 items, link"; the current tab is read as current page |
| Focus management | Not applicable |

### CategoryPills

| Field | Value |
|---|---|
| Component | CategoryPills |
| Description | The sticky bar of the four menu categories that scrolls the menu to a category |
| Category | navigation |

| State | Description | Trigger |
|---|---|---|
| default | Starters, Mains, Desserts, Drinks as white pills | page load |
| active | The pill of the category on screen is filled terracotta (`aria-current="true"`) | scroll position |
| hover / focus | Darker border / focus ring | mouse / Tab |
| loading | Four skeleton pills | menu loading |

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| categories | {id, name}[] | yes | — | In seed order |
| activeId | string | yes | first | The category on screen |
| onSelect | (id) => void | yes | — | Scrolls to the category |

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | All four fit at 360 px (12 px padding, 6 px gaps); the bar stays at the top under the header |
| tablet / desktop | Same, inside the phone-width column |

| Requirement | Implementation |
|---|---|
| ARIA role | `<nav aria-label="Menu categories">` with in-page links |
| Keyboard interaction | Tab to a pill, Enter to scroll; focus moves to the category heading |
| Label / aria-label | The visible category name |
| Contrast ratio | White on #B4532A (5.0:1); #2B2622 on white (14:1) |
| Screen reader | "Desserts, link, current" for the active pill |
| Focus management | After Enter, focus goes to the category's `h2` (tabindex -1) |

Scrolling is smooth (`behavior: 'smooth'`) unless reduced motion is asked for; then it jumps. The active pill comes from the scroll position, and the last category becomes active at the end of the list.

### MenuItemCard and AddPill

| Field | Value |
|---|---|
| Component | MenuItemCard (with AddPill) |
| Description | One menu item: image, name, description, price, and the "+ Add" pill |
| Category | display / input |

| State | Description | Trigger |
|---|---|---|
| default | The emoji tile on the left; the name, description and price; "+ Add" at the far right of the price row | page load |
| in cart | "✓ N in cart" next to the price; "+ Add" stays | the cart holds the item |
| hover / press | Card shadow deepens / the pill scales to 0.95 | mouse / tap |
| sold out | The image is greyed and the pill becomes a disabled "⊘ Sold out" in red on pale red | item sold out (live) |
| disabled at 20 | "+ Add" disabled, with "20 in cart, the most per item" in place of "✓ N in cart" (linked by `aria-describedby`) | quantity 20 |

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| item | {id, name, description, priceCents, image, soldOut} | yes | — | `image` holds the emoji |
| inCart | number | no | 0 | Shows "✓ N in cart" |
| onAdd | (id) => void | yes | — | Adds one |

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | 72 px image, text wraps; nothing scrolls sideways at 360 px |
| tablet / desktop | Same card in the phone-width column |

| Requirement | Implementation |
|---|---|
| ARIA role | `<article>` with an `h3`; a native `<button>` for the pill |
| Keyboard interaction | Tab to "+ Add", Enter or Space adds one |
| Label / aria-label | "Add Crispy Calamari"; sold out: "Mushroom Risotto is sold out" |
| Contrast ratio | White on #B4532A (5.0:1); #A3302A on #FBE9E7 (5.9:1) |
| Screen reader | After adding, the polite live region says "Crispy Calamari added. 5 items in cart." |
| Focus management | Focus stays on the pill |

The pill looks 32 px tall. An invisible `::before` extends its touch area to 44 px.

### QuantityStepper

| Field | Value |
|---|---|
| Component | QuantityStepper |
| Description | − and + around a cart line's quantity |
| Category | input |

| State | Description | Trigger |
|---|---|---|
| default | 44 px round − and + buttons, the quantity between them | line shown |
| at 20 | + disabled, with "20 is the most per item" under the name | quantity 20 |
| at 1 | − removes the line | quantity 1 |
| sold-out line | The stepper is replaced by a "Remove" button | item sold out |

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| quantity | number | yes | — | 1 to 20 |
| onChange | (q) => void | yes | — | 0 removes the line |
| itemName | string | yes | — | For the labels |

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Sits under the item name, so the name never gets squeezed at 360 px |
| tablet / desktop | Same |

| Requirement | Implementation |
|---|---|
| ARIA role | `role="group"` with native buttons and an `<output>` |
| Keyboard interaction | Tab to − and +, Enter or Space to change |
| Label / aria-label | "One less Fresh Lemonade" / "One more Fresh Lemonade" |
| Contrast ratio | #2B2622 on #F4EFE8 (12:1); the disabled + is decorative and has a text reason |
| Screen reader | The quantity and total are announced politely |
| Focus management | When a line is removed, focus moves to the next line's stepper, or to "Browse the menu" when the cart is empty |

### PlaceOrderBar and CartSummaryBar

| Field | Value |
|---|---|
| Component | PlaceOrderBar (Cart) / CartSummaryBar (Menu) |
| Description | The total and the main action, just above the tab bar |
| Category | input |

| State | Description | Trigger |
|---|---|---|
| default | "Total · N items $xx.xx" and "Place order" / "View cart · N items · $xx.xx" | items in the cart |
| empty | "Place order" disabled, with "Add an item to place an order."; the Menu's summary bar is hidden | empty cart |
| loading | "Placing…", disabled, so a double press sends one request | request sent |
| error | The button reads "Try again"; the alert sits above the lines | send failed |

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| count | number | yes | — | Items in the cart |
| totalCents | number | yes | — | Sold-out lines excluded |
| status | 'idle' \| 'placing' \| 'failed' | no | 'idle' | Button text and state |
| onPlace | () => void | yes | — | Sends the order with its idempotency key |

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Full width minus 12 px, frosted, 52 px button |
| tablet / desktop | Same, in the phone-width column |

| Requirement | Implementation |
|---|---|
| ARIA role | A native `<button>`; the total is in a polite live region |
| Keyboard interaction | Enter or Space |
| Label / aria-label | The visible text |
| Contrast ratio | White on #B4532A (5.0:1); disabled #6B625A on #E9E4DD (4.7:1) |
| Screen reader | "Order placed. Order #15." is announced |
| Focus management | After placing, focus goes to the "Order #15" heading |

### StatusChip

| Field | Value |
|---|---|
| Component | StatusChip |
| Description | An order status, always as an icon plus a word |
| Category | feedback |

| State | Description | Trigger |
|---|---|---|
| Pending | ⏳ Pending, amber #8A5300 on #FDF1DC | status |
| Preparing | 🍳 Preparing, blue #1F5FAD on #E3EEFB | status |
| Completed | ✓ Completed, green #1E7A43 on #E2F3E8 | status |
| Cancelled | ✕ Cancelled, grey #5E5953 on #EEECEA | status |
| New | ★ New, white on terracotta (staff only) | order not yet started |
| Free | ○ Free (staff only) | table without orders |

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| status | 'Pending' \| 'Preparing' \| 'Completed' \| 'Cancelled' | yes | — | The word shown |
| suffix | string | no | — | For example "still open" on the bill |

| Breakpoint | Behaviour |
|---|---|
| all | Never wraps (`white-space: nowrap`) |

| Requirement | Implementation |
|---|---|
| ARIA role | Text; the icon is `aria-hidden` |
| Keyboard interaction | Not focusable |
| Label / aria-label | The word |
| Contrast ratio | Each pair is at least 4.5:1 (see `accessibility-checklist.md`) |
| Screen reader | Reads the word; changes are announced through the list's live region |
| Focus management | Not applicable |

The colour changes with a 0.25 s transition, which stops under reduced motion.

### OrderCard (diner)

| Field | Value |
|---|---|
| Component | OrderCard |
| Description | One order in My orders |
| Category | display |

| State | Description | Trigger |
|---|---|---|
| Pending | Chip, progress 1/3, and "Cancel order" | status |
| Preparing | Chip, progress 2/3, "The kitchen has started it" | status |
| Completed | Chip, progress 3/3, "Served" | status |
| Cancelled | Greyed, with no progress bar and no button | status |
| cancelling | "Cancel order" shows "Cancelling…", disabled | request sent |

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| order | {number, placedAt, status, lines[]} | yes | — | Lines carry name, quantity, amount |
| onCancel | (number) => void | no | — | Only for Pending |

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Full width card |
| tablet / desktop | Same, in the phone-width column |

| Requirement | Implementation |
|---|---|
| ARIA role | `<article aria-labelledby>` the "Order #16" heading |
| Keyboard interaction | Tab to "Cancel order", Enter |
| Label / aria-label | "Cancel order #16" |
| Contrast ratio | #A3302A on white (6.9:1) |
| Screen reader | Status changes announced politely |
| Focus management | After a cancel, focus moves to the order's heading |

### TableCard and OrderTicket (staff)

| Field | Value |
|---|---|
| Component | TableCard with OrderTicket |
| Description | One table on the Kitchen board, with a ticket per order |
| Category | display / input |

| State | Description | Trigger |
|---|---|---|
| free | Pale card with an inset border, "○ Free", "No orders this visit." | no orders this visit |
| occupied | Running total, tickets, "Open bill" | orders this visit |
| has new | A terracotta ring on the card; the ticket has "★ New" and glows twice | a Pending order nobody has started |
| ticket Pending | "Start preparing →" (blue) | status |
| ticket Preparing | "Mark completed ✓" (green) | status |
| ticket Completed / Cancelled | Compact, no control; Cancelled is struck through | status |
| moving | The button shows "Moving…", disabled | request sent |

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| table | {id, orders[], totalCents} | yes | — | Orders newest first |
| onMove | (orderNumber, toStatus) => void | yes | — | Sends the next status only |

| Breakpoint | Behaviour |
|---|---|
| 1024px | 4 cards per row, no sideways scrolling |
| wider | More columns (`auto-fill, minmax(228px, 1fr)`), max 1400 px wide |

| Requirement | Implementation |
|---|---|
| ARIA role | `<article aria-labelledby>` "Table 5"; the board is a polite live region |
| Keyboard interaction | Tab through the move buttons and "Open bill" in reading order |
| Label / aria-label | "Start preparing order #16", "Mark order #14 completed" |
| Contrast ratio | White on #1F5FAD (6.4:1) and on #1E7A43 (5.4:1) |
| Screen reader | "New order #16 at Table 5" is announced when it arrives |
| Focus management | After a move, focus stays on the ticket's next control or its heading |

The board never offers a backward or skipped move.

### MenuAvailabilityPanel

| Field | Value |
|---|---|
| Component | MenuAvailabilityPanel |
| Description | A side panel on the Kitchen board with a Sold out switch per item |
| Category | input |

| State | Description | Trigger |
|---|---|---|
| closed | Only the "Menu availability" header button shows | default |
| open | A 400 px panel on the right, beside the board, which is not dimmed and stays live: new orders still appear and stay highlighted, and the count chips stay in the header | button |
| item available | "Available" in green, switch off | soldOut false |
| item sold out | "⊘ Sold out" in red, switch on (red track) | soldOut true |
| saving | The state word reads "Saving…" and the switch is disabled until the server confirms | request sent |

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| items | {id, name, image, category, soldOut}[] | yes | — | All 12 |
| onToggle | (id, soldOut) => void | yes | — | Saves at once; no Save button |

| Breakpoint | Behaviour |
|---|---|
| 1024px and up | 400 px wide, full height, the list scrolls |

| Requirement | Implementation |
|---|---|
| ARIA role | A labelled `role="region"` (not modal); each switch is `<input type="checkbox" role="switch">` |
| Keyboard interaction | Tab between switches, Space toggles, Escape closes |
| Label / aria-label | "Mushroom Risotto sold out" |
| Contrast ratio | #1E7A43 and #A3302A on white (both above 4.5:1) |
| Screen reader | "Mushroom Risotto sold out, switch, on" |
| Focus management | Opening moves focus to the panel's heading; Tab can leave it for the board; Escape or ✕ closes it and returns focus to "Menu availability" |

### ConfirmDialog

| Field | Value |
|---|---|
| Component | ConfirmDialog |
| Description | Confirms closing a table, naming it |
| Category | feedback |

| State | Description | Trigger |
|---|---|---|
| open | "Close Table 2?", the consequence, "Cancel" and "Close table" | "Close table" pressed |
| closing | "Close table" shows "Closing…", disabled | confirmed |
| refused | The dialog closes; the alert "Table 2 wasn't closed" names the new order | server refused |

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| tableId | number | yes | — | Named in the title |
| totalCents | number | yes | — | Named in the text |
| onConfirm / onCancel | () => void | yes | — | |

| Breakpoint | Behaviour |
|---|---|
| all | Centred, max 420 px wide |

| Requirement | Implementation |
|---|---|
| ARIA role | `role="alertdialog" aria-modal="true"` with `aria-labelledby` and `aria-describedby` |
| Keyboard interaction | Focus starts on "Cancel"; Escape cancels; focus is trapped inside |
| Label / aria-label | The title |
| Contrast ratio | As the buttons |
| Screen reader | The title and text are read on open |
| Focus management | Cancel returns focus to "Close table"; a successful close moves to the board |

### Notice, Banner and Toast

| Field | Value |
|---|---|
| Component | Notice / ReconnectBanner / Toast |
| Description | Error, info and success messages, always an icon, a bold title and a plain sentence |
| Category | feedback |

| State | Description | Trigger |
|---|---|---|
| error | Red left edge, for example "Your order wasn't placed" | refused or failed request |
| info | Blue left edge, for example "Order #16 can't be cancelled" | a race lost |
| success | Green left edge | "Every order is finished." |
| reconnecting | An amber full-width banner, "⟳ Reconnecting…" | the live connection is down |
| toast | Bottom-right on staff screens, for 6 s or until dismissed | a race lost on the board |

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| kind | 'error' \| 'info' \| 'success' | yes | — | |
| title | string | yes | — | |
| text | string | yes | — | Says what happened and what to do |

| Breakpoint | Behaviour |
|---|---|
| all | Full width in the content column; the toast is max 380 px |

| Requirement | Implementation |
|---|---|
| ARIA role | `role="alert"` for errors and races; `role="status"` for the banner |
| Keyboard interaction | Not focusable; the toast has no controls |
| Label / aria-label | Title and text |
| Contrast ratio | #2B2622 and #6B625A on white |
| Screen reader | Read as soon as it appears |
| Focus management | Unchanged |

### EmptyState and Skeleton

The empty state is a round soft-terracotta icon, a heading, one sentence, and at most one button. The skeleton is grey shapes shaped like the content, with a shimmer that stops under reduced motion. While loading, the region is marked `aria-busy="true"` with a hidden "Loading the menu…" status.

## Text the App Must Match

The mockup-match specs check these words on each screen. Names, prices and numbers come from the state being tested.

| Screen | Headings | Buttons and labels | Messages and status words |
|---|---|---|---|
| Menu | "Menu"; Starters, Mains, Desserts, Drinks | "+ Add", "View cart", "Table <n>", tabs "Menu", "Cart", "My orders" | "Sold out", "✓ N in cart", "20 in cart, the most per item", "Table not found", "Reconnecting… live updates will catch up." |
| Cart | "Your cart" | "Place order", "Placing…", "Remove", "Try again", "Browse the menu", "See My orders", "Back to the menu" | "Total", "Your cart is empty", "Add an item to place an order.", "20 is the most per item", "Sold out", "Not in your total", "<Item> just sold out", "Your order wasn't placed", "Order placed", "Order #<n>" |
| My orders | "My orders" | "Cancel order", "Cancelling…", "Browse the menu", "Start a new order" | "Live", "Pending", "Preparing", "Completed", "Cancelled", "No orders yet", "Order #<n> can't be cancelled", "This table was closed", "Reconnecting… live updates will catch up.", "Reconnecting" |
| Kitchen board | "Kitchen board"; "Table 1" to "Table 10" | "Start preparing →", "Mark completed ✓", "Moving…", "Open bill", "Menu availability", "Saving…" | "Free", "No orders this visit.", "New", "Pending", "Preparing", "Completed", "Cancelled", "Available", "Sold out", "Order #<n> was already moved", "Reconnecting…" |
| Table bill | "Table <n> bill", "Table total" | "← Kitchen board", "Close table", "Closing…", "Cancel" | "Subtotal", "Still open", "still open", "Cancelled orders are left off the bill.", "Close Table <n>?", "Table <n> wasn't closed", "No orders this visit", "You can close the table once every order is Completed or Cancelled." |

The in-progress labels "Placing…", "Cancelling…", "Moving…", "Saving…" and "Closing…" are part of the match: each replaces its button's text and disables it until the server answers. The Cart mockup shows "Placing…" (`cart.html?state=placing`).

Money is always shown as `$` with two decimals and tabular figures, for example `$4.50`. Order numbers are shown as `#15`. Times are relative: "Just now", "3 min ago".

## Assumptions & Open Questions

- After a successful close, the app returns to the Kitchen board.
- "Placing…", "Cancelling…", "Moving…" and "Closing…" are the in-progress labels; each disables its button until the server answers.
- A board toast stays for 6 seconds.
