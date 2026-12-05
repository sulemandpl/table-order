# Design System Mapping

The project has no existing design system or component library, so the mockups set up a small new one. Its single source is `mockups/shared.css`. In Construction it becomes the React app's tokens (CSS custom properties) and components, so the built screens match the mockups (NFR7 in `requirements.md`).

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". The brief names React. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Warm and calm look and feel, with the status colours. [Q1]
- US dollars. [Q2]
- The Menu availability panel. [Q3]

## Tokens

### Colour

| Token | Value | Used for | Contrast |
|---|---|---|---|
| `--bg` | #FAF7F2 | Page background (off-white) | — |
| `--surface` | #FFFFFF | Cards, panels, dialogs | — |
| `--surface-2` | #F4EFE8 | Steppers, quiet buttons, skeleton base | — |
| `--line` | #E7E0D6 | Borders, dividers | decorative |
| `--text` | #2B2622 | Body text, headings | 14.2:1 on `--bg` |
| `--muted` | #6B625A | Secondary text | 5.5:1 on `--bg`, 5.9:1 on white |
| `--accent` | #B4532A | Terracotta: primary buttons, active pill, "+ Add", New, focus ring | white on it 5.0:1 |
| `--accent-hover` | #9C4522 | Hover; accent text on soft backgrounds | 5.4:1 on `--accent-soft` |
| `--accent-soft` | #F8E9E1 | Image tiles, current tab, empty-state icon | — |
| `--danger` / `--danger-soft` | #A3302A / #FBE9E7 | Sold out, Cancel order, errors | 5.9:1 |
| `--pending` / `--pending-bg` | #8A5300 / #FDF1DC | ⏳ Pending, reconnecting | 5.7:1 |
| `--preparing` / `--preparing-bg` | #1F5FAD / #E3EEFB | 🍳 Preparing; "Start preparing" button (white on #1F5FAD 6.4:1) | 5.5:1 |
| `--completed` / `--completed-bg` | #1E7A43 / #E2F3E8 | ✓ Completed, Live; "Mark completed" button (white on it 5.4:1) | 4.8:1 |
| `--cancelled` / `--cancelled-bg` | #5E5953 / #EEECEA | ✕ Cancelled | 5.9:1 |
| `--frost` | rgba(250,247,242,.82) + 14 px blur | Sticky header, pills bar, tab bar, place-order bar | — |

### Type, Spacing, Shape and Motion

| Token | Value |
|---|---|
| Font | System UI stack: Inter, Segoe UI, system-ui, Roboto, Helvetica Neue, Arial. No web font download, so screens load fast (NFR9) |
| Sizes | 12 (labels) · 13 to 14 (secondary) · 16 (body) · 18 to 20 (section headings) · 22 to 24 (screen headings) · 32 to 36 (order number, table total) |
| Figures | `font-variant-numeric: tabular-nums` on every price, quantity and total, so amounts line up |
| Spacing | 4 · 8 · 12 · 16 · 24 · 32 px (`--space-1` to `--space-6`) |
| Radius | 10 · 16 (cards) · 22 (panels, table cards) · pill 999 |
| Shadow | `--shadow-1` soft resting; `--shadow-2` lifted (hover, panels, dialogs) |
| Motion | 0.15 to 0.3 s with `cubic-bezier(.2,.7,.3,1)`. Press scales to 0.95 to 0.98, chip colours fade, a new ticket glows twice, the panel slides in, the dialog pops. All of it, and smooth scroll, stops under `prefers-reduced-motion: reduce` |
| Touch | Every control is at least 44 × 44 px. The "+ Add" pill looks 32 px tall with a 44 px touch area |

## Components to Build (React)

| Mockup class(es) | React component | Screens | Notes |
|---|---|---|---|
| `.d-header`, `.table-badge` | `DinerHeader` | Menu, Cart, My orders | Sticky, frosted; shows "Table <n>" or "Live" |
| `.pills`, `.pill` | `CategoryPills` | Menu | Sticky; scroll-spy sets `aria-current` |
| `.item`, `.thumb`, `.add`, `.incart` | `MenuItemCard`, `AddPill` | Menu | `image` holds the emoji |
| `.summary` | `CartSummaryBar` | Menu | Hidden when the cart is empty |
| `.tabbar`, `.tab`, `.badge` | `BottomTabBar` | Menu, Cart, My orders | Fixed at the bottom |
| `.line`, `.stepper`, `.remove` | `CartLine`, `QuantityStepper` | Cart | Sold-out line shows Remove only |
| `.place-bar` | `PlaceOrderBar` | Cart | Idle, placing and failed states |
| `.order`, `.progress`, `.cancel-btn` | `OrderCard` | My orders | |
| `.chip-*` | `StatusChip` | All | Icon plus word, always |
| `.s-header`, `.counts`, `.live` | `StaffHeader` | Kitchen board, Table bill | |
| `.board`, `.tcard`, `.tick`, `.move` | `KitchenBoard`, `TableCard`, `OrderTicket` | Kitchen board | |
| `.drawer`, `.avail`, `.switch` | `MenuAvailabilityPanel`, `Switch` | Kitchen board | Modal side panel |
| `.bill-wrap`, `.bill-order`, `.summary-card`, `.open-list` | `TableBill`, `BillOrder`, `BillSummary` | Table bill | |
| `.scrim`, `.dialog` | `ConfirmDialog` | Table bill | |
| `.notice`, `.banner-offline`, `.toast` | `Notice`, `ReconnectBanner`, `Toast` | All | |
| `.empty`, `.skel` | `EmptyState`, `Skeleton` | All | |
| `.btn-*` | `Button` (primary, secondary, danger) | All | |

The app copies the tokens and component styles from `mockups/shared.css` into its stylesheet, so a token changes in one place. The mockup chrome (`.mock-bar`, `.mock-state`, `.phone`, `.phone-stage`) is for the mockups only and is not built.

## Layout Containers

| View | Container | Rule |
|---|---|---|
| Diner | A phone-width column, max 480 px, centred; the tab bar and bars above it are fixed to the viewport bottom | Works from 360 px with no sideways scrolling (NFR3) |
| Staff | Full width with 28 px side padding, max 1400 px | Works from 1024 px; the board has 4 columns at 1024 px |

## Money and Numbers

- Prices are stored in cents and shown as `$` plus two decimals, for example `$4.50` [Q2].
- Order numbers are shown as `#15`.
- Every total is the sum of the line amounts shown, so the numbers on screen always add up.

## Assumptions & Open Questions

- The system font stack is used, with no web font, to keep the app fully local and fast.
- The emoji images render with the operating system's emoji font, so they look slightly different on Windows, macOS and Android. Mockup-match specs compare text, not pixels, so this does not affect them.
