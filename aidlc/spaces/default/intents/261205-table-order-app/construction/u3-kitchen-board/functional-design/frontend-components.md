# Frontend Components: U3 `u3-kitchen-board`

The parts of the Kitchen board and its Menu availability panel, what each holds and shows, and where it gets its data. They follow the components of `interaction-spec.md` and the screen rules in `rules.md`. U3 replaces only its own screen file and its style file (contract C6): `KitchenBoardScreen` under `client/src/screens/staff/`. Pieces only this screen uses go in `client/src/screens/staff/board/`, a folder that only U3 owns.

## Sources

- The refined mockup `kitchen-board.html` (with every Pending order highlighted, per Q1) and `interaction-spec.md` (TableCard and OrderTicket, MenuAvailabilityPanel, Notice and Toast, "Text the App Must Match").
- Contract C6 and contracts C1, C3 and C4 in `contract-summary.md`.
- U3 in `unit-of-work.md`; its stories in `stories.md`; the StaffApp component in `components.md`.

## Shell Integration

These are U1's additions to contract C6, built and tested in `client/src/shell/ShellContext.tsx`:

| Shell export | What U3 uses it for |
|---|---|
| `HeaderSlot name="actions"` | Puts the count chips and the "Menu availability" button in the header's right side, next to the shell's "● Live". |
| `useShellEvents(onEvent)` | Hears the staff shell's stream (`stream.reload` and every order, item and table event). The board opens no second stream. |
| `useShellLive()` | The live status `{ connected, ready, reconnecting }`, for the reconnecting state. The board loads at once on opening, and again on every `stream.reload` (the first-connect one included). |

## Hierarchy

```
StaffShell (U1: header "Table order · Staff" / "Kitchen board", "● Live" or "⟳ Reconnecting", banner)
└── KitchenBoardScreen (/staff)
    ├── HeaderActions (actions slot)  CountChips "⏳ N Pending" "🍳 N Preparing", "Menu availability" button
    ├── BoardGrid                     polite live region, auto-fill columns of at least 228 px
    │   └── TableCard × 10            "Table <n>", total or "○ Free", tickets, "Open bill"
    │       └── OrderTicket × n       "#<n>", time ago, "★ New", StatusChip, lines, move button
    ├── AvailabilityPanel             400 px region beside the board, when open
    │   └── AvailabilityRow × 12      image, name, switch, "Available" / "⊘ Sold out" / "Saving…"
    └── Toast                         bottom-right, 6 s: "Order #<n> was already moved", or another refusal
```

## Props and State

| Component | Props | Own state | Reads |
|---|---|---|---|
| KitchenBoardScreen | none | board (loading, loaded, failed), orders being moved, panel open, toast | the board API and the status API (C3); live events and status through the shell |
| CountChips | `pending`, `preparing` | none | — |
| TableCard | `table` (`tableId`, `label`, `visitId`, `orders`), `moving`, `onMove` | none | — |
| OrderTicket | `order`, `moving`, `onMove` | none | — |
| AvailabilityPanel | `onClose` | menu (loading, loaded, failed), items being saved, per-item error | the menu API (C1); live events |
| AvailabilityRow | `item`, `saving`, `error`, `onToggle` | none | — |
| Toast | `message`, `onDone` | its 6 s timer | — |

The board keeps the orders by table and by number, so a live event replaces exactly one ticket. The counts and each card's total are worked out from that state on each render.

## Interaction Flows

- **Move:**
  1. press → the ticket shows "Moving…";
  2. the request is sent;
  3. the answer is handled as in `functional-spec.md` W3;
  4. focus stays on the ticket's next control, or moves to its heading.
- **Open the panel:** press "Menu availability" → the panel opens and focus moves to its heading. Tab can go back to the board; Escape or ✕ closes it and returns focus to the button.
- **Toggle:** toggle → "Saving…" → the request is sent → on success the new word shows; on failure the switch goes back and an error shows under the item.
- **Live events:**
  - `order.placed`, `order.status_changed` and `order.cancelled` replace the order on its card;
  - `table.closed` empties the card of the event's `tableId` to Free;
  - `item.availability_changed` updates the panel;
  - `stream.reload` loads the board, and the menu when the panel is open.

## Form Validation

There is no form. Only the next forward move is offered (BR2.1), and every control is disabled while its request is out (BR2.2, BR3.2). The server checks the steps again (U1).

## API Integration Points

| Call | When | Answers handled |
|---|---|---|
| `GET /api/board` | on opening, every `stream.reload`, after a failed move, and when an event names an order not on the board | 200; failure → "We couldn't load the board" with "Try again" |
| `POST /api/orders/:number/status` | a move button | 200 → new status; STATUS_CONFLICT → toast and current status; other → toast and reload |
| `GET /api/menu` | the panel opens, and on `stream.reload` while it is open | 200; failure → "We couldn't load the menu" with "Try again" |
| `PUT /api/menu/items/:id/availability` | a switch | 200 → new state; other → switch back and an error under the item |

All calls go through U1's API client (`apiGet`, `apiSend`).

## Styling

- Styles live in the screen's own style file and the `board/` folder, using U1's design tokens only.
- Cards are rounded, with soft shadows.
- A New ticket has a soft terracotta background that glows twice, and its card has a 3 px terracotta ring.
- Cancelled tickets are grey and struck through.
- All motion stops under reduced motion (BR4.2).
- At 1024 px there are four cards per row, with no sideways scrolling (BR1.5).
