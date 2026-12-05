# Screen Rules: U3 `u3-kitchen-board`

The rules the staff Kitchen board and its Menu availability panel follow. The server rules they rely on are U1's (`construction/u1-walking-skeleton/functional-design/rules.md`), and this Unit never changes them. The YAML block is the source of truth.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The team's answer to this Unit's question: every Pending order is highlighted as New. [Q1]
- U3 in `unit-of-work.md` and its rows in `unit-of-work-story-map.md`: US3.1, US3.2 and US3.3, which U3 finishes.
- The stories' acceptance criteria in `stories.md`, and FR6, FR7, FR8 and NFR1 to NFR6 in `requirements.md`.
- The StaffApp component in `components.md`, and contracts C1 (Menu), C3 (Orders), C4 (Live Events) and C6 (Screen Shell) in `contract-summary.md`.
- The refined mockup `kitchen-board.html` and `interaction-spec.md`, and the project's screen design rules.

## Rules

```yaml
rules:
  # The board
  - id: BR1.1
    statement: The board shows a card for each of the 10 tables, in table order; a table with no orders this visit shows "○ Free" and "No orders this visit."
    category: policy
    applies_to: Kitchen board
    trigger: the screen opens (at once, without waiting for the stream), then every stream.reload, the stream's first-connect reload included
    logic: load the board; each occupied card shows "Table <n>", the running total of its non-cancelled orders, its orders as tickets sorted newest first by order number, and "Open bill" linking to `/staff/tables/<n>`; WHILE it loads THEN show skeleton cards with aria-busy
    violation: IF the first load fails THEN show "We couldn't load the board" with "Try again"; IF a later reload fails THEN keep the board as shown and show the same notice above it
    source: FR6.1
  - id: BR1.2
    statement: Every Pending order is highlighted as new, on every staff screen and after a refresh, until it moves to Preparing or is cancelled.
    category: policy
    applies_to: OrderTicket and TableCard
    trigger: an order is Pending (the server's isNew)
    logic: IF isNew THEN the ticket shows "★ New" beside "⏳ Pending" with a soft background that glows twice, and its card has a terracotta ring; IF the order leaves Pending THEN both go; a new arrival is announced "New order #<n> at Table <t>"
    violation: none
    source: FR6.2
  - id: BR1.3
    statement: Placed orders, status moves, cancels and closed tables reach every open board within 2 seconds, with no refresh.
    category: policy
    applies_to: Kitchen board
    trigger: order.placed, order.status_changed, order.cancelled or table.closed
    logic: every event names its table in the event's own tableId (C4); order.placed adds the order to that card, turning a Free card into an occupied one; order.status_changed and order.cancelled replace the order by number, and IF that number is not on the board THEN the board loads again; a cancelled ticket greys out and is struck through; table.closed empties the card with that tableId to Free; the live client never passes the same event twice
    violation: none
    source: FR6.1, FR6.3, NFR1
  - id: BR1.4
    statement: The header shows how many orders are Pending and how many Preparing, and the counts follow every change.
    category: calculation
    applies_to: Kitchen board header
    trigger: any board change
    logic: count the board's Pending and Preparing orders; show "⏳ N Pending" and "🍳 N Preparing" in the header's actions area
    violation: none
    source: FR6.1
  - id: BR1.5
    statement: At 1024 px the board shows four cards per row with no sideways scrolling; wider screens show more columns.
    category: constraint
    applies_to: Kitchen board
    trigger: rendering at 1024 px or wider
    logic: cards of at least 228 px fill the row; the board is at most 1400 px wide; text wraps
    violation: a browser test at 1024 px fails when the page is wider than the screen
    source: NFR3
  - id: BR1.6
    statement: While the connection is down, the board keeps what it last showed; on reconnect it catches up with anything placed or changed meanwhile.
    category: policy
    applies_to: Kitchen board
    trigger: the staff shell's live status reports connected false, then true again
    logic: the shell shows the banner and the "⟳ Reconnecting" chip; the stream's catch-up applies the missed events, or its stream.reload loads the board again
    violation: none
    source: NFR2, FR6.3

  # Moving orders
  - id: BR2.1
    statement: A Pending ticket offers only "Start preparing →", a Preparing ticket only "Mark completed ✓", and a Completed or Cancelled ticket no control; the board never offers a backward or skipped move.
    category: authorization
    applies_to: OrderTicket
    trigger: rendering a ticket
    logic: Pending → button to PREPARING (aria-label "Start preparing order #<n>"); Preparing → button to COMPLETED ("Mark order #<n> completed"); Completed and Cancelled are compact with no button
    violation: no other move is offered
    source: FR7.1, FR7.2
  - id: BR2.2
    statement: A move sends the order's current status and the next one; while it waits the button reads "Moving…" and is disabled.
    category: constraint
    applies_to: OrderTicket
    trigger: a move button is pressed
    logic: send `{ from, to }` once; on success show the new status (the event that follows changes nothing more); focus stays on the ticket's next control, or its heading
    violation: a second press while "Moving…" sends nothing
    source: FR7.1
  - id: BR2.3
    statement: When another staff screen moved the order first, the board shows the toast "Order #<n> was already moved" and the order's real status.
    category: policy
    applies_to: Kitchen board
    trigger: STATUS_CONFLICT with details.currentStatus
    logic: set the ticket to details.currentStatus; show the toast bottom-right for 6 seconds (role="alert"): "Order #<n> was already moved", or "Order #<n> was cancelled by the diner" when details.currentStatus is CANCELLED
    violation: none
    source: FR7.3
  - id: BR2.4
    statement: Any other refused or failed move shows the server's sentence in a toast and reloads the board, so the ticket shows the real status.
    category: policy
    applies_to: Kitchen board
    trigger: VALIDATION_FAILED, ORDER_NOT_FOUND, no answer, or INTERNAL_ERROR
    logic: show the toast with the server's message (or "We couldn't reach the server. Try again." with no answer); reload the board
    violation: none
    source: FR7.2

  # Menu availability panel
  - id: BR3.1
    statement: "Menu availability" opens a 400 px side panel beside the board, listing all 12 items by category; the board is not dimmed and stays live.
    category: policy
    applies_to: MenuAvailabilityPanel
    trigger: the header's "Menu availability" button
    logic: load the menu; each item shows its image, name and a switch with "Available" or "⊘ Sold out"; focus moves to the panel's heading; Escape or ✕ closes it and returns focus to the button
    violation: IF the menu cannot be loaded THEN the panel says "We couldn't load the menu" with "Try again"
    source: FR8.1
  - id: BR3.2
    statement: A switch saves at once; while it waits its word reads "Saving…" and it is disabled; when the server confirms it shows the new state.
    category: validation
    applies_to: Availability switch
    trigger: a switch is toggled
    logic: send the item's new soldOut; on success show "⊘ Sold out" (switch on, red) or "Available" (switch off, green); on failure put the switch back and show the server's sentence under the item (role="alert")
    violation: a second toggle while "Saving…" sends nothing
    source: FR8.1
  - id: BR3.3
    statement: A sold-out change made on any staff screen reaches every open panel within 2 seconds.
    category: policy
    applies_to: MenuAvailabilityPanel
    trigger: item.availability_changed
    logic: update that item's switch and word; the diners' menus update through their own screens (U2)
    violation: none
    source: FR8.2, NFR1

  # Every staff screen part
  - id: BR4.1
    statement: Names and messages are shown as plain text, never as markup.
    category: constraint
    applies_to: Kitchen board and panel
    trigger: rendering any text from the server
    logic: render as text only
    violation: a test with a name holding markup shows the characters as written
    source: NFR5
  - id: BR4.2
    statement: All motion stops when the device asks for reduced motion.
    category: constraint
    applies_to: Kitchen board and panel
    trigger: prefers-reduced-motion is set
    logic: no glow, no transitions
    violation: none
    source: NFR6
  - id: BR4.3
    statement: The board and the panel work with the keyboard alone, and live changes are announced politely.
    category: constraint
    applies_to: Kitchen board and panel
    trigger: keyboard use, or a live change
    logic: the move buttons, "Open bill" and the switches are reached with Tab in reading order; the board is a polite live region; toasts and errors use role="alert"
    violation: none
    source: NFR6
```

## Rules Summary

| ID | Rule | Source |
|---|---|---|
| BR1.1 | 10 table cards; Free tables; "Open bill" | FR6.1 |
| BR1.2 | Every Pending order is highlighted as New until it leaves Pending | FR6.2 |
| BR1.3 | Live placed, moved, cancelled and closed | FR6.1, FR6.3 |
| BR1.4 | Pending and Preparing counts in the header | FR6.1 |
| BR1.5 | Four cards per row at 1024 px | NFR3 |
| BR1.6 | Reconnecting keeps the board, then catches up | NFR2 |
| BR2.1 | Only the next forward move is offered | FR7.1, FR7.2 |
| BR2.2 | "Moving…" sends once | FR7.1 |
| BR2.3 | "Order #n was already moved" | FR7.3 |
| BR2.4 | Other refusals: toast and reload | FR7.2 |
| BR3.1 | The Menu availability side panel | FR8.1 |
| BR3.2 | "Saving…" switches | FR8.1 |
| BR3.3 | Live sold-out changes on every panel | FR8.2 |
| BR4.1 | Plain text only | NFR5 |
| BR4.2 | Reduced motion stops all motion | NFR6 |
| BR4.3 | Keyboard only, polite announcements | NFR6 |

## Assumptions & Open Questions

- The board mockup now highlights every Pending order (#16, #17 and #18), as the answer to Q1 says. [Q1]
- A board or panel that fails to load shows an error notice with "Try again". The mockup draws no such state, so the words "We couldn't load the board" and "We couldn't load the menu" are chosen here. [assumption]
- When a move loses to a diner's cancel, the toast reads "Order #<n> was cancelled by the diner". The mockup draws only "was already moved", so these words are chosen here. [assumption]
- The board uses the staff shell's header actions slot, live events and live status, which U1 built as additions to contract C6 (`client/src/shell/ShellContext.tsx`). [assumption]
