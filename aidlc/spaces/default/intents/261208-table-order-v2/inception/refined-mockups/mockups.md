# Refined Mockups: Table Order v2

High-fidelity mockups for every screen v2 adds or changes. Each is a styled standalone HTML file that opens directly in the browser, and `mockups/index.html` links them all. The built app must match them, which the mockup-match specs check (FR12.4).

- **Diner screens (changed):** Menu, Cart and My orders, rebuilt on the new "Warm premium" design system (C1).
- **Staff screens (new):** the staff sign-in, Specials, Sales and Ratings.
- **Kitchen board and table bill:** these keep v1's look and gain only v2's additions (FR12.3).

v1's own mockups in v1's record are not edited.

There are no rough mockups for v2: the workshop scope goes straight to high fidelity, as v1 did. The screens are designed directly from the stories, the requirements, the brief's Design section and the team's screen design rules.

## Sources

- Initial description: "Build Table Order v2 from ideas/table-order-v2/IDEA.md". The brief's Design section asks for high-fidelity standalone HTML mockups with an `index.html`, a small design system, and v1's tab bar, sticky pills, 44 px touch areas, reduced motion and keyboard access kept. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Look and feel: Warm premium. v1's terracotta is deepened, on a cream background, with serif headings, sans-serif text, softer layered shadows and charcoal main buttons. [Q1]
- Options are chosen in a bottom sheet that slides up over the Menu. A dish with no options is still added in one tap. [Q2]
- "Call the waiter", "Ask for the bill" and "My allergies" sit behind a floating 🛎 button. [Q3]
- The floating button sits at the bottom right, just above "View cart" or "Place order", and its sheet holds all three. [Q6]
- Staff reach the new staff screens through tabs in the staff header, with "Sign out" at the far right. The new pages use the design system's component shapes with v1's staff colours. [Q4]
- Dishes are pictured as drawn illustrations made for each of the 12 dishes and the 3 specials. [Q5]
- A running chef's special shows as a highlighted card at the top of the Menu, with a "★ Special" pill at the front of the category pills. [Q7]
- A recovery offer is a bottom sheet over whichever tab is open. It can be folded into a bar, and it stays until it is answered or settles. [Q8]
- The order-ready banner slides down under the header. [Q9]
- The Cart's allergy warning is a dialog with "Go back" first and focused. [Q10]
- The rating smileys sit inside the "This table was closed" card. [Q11]
- The PIN screen is a card with a number pad. [Q12]
- The kitchen board gets "Unavailable" and "Delayed" buttons per ticket line, the wait time on each ticket, a chime mute switch, and call chips with "Done". [Q13]
- Sales shows a bar chart of takings above the table of days. [Q14]
- Stories US1.1 to US11.2, with their acceptance criteria and manual test cases, come from `inception/user-stories/stories.md`.
- Requirements FR1 to FR13 and NFR1 to NFR9 come from `inception/requirements-analysis/requirements.md`.
- Earlier decisions: diner screens get the new look and staff screens keep v1's (Scope Definition Q3); the diner screens have their own design values (Requirements Q20); the PIN, alerts, timers and smileys follow Requirements Q1, Q3, Q5 and Q9 to Q11.

## How to Open Them

| File | Screen | Route in the app | Width | States |
|---|---|---|---|---|
| `mockups/index.html` | Index of all screens, with the design system's colours, type and components | n/a | any | n/a |
| `mockups/menu.html` | Menu (changed) | `/table/:id` | phone, 360 px and up | 14 |
| `mockups/cart.html` | Cart (changed) | `/table/:id/cart` | phone, 360 px and up | 7 |
| `mockups/my-orders.html` | My orders (changed) | `/table/:id/orders` | phone, 360 px and up | 6 |
| `mockups/staff-pin.html` | Staff sign-in (new) | in place of every `/staff` page until signed in | 1024 px and up | 5 |
| `mockups/kitchen-board.html` | Kitchen board (v1 look + additions) | `/staff` | 1024 px and up | 3 |
| `mockups/table-bill.html` | Table bill (v1 look + additions) | `/staff/tables/:id` | 1024 px and up | 1 |
| `mockups/specials.html` | Specials (new) | `/staff/specials` | 1024 px and up | 4 |
| `mockups/sales.html` | Sales (new) | `/staff/sales`, `/staff/sales/:date` | 1024 px and up | 3 |
| `mockups/ratings.html` | Ratings (new) | `/staff/ratings` | 1024 px and up | 2 |

Each page has a dark state bar at the top. It is mockup chrome, not part of the app: choose a state there to see that version of the screen, or open it directly with `?state=<id>`, for example `cart.html?state=allergy-warning`. The mockup-match specs use these ids to compare like with like, as in v1.

The files share their styles:
- `mockups/design-system.css` is the diner design system, written down once (FR12.1).
- `mockups/staff-v1.css` is an unchanged copy of v1's design file, so the staff screens keep v1's look.
- `mockups/staff-additions.css` holds the staff additions, in v1's colours.
- `mockups/switch.js` is the state switcher, as in v1.
- `mockups/art/` holds the 15 dish illustrations as SVG files. The app serves the same files.

## Screens and States

Each state is its own small scenario, set up the way its mockup-match spec will set it up. Order numbers and tables are not meant to line up from one state to the next: for example, #16 is Table 5's order on the diner screens but Table 3's on the kitchen board.

### 1. Menu (`menu.html`), changed

**Layout**
- The frosted sticky header shows "Table Order", the serif heading **Menu** and a "Table 5" badge.
- Below it are the sticky category pills **Starters, Mains, Desserts, Drinks**. A pill smooth-scrolls to its category, and the pill of the category on screen is filled in terracotta.
- Dish cards show:
  - the drawn illustration on a soft category tint (80 px);
  - the name, the description and any allergy mark;
  - "Options available" or "Choose a size" where the dish has options;
  - the price, with the "+ Add" pill at the far right of the price row. The pill looks 32 px tall and keeps a 44 px touch area.
- A floating **🛎** button (56 px) sits at the bottom right, just above **View cart · 3 items · $35.00**.
- Below that is the bottom tab bar, **Menu · Cart · My orders**. The current tab is highlighted and Cart shows a count badge.
- "+ Add" on a dish with options opens the options sheet. On a dish without options it adds the dish at once, as in v1.

| State id | What it shows | Stories |
|---|---|---|
| `menu` | All 12 dishes. This phone has Milk and Peanuts set as allergies, so the 6 dishes with milk show **🛡 Contains milk** with a thin red outline. No dish has peanuts. | US2.2, US4.2 |
| `two-allergens` | This phone has Milk and Eggs set. The desserts each show **🛡 Contains eggs, milk**, naming every matching allergen; Iced Coffee shows **Contains milk**. | US4.2 (AC4.2.2) |
| `no-allergies` | No allergies set: no marks, exactly as v1 behaves. Mushroom Risotto shows "⊘ Sold out" after it was marked unavailable. | US4.2 (AC4.2.3), US6.1 (AC6.1.2) |
| `special` | A **★ Chef's special · today only** card at the top: Truffle Tagliatelle, "⏱ 24:12 left", "🍽 7 left", its allergy mark, $16.00 and "+ Add". A gold **★ Special** pill leads the pills. | US5.2, US5.3 |
| `options` | The options sheet for Margherita Pizza: a 96 px illustration, its allergy mark, **Spice level · Choose 1** (Mild, Medium selected, Hot), **Extras · Choose any** (Extra cheese +$1.50 ticked, No basil), Quantity 2, and **Add 2 to cart** with **$27.00** at its right. | US3.1 (AC3.1.1 to AC3.1.3) |
| `service` | The 🛎 sheet **How can we help?**: **Call the waiter**, **Ask for the bill** and **My allergies** ("Milk, Peanuts"). | US8.1, US4.1 |
| `called` | The same sheet after calling: **Staff are on the way**. "Call the waiter" reads "✓ Waiting" and does nothing if pressed again. | US8.1 (AC8.1.1, AC8.1.2) |
| `allergies` | The **My allergies** sheet: the 14 allergens as a two-column grid of checkboxes, with Milk and Peanuts ticked ("2 chosen"), and **Clear all** and **Save**. | US4.1 |
| `ready` | The green banner **Order #16 is ready** ("It's on its way to your table.") slides down under the header, with a 44 px dismiss button. The tab bar stays visible. The banner looks and sits the same on the Cart and My orders, so this state stands for all three tabs (AC7.1.1, AC7.1.3). | US7.1 |
| `recovery` | The sheet **A dish in order #16 is off**. Inside it: <ul><li>**Mushroom Risotto · Medium**, "Unavailable: the kitchen has run out", with a **4:12** countdown;</li><li>**Swap it for** one alternative, **Chicken Burger · Medium**, "Ready in about 15 min · $13.50, $0.50 less", with **Swap →**;</li><li>"Dishes with milk or peanuts are left out, as you asked." (Margherita Pizza is left out because it has milk);</li><li>**Remove this dish**;</li><li>"If nobody chooses in time, the dish is removed and you won't pay for it."</li></ul> | US6.2, US6.3, US6.4 |
| `recovery-folded` | The offer folded into an amber bar just above the tab bar: "Mushroom Risotto is unavailable: choose what to do", with "3:48". Tapping the bar opens the sheet again. | US6.2 (Q8) |
| `recovery-delayed` | **A dish in order #17 is running late**: Margherita Pizza · Mild, "Delayed". "No other main is as quick and costs the same or less." **Keep waiting** and **Remove this dish**, then "If nobody chooses in time, the dish stays on your order." | US6.2 (AC6.2.4), US6.4 |
| `loading` | Skeleton pills and cards. | US2.2 |
| `reconnecting` | The amber banner "Reconnecting… live updates will catch up." On reconnect the Menu catches up, a special that launched meanwhile included. | US5.2 (AC5.2.4) |

### 2. Cart (`cart.html`), changed

**Layout**
- The heading is **Your cart**.
- Each line shows:
  - the illustration;
  - the name, with its options underneath (for example "Hot · No onions");
  - "$x each" and the line amount;
  - a − / + stepper with 44 px buttons.
- A frosted **Total · N items $xx.xx** card with **Place order** sits above the tab bar. The 🛎 button sits above it.

| State id | What it shows | Stories |
|---|---|---|
| `cart` | Crispy Calamari $8.00, plus two separate lines for **Chicken Burger · Mild** and **Chicken Burger · Hot · No onions** at $13.50 each. Total $35.00. | US3.2 (AC3.2.1) |
| `allergy-warning` | The dialog **This order has something you're allergic to**: "Before we send it to the kitchen:" then "**Iced Coffee** contains **milk**", with **Go back** (first, focused) and **Order anyway**. | US4.3 |
| `special-ended` | The Truffle Tagliatelle line (with Extra parmesan, $17.50) is greyed, with "⊘ No longer available" and "Not in your total", and has a **Remove** button. The total is $8.00. | US5.4 (AC5.4.3) |
| `special-refused` | The alert **Only 2 Truffle Tagliatelle are left**: "Nothing was placed. Lower the quantity to 2 or fewer and press Place order again." The line shows "★ 2 left", a quantity of 3, and + disabled. | US5.3 (AC5.3.2) |
| `line-limit` | The notice **An order holds at most 12 lines**: "Place this order first, then start another one for the rest." | US3.2 (AC3.2.4) |
| `empty` | **Your cart is empty**, **Browse the menu**, and Place order disabled with "Add an item to place an order." The same words as v1. | US2.2 |
| `placed` | **Order placed**, a large serif **Order #16**, **See My orders** and **Back to the menu**. | US2.2 |

### 3. My orders (`my-orders.html`), changed

**Layout**
- The heading is **My orders**, with "● Live".
- One card per order, newest first. Each card shows:
  - its number in serif and how long ago it was placed;
  - the status chip and the three-step progress bar, as in v1;
  - the lines with their options underneath, and the total.
- Only a Pending order has **Cancel order**, as in v1.

| State id | What it shows | Stories |
|---|---|---|
| `orders` | Three orders: <ul><li>**#18**, Pending: two burgers with different options and Calamari, $35.00.</li><li>**#17**, Preparing: **Chicken Burger ⇄ Changed**, "Medium · in place of Mushroom Risotto, which ran out", plus a Large Fresh Lemonade, $18.50.</li><li>**#15**, Completed: Garden Soup, and Margherita Pizza struck through with "✕ Removed: unavailable", $5.50.</li></ul> | US3.3, US6.3, US6.5 |
| `chosen-elsewhere` | The notice **Someone at your table already chose**: "Mushroom Risotto was swapped for Chicken Burger · Medium. Your order is up to date." | US6.5 (AC6.5.4) |
| `closed-rate` | **This table was closed** (v1's words), then **How was your meal?** ("One tap per dish. You can change your mind."). One row per dish on the bill: Crispy Calamari, Chicken Burger, Fresh Lemonade and Garden Soup. Each row has three 56 × 52 px smiley buttons labelled **Happy**, **Neutral** and **Unhappy**. The removed Margherita Pizza is not listed. **Start a new order** follows. | US10.1 |
| `rated` | The same card with taps shown as chosen (Calamari Happy, Burger Unhappy, Lemonade Neutral) and "Thanks! 3 of 4 dishes rated." | US10.1 (AC10.1.2) |
| `empty` | **No orders yet**, as in v1. | US2.2 |
| `reconnecting` | The banner and a "⟳ Reconnecting" chip, as in v1. | US2.2 |

### 4. Staff sign-in (`staff-pin.html`), new

A centred card on v1's staff background: 🔒, **Staff sign-in**, then "Enter the staff PIN to open the kitchen board." Below that are 6 dots, a message line, a 3 × 4 number pad with 72 × 56 px keys (1 to 9, **Clear**, 0, **⌫**), and **Sign in**. Typing digits on a keyboard fills the same dots.

| State id | What it shows | Stories |
|---|---|---|
| `pin` | Empty dots; **Sign in** disabled until 4 digits. | US1.2 |
| `typing` | 3 dots filled. | US1.2 |
| `wrong` | The dots shake once, then "That PIN isn't right. 3 tries left before a short wait." | US1.4 |
| `locked` | ⏳, "Too many wrong PINs. Try again in 24 seconds.", with every key and Sign in disabled. | US1.4 (AC1.4.1) |
| `expired` | **Please sign in again**: "Your sign-in on this device has ended. Enter the staff PIN to carry on." | US1.2 (AC1.2.4) |

### 5. Kitchen board (`kitchen-board.html`), v1 look with additions

v1's header, table cards, tickets, chips and buttons are unchanged (`staff-v1.css`). v2 adds:
- **A staff tab row** under the header: **Kitchen board · ★ Specials · Sales · Ratings**, with **Sign out** at the right.
- **A chime switch** in the header: "🔔 Chime on" or "🔕 Chime muted".
- **Options** under each ticket line, for example "Hot · No onions".
- **Per-line marks:** each line of a Pending or Preparing ticket has small **Unavailable** and **Delayed** buttons. They look 28 px tall and keep a 44 px touch area.
- **Wait time** on each open ticket: "0 min" or "4 min". After 10 minutes it shows **⏳ Waiting long · 11 min** (amber chip, amber left edge), and after 20 minutes **⏰ Late · 21 min** (red chip, red left edge).
- **Calls:** a calling table's card gets a dark ring that pulses, and one dark chip per call: **🛎 Waiter** and/or **🧾 Bill**, each with **Done**.
- **⇄ Changed** on a swapped line, with "was Mushroom Risotto" under it.

| State id | What it shows | Stories |
|---|---|---|
| `board` | <ul><li>Table 2 calls the waiter.</li><li>Table 7 has both calls open.</li><li>Table 3's #16 is Late at 21 min.</li><li>Table 5 has the new #18 (★ New, highlighted for 10 s) and #17, Waiting long at 11 min, with a Changed line.</li><li>Table 9's #12 is 4 min old, with options.</li></ul> | US3.3, US6.1, US7.2, US8.2, US9.1 |
| `marked` | Mushroom Risotto marked **⊘ Unavailable** on Table 3 and Table 9, each line showing "⏳ Asked table · 4:58". Table 9's Margherita Pizza was marked **⏳ Delayed** earlier (amber button, "⏳ Asked table · 3:20"). The toast reads **Mushroom Risotto marked unavailable**: "Tables 3 and 9 are choosing what to do. It now shows Sold out on the Menu." | US6.1 |
| `muted` | "🔕 Chime muted" is switched on, and new order #20 is still highlighted. | US7.2 (AC7.2.2) |

### 6. Table bill (`table-bill.html`), v1 look with additions

AC3.3.4 and FR12.3 name the option lines and the "Changed" mark. Three more additions come from other choices and requirements, and are accepted here as additions to the bill: the staff tab row (the team's Q4), the removed-dish line (FR8.5: a removed dish is not charged), and the closing note, which now names removed dishes for the same reason. Everything else looks as in v1. The additions are:
- option lines under each item;
- a **⇄ Changed** line, "Medium · was Mushroom Risotto ($14.00)";
- a removed dish shown struck through, with "✕ Removed: unavailable · not charged" and $0.00;
- the closing note now reads "Cancelled orders and removed dishes are left off the bill.";
- the staff tab row.

| State id | What it shows | Stories |
|---|---|---|
| `open` | Table 5: #18 Pending $35.00, #17 Preparing $18.50, #15 Completed $5.50, for a total of **$59.00**. **Close table** is disabled, with v1's reason. | US3.3 (AC3.3.2, AC3.3.4), US6.3, US6.4 |

### 7. Specials (`specials.html`), new

The page heading is **Launch a chef's special**: "It appears on every open Menu within 2 seconds, with a countdown and the portions left. One special runs at a time."

| State id | What it shows | Stories |
|---|---|---|
| `choose` | Three cards, one per special, each with its illustration, category, price, preparation time and allergens. Truffle Tagliatelle is picked. Below is the form: **How long it runs** (30, "5 to 120 minutes"), **How many portions** (10, "1 to 99") and **★ Launch Truffle Tagliatelle**. | US5.1 (AC5.1.1, AC5.1.2) |
| `range` | 200 minutes entered. The field is outlined red with "The time must be 5 to 120 minutes." | US5.1 (AC5.1.3) |
| `running` | A gold-ringed panel: **★ Running now · on every Menu**, Truffle Tagliatelle, **24:12** Time left, **7** Portions left of 10, **3** Ordered. | US5.1, US5.3 |
| `busy` | The alert **Truffle Tagliatelle is already running**: "Only one special runs at a time. Mango Passion Pavlova was not launched." | US5.1 (AC5.1.4) |

### 8. Sales (`sales.html`), new

| State id | What it shows | Stories |
|---|---|---|
| `days` | **Past visits and sales**: "The last 30 days, by the restaurant's local day. A visit counts on the day its table was closed." <ul><li>A **Takings by day** bar chart covers 10 Nov to 9 Dec, with today highlighted. It is labelled as also being in the table, so the chart is never the only way to read a figure.</li><li>A **Day by day** table follows, newest first: Day (a link), Visits, Takings, Best sellers, and Avg. order to Completed. A day opens from its row; the chart's bars are for reading only.</li><li>Sun 6 Dec shows 0 visits, $0.00 and "n/a". Thu 3 Dec shows 2 visits, $0.00 and "n/a" because every order was cancelled.</li></ul> | US11.1 |
| `day` | **Tue 8 Dec** with "← All days": "7 visits · $455.00", and a table of Table, Opened, Closed and Total. | US11.2 (AC11.2.1) |
| `no-visits` | **There were no visits that day**: "No table was closed on Sun 6 Dec." | US11.2 (AC11.2.2) |

### 9. Ratings (`ratings.html`), new

| State id | What it shows | Stories |
|---|---|---|
| `ratings` | **Today's ratings · Wed 9 Dec**, with the score rule in words. <ul><li>**👍 Best today:** Crispy Calamari +100%, Fresh Lemonade +60%, Margherita Pizza +33%.</li><li>**👎 Worst today:** Chicken Burger −50%, Garden Soup 0%, Margherita Pizza +33%. With only 5 ranked dishes, one can be in both lists.</li><li>**Every rated dish today** lists the Happy, Neutral and Unhappy counts. Lemon Cheesecake, with 1 rating, is "not ranked".</li></ul> | US10.2 |
| `not-enough` | **Not enough ratings yet**: "Best and worst appear once at least 2 dishes have 2 or more ratings today." The counts table still shows. | US10.2 (AC10.2.3) |

## Dish Facts Shown in the Mockups

The mockups need real allergens, options and preparation times. These are the values the mockups show, proposed for Functional Design, which names the final groups (FR4.2). They meet FR4.2's minimums:
- every Main has a spice level;
- every Drink has a size;
- Tomato Bruschetta (a Starter) and Chicken Burger and Margherita Pizza (Mains) have several-choice groups.

Prices are v1's.

| Dish | Price | Prep | Allergens | Options |
|---|---|---|---|---|
| Tomato Bruschetta | $6.50 | 8 min | Gluten | Extras (any): No garlic +$0.00, Extra basil +$0.50 |
| Crispy Calamari | $8.00 | 10 min | Molluscs, Gluten, Eggs | none |
| Garden Soup | $5.50 | 6 min | Celery, Gluten | none |
| Margherita Pizza | $12.00 | 14 min | Gluten, Milk | Spice level (1): Mild, Medium, Hot; Extras (any): Extra cheese +$1.50, No basil +$0.00 |
| Chicken Burger | $13.50 | 15 min | Gluten, Eggs, Mustard, Sesame | Spice level (1); Extras (any): No onions +$0.00, Extra cheese +$1.50, Add bacon +$2.00 |
| Mushroom Risotto | $14.00 | 18 min | Milk, Celery | Spice level (1) |
| Chocolate Lava Cake | $7.00 | 12 min | Gluten, Eggs, Milk, Soya | none |
| Lemon Cheesecake | $6.50 | 3 min | Gluten, Eggs, Milk | none |
| Vanilla Ice Cream | $4.50 | 2 min | Milk, Eggs | none |
| Fresh Lemonade | $4.00 | 3 min | none | Size (1): Regular, Large +$1.00 |
| Iced Coffee | $4.50 | 3 min | Milk | Size (1): Regular, Large +$1.00 |
| Sparkling Water | $3.00 | 1 min | none | Size (1): Small, Large +$1.00 |
| ★ Truffle Tagliatelle (special, Mains) | $16.00 | 15 min | Gluten, Eggs, Milk | Spice level (1); Extras (any): Extra parmesan +$1.50 |
| ★ Spiced Lamb Flatbread (special, Mains) | $15.00 | 14 min | Gluten, Sesame, Milk | Spice level (1) |
| ★ Mango Passion Pavlova (special, Desserts) | $8.50 | 5 min | Eggs, Milk | none |

With these facts, the recovery example works as FR8.2 says. When Mushroom Risotto ($14.00, 18 min) is unavailable, Margherita Pizza ($12.00, 14 min) and Chicken Burger ($13.50, 15 min) both qualify. A phone with a milk allergy sees only Chicken Burger. When Margherita Pizza is delayed, no Main is both as quick and as cheap, so no alternative is offered.

## Coverage of the Stories and Requirements

| Story | Screen and state | Requirements |
|---|---|---|
| US1.1 Start the app with a staff PIN | No screen: the PIN comes from the terminal; it opens `staff-pin` `pin` | FR1.3, NFR2, NFR9 |
| US1.2 Sign in to the staff screens | Staff sign-in `pin`, `typing`, `expired`; diner screens show no PIN | FR1.1, FR1.4, FR1.6 |
| US1.3 Staff actions refused without sign-in | Staff sign-in shows in place of every staff page, with no order data | FR1.2, NFR2 |
| US1.4 Wrong PINs make the device wait | Staff sign-in `wrong`, `locked` | FR1.5 |
| US1.5 Sign out | "Sign out" in the staff tab row of every staff screen, which leads to `pin` | FR1.4 |
| US2.1 Upgrade v1's data | No screen of its own: the dish facts above, and the v1 bill unchanged in `table-bill` | FR4.1 to FR4.4, FR5.6, FR13 |
| US2.2 Order on diner screens with the new look | Every Menu, Cart and My orders state; the design system in `index.html` | FR12.1, FR12.2, FR12.4, NFR3 |
| US3.1 Choose options for a dish | Menu `options` | FR5.1, FR5.2, NFR6 |
| US3.2 Order the same dish twice | Cart `cart`, `line-limit` | FR5.3, FR5.5 |
| US3.3 See the options on the ticket and the bill | Kitchen board `board`; Table bill `open`; My orders `orders` | FR5.4, FR12.3 |
| US4.1 Set my allergies once | Menu `service`, `allergies` | FR6.1 |
| US4.2 See unsafe dishes marked | Menu `menu`, `two-allergens`, `no-allergies`, `options`, `special` | FR6.2, FR6.4 |
| US4.3 Be warned before ordering something unsafe | Cart `allergy-warning` | FR6.3 |
| US5.1 Launch a special | Specials `choose`, `range`, `running`, `busy` | FR7.1, FR7.5 |
| US5.2 See the special on the Menu | Menu `special`, `reconnecting` | FR7.2, NFR1 |
| US5.3 Portions go down | Menu `special` ("7 left"); Specials `running`; Cart `special-refused` | FR7.3, NFR8 |
| US5.4 The special ends | Cart `special-ended`; Menu `menu` (no special card) | FR7.4 |
| US6.1 Mark a dish unavailable or delayed | Kitchen board `board`, `marked`; Menu `no-allergies` (Sold out) | FR8.1 |
| US6.2 See safe alternatives | Menu `recovery`, `recovery-folded`, `recovery-delayed` | FR8.2, FR8.3, FR8.7 |
| US6.3 Swap with one tap | Menu `recovery`; My orders `orders`; Kitchen board `board`; Table bill `open` | FR8.4, FR8.8 |
| US6.4 Remove the dish or keep waiting | Menu `recovery`, `recovery-delayed`; Table bill `open` | FR8.5 |
| US6.5 When nobody answers | My orders `orders` ("Removed: unavailable"), `chosen-elsewhere`; Kitchen board `marked` | FR8.6, FR8.7 |
| US7.1 Be told when my order is ready | Menu `ready` | FR2.1, FR2.3 |
| US7.2 Be alerted to a new order | Kitchen board `board`, `muted` | FR2.2 |
| US8.1 Call the waiter or ask for the bill | Menu `service`, `called` | FR9.1, FR9.2 |
| US8.2 Answer a call | Kitchen board `board` (calls with Done) | FR9.2 to FR9.4 |
| US9.1 See which orders wait too long | Kitchen board `board` | FR10.1 to FR10.3 |
| US10.1 Rate my dishes | My orders `closed-rate`, `rated` | FR11.1, FR11.4 |
| US10.2 See today's best and worst | Ratings `ratings`, `not-enough` | FR11.2, FR11.3 |
| US11.1 See how each day went | Sales `days` | FR3.1, FR3.3, FR3.4 |
| US11.2 Open a day | Sales `day`, `no-visits` | FR3.2 |

- **NFR3** (accessibility) is designed in `accessibility-checklist.md`.
- **FR12.4** (design match) is what these files are for. The words each mockup-match spec checks are listed in `interaction-spec.md` under "Text the App Must Match".

## Design Rules Applied

The team's screen design rules apply in v2 as in v1.

- **Bottom tab bar:** Menu, Cart and My orders are fixed at the bottom. The current tab is highlighted and Cart shows its count.
- **Above the tab bar:** "View cart" on the Menu and "Place order" on the Cart sit just above the tab bar. The 🛎 button sits above them, and a folded recovery offer takes their place.
- **Category pills:** they stay at the top, scroll smoothly to their category, and the pill on screen is filled in. "★ Special" joins them only while a special runs.
- **"+ Add" pill:** it looks 32 px tall and keeps a 44 px touch area.
- **The design change** is made once, as the design system in `design-system.css` (FR12.1). Every changed diner screen and new diner sheet uses only its values.
- **The staff screens keep v1's look.** The new staff pages use v1's colours, with the same component shapes.
- **Motion:** sheets rise, the ready banner drops, the special card pops in, and tickets glow and pulse. Every animation and smooth scroll stops when the device asks for reduced motion.
- **Not wireframes:** the mockups use the real look, real dish illustrations and the real seed menu.

## Assumptions & Open Questions

Every choice above came from a question the team answered (Q1 to Q14). The points below are details no question covered. Each was decided with the recommended option and can be changed at the gate.

- The day page from Sales is its own address, `/staff/sales/<date>`, with "← All days". Q14 chose the chart and the table, and the day page follows the earlier recommendation.
- The 🛎 button shows on every diner tab, except on the "This table was closed" card and while the Menu is loading.
- The PIN screen shows 6 dots whatever the PIN's length, and "Sign in" turns on at 4 digits, so the screen never gives away how long the PIN is.
- A recovery offer's countdown is shown to the diner. On the kitchen ticket it shows as "⏳ Asked table · m:ss".
- The bill shows a removed dish struck through at $0.00 with "not charged", so staff can see why a dish is missing.
- The dish facts and the three specials above are the mockups' proposal. Functional Design confirms them.
