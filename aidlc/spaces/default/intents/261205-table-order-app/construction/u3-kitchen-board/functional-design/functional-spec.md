# Functional Specification: U3 `u3-kitchen-board`

U3 builds the staff **Kitchen board** (`/staff`) and its **Menu availability** side panel inside U1's staff shell. It finishes stories US3.1, US3.2 and US3.3 (`stories.md`). The server, the live client, the header with "● Live" and the reconnecting state are U1's, and U3 uses them as they are (contract C6). "Open bill" links to the Table bill, which U4 builds.

This is a screen-only Unit: it adds no data and no server rule. Its screen rules are in `rules.md` (BR1.1 to BR4.3), and its component design is in `frontend-components.md`.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The answer to this Unit's question: every Pending order is highlighted as New (`functional-design-questions.md`). [Q1]
- U3 in `unit-of-work.md` and its rows in `unit-of-work-story-map.md`.
- The acceptance criteria of US3.1 to US3.3 in `stories.md`; FR6, FR7, FR8 and NFR1 to NFR6 in `requirements.md`.
- The StaffApp component in `components.md`, and contracts C1, C3, C4 and C6 in `contract-summary.md`.
- The refined mockup `kitchen-board.html` and `interaction-spec.md`.

## Workflows

### W1. Open the board (US3.1)

1. The staff shell mounts the board.
2. The board loads `GET /api/board` (C3) at once, and again on the stream's first-connect reload and every later `stream.reload`. It shows 10 cards in table order, with tickets newest first (BR1.1). Skeleton cards show while it loads, and a failed load shows "We couldn't load the board" with "Try again".
3. Free tables show "○ Free" and "No orders this visit."
4. Occupied tables show their total, their tickets newest first, and "Open bill".
5. Every Pending order shows "★ New", and its card has the ring (BR1.2).
6. The header shows "⏳ N Pending" and "🍳 N Preparing" (BR1.4).

### W2. A new order arrives (US3.1)

1. `order.placed` arrives (C4), naming its table in the event's `tableId`. The order is added to that table's card, which stops being Free, within 2 seconds, highlighted as New, and announced "New order #<n> at Table <t>" (BR1.2, BR1.3).
2. The counts update.

### W3. Move an order (US3.2)

1. Staff press "Start preparing →" on a Pending ticket, or "Mark completed ✓" on a Preparing one (BR2.1).
2. The button reads "Moving…" and is disabled. The board sends `POST /api/orders/:number/status` with `{ from, to }` (BR2.2).
3. The server answers:
   - **200:** the ticket shows the new status. Leaving Pending removes "★ New" and the ring. A Completed ticket becomes compact with no control.
   - **STATUS_CONFLICT:** the toast "Order #<n> was already moved" (or "Order #<n> was cancelled by the diner" when the current status is Cancelled) shows for 6 seconds, and the ticket shows `details.currentStatus` (BR2.3).
   - **Anything else, or no answer:** a toast with the server's sentence, and the board loads again (BR2.4).
4. Every other board gets `order.status_changed` and shows the same status within 2 seconds (BR1.3).

### W4. Mark an item sold out (US3.3)

1. Staff press "Menu availability". The 400 px panel opens beside the board, which stays live and is not dimmed (BR3.1).
2. The panel loads `GET /api/menu` (C1) and lists the 12 items by category, each with a switch.
3. Staff toggle a switch. Its word reads "Saving…" and the switch is disabled. The panel sends `PUT /api/menu/items/:id/availability` (BR3.2).
4. On success the item shows "⊘ Sold out", or "Available" again. On failure the switch goes back, and the server's sentence shows under the item.
5. `item.availability_changed` updates every open panel within 2 seconds, and every diner menu (U2) (BR3.3).
6. Escape or ✕ closes the panel, and focus returns to "Menu availability".

### W5. Reconnect (US3.1)

1. The connection drops. The shell shows the banner and the "⟳ Reconnecting" chip, and the board keeps what it shows (BR1.6).
2. On reconnect the stream replays the missed events. If the gap is too old, it sends `stream.reload` and the board loads again.

## State Machines

### Order ticket (staff)

```mermaid
stateDiagram-v2
  [*] --> PendingNew: order.placed
  PendingNew --> Moving: Start preparing
  Moving --> Preparing: 200
  Moving --> Current: STATUS_CONFLICT (toast)
  Moving --> PendingNew: other error (board reloaded)
  PendingNew --> Preparing: order.status_changed
  PendingNew --> Cancelled: order.cancelled
  Preparing --> MovingOn: Mark completed
  MovingOn --> Completed: 200
  MovingOn --> Current: STATUS_CONFLICT (toast)
  Preparing --> Completed: order.status_changed
  Current --> [*]
  Completed --> [*]
  Cancelled --> [*]
```

Text version: a Pending order is shown as New. A move goes through Moving and lands on the next status, or on the status another screen set first (with the toast). Live events move tickets the same way. Completed and Cancelled are final and have no control.

### Availability switch

Available → (toggle) → Saving… → Sold out (200) or back to Available (failure). The same holds from Sold out back to Available. A live event sets the switch directly.

## Entity Relationships (derived)

U3 adds no entity. It reads U1's: a **Table** has at most one open **Visit**; a Visit has many **Orders**; an Order has many **OrderLines**; a **Category** has many **MenuItems**, each with its sold-out mark.

```mermaid
erDiagram
  TABLE ||--o| VISIT : "has open"
  VISIT ||--o{ ORDER : holds
  ORDER ||--|{ ORDER_LINE : has
  CATEGORY ||--o{ MENU_ITEM : lists
```

## Rules Summary (derived from `rules.md`)

- **The board:** BR1.1 to BR1.6 cover the 10 cards, the New highlight for every Pending order, live updates, the counts, the 1024 px layout and reconnecting.
- **Moving orders:** BR2.1 to BR2.4 cover the forward-only buttons, "Moving…", the lost race toast and other refusals.
- **The panel:** BR3.1 to BR3.3 cover the side panel, the "Saving…" switches and live changes.
- **Every part:** BR4.1 to BR4.3 cover plain text, reduced motion, and keyboard use with polite announcements.

## What U3 Tests Prove

- **Component tests** (`test/u3-kitchen-board/`) run the board and the panel against a fake API and fake live events. They cover every rule above, including STATUS_CONFLICT, a failed save and a name holding markup.
- **Browser tests** (`e2e/u3-kitchen-board/`) run the real app:
  - an order placed through the API appears highlighted within 2 seconds;
  - Pending to Preparing to Completed;
  - two staff screens racing on one order;
  - a sold-out switch reaching a diner menu;
  - reconnect catch-up;
  - 1024 px with no sideways scrolling.
- **Mockup match** (`e2e/u3-kitchen-board/mockup-match.spec.ts`) sets up each state of `kitchen-board.html` and checks its words. Screenshots go to `test-results/mockup-match/u3-kitchen-board/`.

## Assumptions & Open Questions

- The board uses the staff shell's header actions slot, live events and live status, which U1 built as additions to contract C6 (`frontend-components.md`, Shell Integration).
- The rest of the open points are listed in `rules.md`.
