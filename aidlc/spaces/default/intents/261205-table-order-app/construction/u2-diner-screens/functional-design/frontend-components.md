# Frontend Components: U2 `u2-diner-screens`

The parts of the three diner screens, what each holds and shows, and where it gets its data. They follow the components of `interaction-spec.md` and the screen rules in `rules.md`. U2 replaces only its own screen files and their style files (contract C6): `MenuScreen`, `CartScreen` and `MyOrdersScreen` under `client/src/screens/diner/`. Pieces only these screens share go in `client/src/screens/diner/parts/`, a folder that only U2 owns.

## Sources

- The refined mockups `menu.html`, `cart.html` and `my-orders.html`, and `interaction-spec.md` (components, live updates, and "Text the App Must Match").
- Contract C6 (screen slots and the shared client modules) and contracts C1, C3 and C4 in `contract-summary.md`.
- U2 in `unit-of-work.md`; its stories in `stories.md`; the DinerApp component in `components.md`.

## Shell Integration

The screens plug into U1's diner shell through what the shell already provides. These are additions to contract C6 that U1 built and tested (`client/src/shell/ShellContext.tsx`, listed in U1's `code-summary.md`):

| Shell export | What U2 uses it for |
|---|---|
| `HeaderSlot name="dock"` | Renders the CartSummaryBar (Menu) and the PlaceOrderBar (Cart) in the dock, the shell's area just above the bottom tab bar. |
| `useShellEvents(onEvent)` | Hears the shell's own live stream: `stream.reload` and the order and item events of this table. The screen opens no second stream. |
| `useShellLive()` | The live status `{ connected, ready, reconnecting }`. A screen loads its data at once on opening, and again on every `stream.reload` (the first-connect one included), so it never waits on a stream that does not connect. My orders shows its reconnecting note while `connected` is false (BR3.6). |
| `useCart(tableId)` (C6 cart store) | `add`, `setQuantity`, `remove`, `beginSubmission`, `finishSubmission(order?)` (with the order it empties the cart and keeps the visit; with none it clears only the key), `resetForClosedTable()` (the shell then shows "This table was closed"). |

## Hierarchy

```
DinerShell (U1: header with title and table pill, live banner, bottom tab bar with cart badge, closed-table reset)
├── MenuScreen (/table/:id)
│   ├── CategoryPills            sticky under the header, one pill per category
│   ├── CategorySection × 4      h2 heading (tabindex -1) and its cards
│   │   └── MenuItemCard × n     image, name, description, price, AddPill, "✓ N in cart"
│   ├── LoadNotice               only when the menu failed to load
│   └── CartSummaryBar           in the shell's dock slot: "View cart · N items · $x.xx"
├── CartScreen (/table/:id/cart)
│   ├── Notice                   "Your order wasn't placed" or "<Item> just sold out"
│   ├── CartLine × n             image, name, "$x.xx each", amount, QuantityStepper or "Remove"
│   ├── EmptyState               "Your cart is empty" with "Browse the menu"
│   ├── PlacedPanel              "Order placed", "Order #<n>", "See My orders", "Back to the menu"; shown until the cart gains a line
│   └── PlaceOrderBar            in the dock slot: "Total · N items", "$x.xx", "Place order" / "Placing…" / "Try again"
└── MyOrdersScreen (/table/:id/orders)
    ├── Intro                    "Everything ordered at Table <n> this visit, newest first." or the reconnecting note
    ├── Notice                   "Order #<n> can't be cancelled", or an error
    ├── OrderCard × n            "Order #<n>", time ago, StatusChip, progress bar, lines, subtotal, "Cancel order"
    └── EmptyState               "No orders yet" with "Browse the menu"
```

## Props and State

| Component | Props | Own state | Reads |
|---|---|---|---|
| MenuScreen | `tableId` | menu (loading, loaded, failed), active category | the menu API (C1); the cart store (`useCart`); live events through the shell (`useShellEvents`) |
| CategoryPills | `categories`, `activeId`, `onSelect` | none | — |
| MenuItemCard | `item`, `inCart`, `onAdd` | none | — |
| CartSummaryBar | `count`, `totalCents`, `tableId` | none | — |
| CartScreen | `tableId` | menu (loading, loaded, failed: for names, prices and sold-out marks), status (`idle`, `placing`, `failed`, `placed`), notice, placed order number | the menu API; the order API (C3); the cart store; live events |
| CartLine | `line`, `item`, `onChange`, `onRemove` | none | — |
| QuantityStepper | `quantity`, `itemName`, `onChange` | none | — |
| PlaceOrderBar | `count`, `totalCents`, `status`, `onPlace` | none | — |
| MyOrdersScreen | `tableId` | orders (loading, loaded, failed), notice, the order being cancelled | the order API; live events; the shell's live status (`useShellLive`) |
| OrderCard | `order`, `cancelling`, `onCancel` | none | — |
| StatusChip | `status` | none | — |
| Notice | `kind` (`error`, `info`), `title`, `text` | none | — |
| EmptyState | `icon`, `title`, `text`, `action` | none | — |

The cart lives only in U1's cart store, so the Menu, the Cart and the shell's badge always agree. The screens keep their server data in their own state and never store it on the device.

## Interaction Flows

- **Category pill:** press → scroll to the category's heading (smooth, or at once under reduced motion) → focus the heading → the pill fills. Scrolling by hand updates the filled pill.
- **"+ Add":** press → `add(itemId)` in the cart store → the card's "✓ N in cart", the badge and the summary bar update at once → a polite announcement "<Item> added. N items in cart."
- **Stepper:** minus or plus → `setQuantity` → the line, count and total update at once. Minus at 1 removes the line, and focus moves to the next line's stepper, or to "Browse the menu".
- **Place order:** press → `beginSubmission` returns the key → status `placing` → the request is sent → the answer is handled as in `functional-spec.md` W4. While `placing`, further presses do nothing.
- **Cancel order:** press → the card shows "Cancelling…" → the request is sent → the answer is handled as in `functional-spec.md` W6. Any answer other than 200 or STATUS_CONFLICT reloads the list.
- **Live events:**
  - each screen hears the shell's stream through `useShellEvents`, so there is one stream per page;
  - on `stream.reload` (including the first-connect one), the Menu and the Cart reload the menu, and My orders reloads the list;
  - on `item.availability_changed`, the Menu and the Cart update that item;
  - on `order.placed`, `order.status_changed` and `order.cancelled`, My orders adds or replaces that order.

## Form Validation

The diner fills in no form. The limits are enforced by disabled controls:
- quantity 1 to 20 per line (BR1.5, BR2.1);
- no "Place order" for an empty cart, or for one whose lines are all sold out (BR2.3);
- no "+ Add" for a sold-out item (BR1.4);
- no cancel unless the order is Pending (BR3.4).

The server checks the same limits again (U1).

## API Integration Points

| Call | When | Answers handled |
|---|---|---|
| `GET /api/menu` | Menu and Cart, on opening and on every `stream.reload` | 200; any failure → the load notice with "Try again" (BR1.1, BR2.12) |
| `POST /api/tables/:id/orders` | "Place order", "Try again" | 201 and 200 → placed; ITEM_SOLD_OUT → BR2.9; TABLE_CLOSED → BR2.10; no answer or 500 → BR2.8; other → BR2.11 |
| `GET /api/tables/:id/orders` | My orders, on opening, on every `stream.reload`, and after a failed cancel | 200; any failure → the load notice with "Try again" |
| `POST /api/tables/:id/orders/:number/cancel` | "Cancel order" | 200 → Cancelled; STATUS_CONFLICT → BR3.5; other → error notice |

All calls go through U1's API client (`apiGet`, `apiSend`), which turns every refusal into an `ApiError` with its code, message and details.

## Styling

- Each screen's styles are in its own style file beside it, using U1's design tokens only.
- Item cards are rounded, with soft shadows, and prices line up in tabular figures.
- The pill bar and the dock bars are frosted.
- Hover, press and live changes have gentle transitions, and all of them stop under reduced motion (BR4.2).
- The diner column is at most 480 px wide and centred. Nothing scrolls sideways at 360 px (BR1.3).
