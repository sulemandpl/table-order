# Refined Mockups

High-fidelity mockups for the five screens of the Table Order app: Menu, Cart, My Orders, Kitchen Board and Table Bill. Each one is a styled, standalone HTML file that opens directly in the browser. `mockups/index.html` links all five. The built app must match them (NFR7).

There were no rough mockups or user-flow artifacts to start from: the workshop scope goes straight to high fidelity. The screens are designed directly from the stories (`inception/user-stories/stories.md`), the requirements (`requirements.md` in `inception/requirements-analysis/`), the brief's Design section, and the team's screen design rules.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". The brief asks for five hi-fi HTML screens and an index page. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Look and feel: warm and calm. Off-white background, dark text and one terracotta accent. Status colours always come with a word and an icon. [Q1]
- Prices are shown in US dollars, for example `$4.50`. [Q2]
- Sold-out marking lives in a "Menu availability" panel on the Kitchen Board, so the app keeps five screens. [Q3]
- Stories US1.1 to US5.1 and their acceptance criteria and manual test cases come from `stories.md`.
- Requirements FR1 to FR11 and NFR1 to NFR9 come from `requirements.md`.

## How to Open Them

| File | Screen | Route in the app | Width |
|---|---|---|---|
| `mockups/index.html` | Index of all screens, with the colour palette | n/a | any |
| `mockups/menu.html` | Menu | `/table/:id` | phone, 360 px and up |
| `mockups/cart.html` | Cart | `/table/:id/cart` | phone, 360 px and up |
| `mockups/my-orders.html` | My orders | `/table/:id/orders` | phone, 360 px and up |
| `mockups/kitchen-board.html` | Kitchen board | `/staff` | 1024 px and up |
| `mockups/table-bill.html` | Table bill | `/staff/tables/:id` | 1024 px and up |

Each page has a dark state bar at the top, which is mockup chrome and not part of the app. Choose a state there to see that version of the screen. The same state can be opened directly with `?state=<id>`, for example `cart.html?state=empty`. The mockup-match specs in Construction use these ids to compare like with like.

`mockups/shared.css` and `mockups/switch.js` are the single source of the styles and of the state switcher. `mockups/inline-shared.js` copies them into every page (`node inline-shared.js`), so each HTML file works on its own.

## Screens and States

### 1. Menu (`menu.html`)

**Layout**
- A frosted sticky header shows "Table Order" and the heading **Menu**, with a "Table 5" badge.
- Below it is a sticky bar of category pills: **Starters, Mains, Desserts, Drinks**.
  - Tapping a pill smooth-scrolls to its category.
  - The pill of the category on screen is filled in terracotta.
- Item cards show the image (an emoji tile) on the left, then the name, description and price.
  - A small **+ Add** pill sits at the far right of the price row. It looks 32 px tall and keeps a 44 px touch area.
  - Once an item is in the cart, "✓ 1 in cart" shows next to its price, and "+ Add" stays so the diner can add another.
- A **View cart · 4 items · $26.50** bar sits just above the bottom tab bar.
- The bottom tab bar holds **Menu · Cart · My orders**. The current tab is highlighted, and Cart shows a count badge.

| State id | What it shows | Stories |
|---|---|---|
| `menu` | The 12 seeded items in 4 categories. Mushroom Risotto is sold out: its pill reads "⊘ Sold out" and is disabled. | US1.1, US1.2, US1.3 |
| `loading` | Skeleton pills and cards while the menu loads. | US1.1 (NFR9) |
| `reconnecting` | An amber banner "Reconnecting… live updates will catch up." while the live connection is down. | US1.2 (NFR2) |
| `not-found` | **Table not found**, with no menu, cart or tab bar (`/table/99`, `/table/abc`). | US1.1 (AC1.1.3) |
| `at-limit` | Fresh Lemonade already at 20 in the cart: "20 in cart, the most per item" beside a disabled "+ Add". | US1.3 (AC1.3.3) |

### 2. Cart (`cart.html`)

**Layout**
- The heading is **Your cart**.
- Each line shows the image, name, "$x each", the line amount, and a − / + quantity stepper with 44 px buttons.
- A frosted **Total · N items $xx.xx** card with **Place order** sits just above the tab bar.

| State id | What it shows | Stories |
|---|---|---|
| `cart` | 3 lines, 4 items, total $26.50. | US1.3, US1.4 |
| `empty` | **Your cart is empty**, "Add something from the menu to get started.", a **Browse the menu** button, and **Place order** disabled with the hint "Add an item to place an order." | US1.3 (AC1.3.4) |
| `limit` | Fresh Lemonade at 20. The + is disabled, with "20 is the most per item". | US1.3 (AC1.3.3) |
| `soldout-line` | A Mushroom Risotto line flagged **Sold out**, "Not in your total", with a **Remove** button only. The amount is struck through and left out of the total. | US1.3, US1.4 (AC1.3.6, AC1.4.3) |
| `soldout-on-place` | The alert **Mushroom Risotto just sold out**: "We took it out of your cart. Nothing was placed yet: check your cart and press Place order again." | US1.6 |
| `failed` | The alert **Your order wasn't placed**: "We couldn't reach the kitchen. Your cart is kept: check your connection and try again." The button reads **Try again**. | US1.5 (AC1.5.4) |
| `placing` | The button reads "⏳ Placing…" and is disabled until the server answers, so a double press sends one order. | US1.5 (AC1.5.3) |
| `placed` | **Order placed**, a large **Order #15**, "The kitchen has your order. Follow its status under My orders.", **See My orders** and **Back to the menu**. The cart badge is gone. | US1.5 (AC1.5.1) |

### 3. My orders (`my-orders.html`)

**Layout**
- The heading is **My orders**, with a green "● Live" indicator.
- One card per order, newest first. Each card shows:
  - the number ("Order #16") and how long ago it was placed;
  - a status chip with an icon and a word;
  - a three-step progress bar;
  - the lines and the order amount.
- Only a Pending order has a **Cancel order** button.

| State id | What it shows | Stories |
|---|---|---|
| `orders` | #16 Pending (with Cancel order), #15 Preparing, #13 Cancelled (greyed), #12 Completed. | US2.1, US2.2 |
| `empty` | **No orders yet**, "Orders placed at Table 5 show up here, with their status.", **Browse the menu**. | US2.1 (AC2.1.1) |
| `late-cancel` | The alert **Order #16 can't be cancelled**, "The kitchen has already started preparing it."; #16 now shows Preparing with no cancel. | US2.2 (AC2.2.2, AC2.2.3) |
| `closed` | **This table was closed**, "Thanks for visiting! Your cart and orders have been cleared for the next guests.", **Start a new order**. On a phone that was offline, this shows as soon as it reconnects. | US4.3 (AC4.3.1, AC4.3.2) |
| `reconnecting` | The same amber banner as the Menu, "Reconnecting… live updates will catch up.", and a "⟳ Reconnecting" chip in place of "● Live". The last statuses received stay on screen; on reconnect the list catches up within 2 seconds. | US2.1 (AC2.1.4), US4.3 (AC4.3.2) |

### 4. Kitchen board (`kitchen-board.html`)

**Layout**
- A frosted sticky header shows "Table Order · Staff" and the heading **Kitchen board**.
- Count chips show "⏳ 3 Pending" and "🍳 2 Preparing". There is a "● Live" indicator and a **Menu availability** button.
- A grid of 10 table cards fits 4 per row at 1024 px.
  - A free table shows "○ Free" and "No orders this visit."
  - An occupied table shows its running total, one ticket per order, and **Open bill**.
- Each ticket shows the number, how long ago it was placed, the status chip, and the items and quantities.
  - A Pending ticket has **Start preparing →** (blue).
  - A Preparing ticket has **Mark completed ✓** (green).
  - Completed and Cancelled tickets are compact and have no control.
- A new order's card gets a terracotta ring. Its ticket has a **★ New** chip and a short glow.

| State id | What it shows | Stories |
|---|---|---|
| `board` | All 10 tables. Table 5 has new order #16, highlighted. | US3.1, US3.2 |
| `availability` | The **Menu availability** side panel. All 12 items are grouped by category, each with a switch and the word "Available" or "⊘ Sold out". Mushroom Risotto is switched to Sold out. The panel sits beside the board without dimming it, so new order #16 stays visible and highlighted while staff mark items. | US3.3, US3.1 |
| `conflict` | The toast **Order #16 was already moved**: "Another staff screen moved it to Preparing first. This board now shows its current status." | US3.2 (AC3.2.3) |
| `reconnecting` | The banner "Reconnecting… new orders will appear as soon as the board is back online." and a "⟳ Reconnecting" chip. | US3.1 (AC3.1.4) |

### 5. Table bill (`table-bill.html`)

**Layout**
- A **← Kitchen board** button and the heading **Table 3 bill**.
- On the left, one card per order with a table of Item / Qty / Price / Amount and a **Subtotal**. Open orders say "Pending · still open" or "Preparing · still open".
- Under the cards: "Cancelled orders are left off the bill."
- On the right, a sticky summary shows:
  - **Table total**, with each order's subtotal;
  - a "⏳ Still open" box naming each open order;
  - **Close table**.

| State id | What it shows | Stories |
|---|---|---|
| `open` | Table 3: #17 Pending, #14 Preparing, #9 Completed, total $50.00. **Close table** is disabled, with "You can close the table once every order is Completed or Cancelled." | US4.1, US4.2 (AC4.2.2) |
| `finished` | Table 2: #11 Completed, total $16.50. It shows "Every order is finished." and an active **Close table**. | US4.1, US4.2 |
| `confirm` | The dialog **Close Table 2?**: "The bill of $16.50 is archived and Table 2 is reset for the next diner. Phones open at the table are cleared.", with **Cancel** and **Close table**. | US4.2 (AC4.2.1, AC4.2.4) |
| `refused` | The alert **Table 2 wasn't closed**: "New order #19 arrived just now and is still Pending. The table stays open." | US4.2 (AC4.2.5) |
| `no-orders` | Table 4: **No orders this visit**, total $0.00, and **Close table** disabled with "There is nothing to close: the table has no orders." | US4.2 (AC4.2.3) |

After a successful close, the app returns to the Kitchen board, where the table shows "○ Free". No separate screen is needed.

## Seed Menu Shown in the Mockups

The mockups' menu is the app's seed data (see Assumptions): 4 categories with 3 items each, prices in US dollars [Q2].

| Category | Item | Image | Price | Description |
|---|---|---|---|---|
| Starters | Tomato Bruschetta | 🍅 | $6.50 | Grilled bread, ripe tomatoes, basil and olive oil. |
| Starters | Crispy Calamari | 🦑 | $8.00 | Lightly fried squid with lemon and garlic mayo. |
| Starters | Garden Soup | 🥣 | $5.50 | Seasonal vegetables, slow-cooked, with warm bread. |
| Mains | Margherita Pizza | 🍕 | $12.00 | Tomato, mozzarella and fresh basil on a thin crust. |
| Mains | Chicken Burger | 🍔 | $13.50 | Grilled chicken, lettuce and house sauce, with fries. |
| Mains | Mushroom Risotto | 🍄 | $14.00 | Creamy arborio rice with wild mushrooms and parmesan. |
| Desserts | Chocolate Lava Cake | 🍫 | $7.00 | Warm chocolate cake with a molten centre. |
| Desserts | Lemon Cheesecake | 🍰 | $6.50 | Baked cheesecake with a zesty lemon top. |
| Desserts | Vanilla Ice Cream | 🍨 | $4.50 | Two scoops with a crisp wafer. |
| Drinks | Fresh Lemonade | 🍋 | $4.00 | Squeezed to order, lightly sweet. |
| Drinks | Iced Coffee | ☕ | $4.50 | Cold brew over ice, with milk if you like. |
| Drinks | Sparkling Water | 💧 | $3.00 | Chilled, with a slice of lime. |

All 12 items are available in the seed. Mushroom Risotto is shown sold out only to illustrate that state.

## Coverage of the Stories and Requirements

| Story | Screen and state | Requirements |
|---|---|---|
| US1.1 Browse the menu by category | Menu `menu`, `loading`, `not-found` | FR1.1, FR1.2, FR1.4, NFR3 |
| US1.2 See which items are sold out | Menu `menu` (Risotto), `reconnecting` | FR1.3, FR8.2 |
| US1.3 Build a cart | Menu "+ Add", `at-limit`; Cart `cart`, `empty`, `limit`, `soldout-line` | FR2.1 to FR2.3, FR2.5 to FR2.7 |
| US1.4 Keep my cart after a refresh | Cart `cart`, `soldout-line` | FR2.4, FR2.7 |
| US1.5 Place an order | Cart `placing`, `placed`, `failed` | FR3.1 to FR3.5 |
| US1.6 Hear about a sold-out item when I place my order | Cart `soldout-on-place` | FR3.3 |
| US2.1 See my table's orders with live status | My orders `orders`, `empty`, `reconnecting` (AC2.1.4) | FR4.1 to FR4.3, NFR1, NFR2 |
| US2.2 Cancel an order the kitchen hasn't started | My orders `orders`, `late-cancel` | FR5.1 to FR5.3 |
| US3.1 See new orders arrive live | Kitchen board `board`, `reconnecting` | FR6.1 to FR6.3, NFR1 to NFR3 |
| US3.2 Move an order through the kitchen | Kitchen board `board`, `conflict` | FR7.1 to FR7.3 |
| US3.3 Mark an item sold out | Kitchen board `availability` | FR8.1, FR8.2, FR11.3 |
| US4.1 See a table's bill | Table bill `open`, `finished` | FR9.1 to FR9.3 |
| US4.2 Close a finished table | Table bill `finished`, `confirm`, `refused`, `no-orders`, `open` | FR10.1 to FR10.3, FR10.5, FR10.7 |
| US4.3 Diner phones reset when the table closes | My orders `closed`, `reconnecting` then `closed` (AC4.3.2) | FR10.4, FR10.6 |
| US5.1 Start the app with one command | No screen: every screen shows the seed menu and 10 tables | FR11.1, FR11.2 |

- **NFR6** (accessibility) is designed in `accessibility-checklist.md`.
- **NFR7** (design match) is what these files are for. The text each mockup-match spec checks is in `interaction-spec.md` under "Text the App Must Match".

## Design Rules Applied

These are the team's screen design rules.

- **Bottom tab bar:** Menu, Cart and My orders sit in a bar fixed at the bottom, always in reach of the thumb. The current tab is highlighted and Cart shows its count.
- **Above the tab bar:** "View cart" on the Menu and "Place order" on the Cart sit just above it.
- **Category pills:** they stay at the top while the diner scrolls, scroll smoothly to their category, and the pill of the category on screen is filled in.
- **"+ Add" pill:** it looks about 32 px tall and keeps a 44 px touch area.
- **Look and feel:**
  - consistent 4/8 px spacing, rounded cards with soft shadows;
  - clear type with aligned prices (tabular figures);
  - frosted sticky bars;
  - gentle transitions on hover, press and live changes (the new-order glow, the chip colour change).
  - Every animation and smooth scroll stops when the device asks for reduced motion.
- **Not wireframes:** the screens use the real look and real seed content.

## Assumptions & Open Questions

- Item images are emoji tiles.
- The bill is its own page at `/staff/tables/:id`.
- The mockups' seed menu becomes the app's seed data.
- Order numbers are shown as "#15".
- Icons always sit next to words.
- The Cart and My orders tabs have their own addresses, `/table/:id/cart` and `/table/:id/orders`, so a refresh or the browser's back button keeps the diner on the same tab.
- After a successful close, the app returns to the Kitchen board, which shows the table as free.
