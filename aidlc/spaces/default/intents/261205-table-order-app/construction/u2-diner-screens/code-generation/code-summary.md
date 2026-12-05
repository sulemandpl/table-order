# Code Summary: U2 `u2-diner-screens` (Bolt 2)

The diner's Menu, Cart and My orders screens, built on the walking skeleton (U1) without changing any U1 file or `package.json`. Built in the worktree `.aidlc/worktrees/bolt-9ae8df96_u2-diner-screens`, with `E2E_PORT=4100` and the database `test-results/e2e-db/u2.db`.

## What was built

| File | What it does |
|---|---|
| `client/src/screens/diner/MenuScreen.tsx` | The Menu: the 4 categories, sticky category pills that scroll smoothly to their heading and fill for the category on screen, "+ Add" with the polite "<Item> added. N items in cart." announcement, sold-out items changing live, the "View cart · N items · $x.xx" bar in the dock, loading and "We couldn't load the menu" with "Try again" |
| `client/src/screens/diner/CartScreen.tsx` | The Cart: lines with steppers (1 to 20) or "Remove", sold-out lines left out of the total, "Your cart is empty", the Place order bar with "Placing…" (one request, however many presses), the Order placed panel, and the notices for just sold out, table closed, not placed ("Try again" with the same key) and other refusals |
| `client/src/screens/diner/MyOrdersScreen.tsx` | My orders: the visit's orders newest first, kept live from the stream, status chip and progress bar, "Cancel order" while Pending with "Cancelling…", "Order #n can't be cancelled" when the kitchen got there first, "No orders yet", the reconnecting note |
| `client/src/screens/diner/*.css` | U1's tokens only: rounded cards, soft shadows, frosted bars, gentle transitions; all motion off under reduced motion; no sideways scroll at 360 px |
| `parts/format.ts`, `parts/menuView.ts`, `parts/cartView.ts`, `parts/placeOrder.ts`, `parts/ordersView.ts` | The screens' rules as plain functions, covered by Vitest |
| `parts/useMenu.tsx` | Loads the menu, reloads it on `stream.reload`, drops stale answers, keeps availability changes heard during a load, keeps the shown menu if a reload fails. It is a React hook, so it lives in a `.tsx` file and is proved by the browser tests |
| `parts/common.tsx`, `parts/menuParts.tsx`, `parts/cartParts.tsx`, `parts/orderParts.tsx` | The components: Notice, EmptyState, Announcer, CategoryPills, MenuItemCard, CartSummaryBar, QuantityStepper, CartLine, PlaceOrderBar, PlacedPanel, StatusChip, OrderCard and the loading skeletons |
| `test/u2-diner-screens/` | 4 Vitest files (34 tests) and shared fixtures |
| `e2e/u2-diner-screens/` | 4 Playwright files (34 tests) and helpers |

## Test results

Counts after the review fixes (see "Review findings fixed"):

- **Unit (Vitest):** 34 U2 tests pass (menu-view 9, cart-view 7, place-order 10 against U1's real cart store, orders-view 8). The whole suite: 114 tests pass.
- **Coverage:** 94.63% lines for the whole project, over the 80% floor. U2's logic modules reach 99.27% lines: `cartView.ts`, `format.ts`, `menuView.ts` and `placeOrder.ts` 100%, `ordersView.ts` 97.72%.
- **Browser (Playwright, Chromium):** 34 U2 tests pass (59 with U1's specs in the swarm check):
  - `menu-cart.spec.ts`: 9 tests;
  - `place-order.spec.ts`: 5 tests;
  - `my-orders.spec.ts`: 4 tests;
  - `mockup-match.spec.ts`: 16 cases.
- **Build:** `npm run build` compiles; `tsc` is clean.

## Mockup match

16 states are compared with `menu.html`, `cart.html` and `my-orders.html`:
- **menu.html:** menu, loading, reconnecting, at-limit;
- **cart.html:** cart, empty, limit, sold-out line, sold out on placing, failed, placing, placed;
- **my-orders.html:** orders, empty, late cancel, reconnecting.

The side-by-side screenshots are in `test-results/mockup-match/u2-diner-screens/`, with `left-out.json`. Every pair was looked at.
- **Difference fixed in this Unit:** with "Order #n can't be cancelled" showing, the app also showed the intro line above the orders; the mockup shows the notice in its place. The intro is now hidden while a notice shows.
- **Known difference for U1 (review finding 4):** on the sold-out-line state, the shell's Cart badge counts the sold-out item too (5, where the mockup shows 4). The badge is U1's (`client/src/shell/DinerShell.tsx`, which counts every line through `cartCount`); U2 does not change it. It is left for a U1 change.
- **Difference decided at review (finding 1):** on the "Not placed" state, the app adds the hint "Your order is being sent. You can change it once it goes through or is refused." above the lines, and the steppers are greyed out, because the cart is locked. The mockup's notice wording is unchanged.

## Review findings fixed

The code review was NOT-READY with one Major and three Minor findings. The team's coordinator decided the Major fix.

1. **Major: an edit made while an order was being sent could be lost.**
   - **What went wrong:**
     - While "Placing…" was out, the cart stayed editable, and `finishSubmission(order)` then emptied it, so "Order #n" showed without the edited item.
     - After no answer, the kept key was reused, and the server replays the first order for a reused key, so an edit followed by "Try again" was silently dropped.
   - **What changed:** this changes the screen behaviour described in BR2.8. The cart is now locked whenever a send is unsettled, that is while U1's cart store holds a submission key.
     - **The lock:** `client/src/screens/diner/parts/placeOrder.ts`, lines 11-35, has `LOCKED_HINT`, `cartLocked` and `lockedView`. The key is set at "Place order", kept after no answer or a 500, and cleared only when the send settles: placed, sold out, table closed, or another refusal. Lines 117-119 make another refusal clear the key, so the cart unlocks.
     - **The Cart:** `client/src/screens/diner/CartScreen.tsx`:
       - lines 46-49 work out the lock;
       - lines 74 and 84 make Remove and the steppers do nothing while it holds;
       - lines 90-93 allow "Try again" on a locked cart;
       - lines 181-185 show the hint above the lines;
       - lines 197-207 turn "Add more" off;
       - lines 220-223 show "Try again" (also after a reload) and drop the bar's own hint while locked.
     - **The cart parts:** `client/src/screens/diner/parts/cartParts.tsx` disables the steppers and Remove (QuantityStepper and CartLine take `locked`).
     - **The Menu:** the Menu's "+ Add" for this table is off and does nothing. This is in `parts/menuView.ts` (`addPillState`, lines 70-79), `parts/menuParts.tsx` (MenuItemCard `locked`) and `MenuScreen.tsx` (lines 77-82).
     - **Styles:** `CartScreen.css`, lines 20-22, style the hint and the switched-off "Add more".
   - **Tests:**
     - "the cart is locked from "Place order" until the send settles, and stays locked after no answer or a 500 (BR2.8)" (`test/u2-diner-screens/place-order.test.ts`).
     - "every definite refusal unlocks the cart; no answer and a 500 do not (BR2.8 to BR2.11)" (`place-order.test.ts`).
     - "turns "+ Add" off while an order from this cart is being sent, keeping its count and "Sold out" (BR2.8)" (`test/u2-diner-screens/menu-view.test.ts`).
     - The refusal test now also checks that the cart unlocks.
     - The browser test "an order being sent can't be changed: while "Placing…" and after no answer the cart and "+ Add" are locked, and "Try again" sends it as it was" (`e2e/u2-diner-screens/place-order.spec.ts`).
2. **Minor: a reload in flight could overwrite a newer live status or cancel result with an older snapshot.**
   - **What changed:** `client/src/screens/diner/parts/ordersView.ts`, lines 84-132, has a reload guard (`beginReload`, `noteChange`, `finishReload`, `eventChange`), as `useMenu` keeps availability changes heard during a load.
     - Live order events and cancel results heard while a reload is out are kept and replayed onto its answer.
     - For each order, the status further along wins, so an order never moves back.
     - `client/src/screens/diner/MyOrdersScreen.tsx` uses it in `fetchOrders`, the live event handler and `updateOrders`.
   - **Test:** "a reload answer older than a live status change or a cancel result does not undo it (BR3.3, BR3.6)" (`test/u2-diner-screens/orders-view.test.ts`).
3. **Minor: the browser test checked only the "+ Add" pill's visible height, not its 44 px touch area (BR1.3).**
   - **What changed:** `e2e/u2-diner-screens/menu-cart.spec.ts` ("the diner screens fit a 360 px phone with no sideways scrolling") now does two checks:
     - it measures the touch area from the `::before` box: at least 44 px tall, around a visible pill of 30 to 43 px;
     - it hit-tests with `elementFromPoint` just inside the touch area's edges above, below, left and right of the pill, and each press must land on the button.
4. **Minor: the Cart badge counts a sold-out line.** This is U1's and needs no change in U2. It is recorded under "Mockup match" above as a known difference for U1.

No threshold or time limit was changed for any of these.

## Bugs found by the tests and fixed

Each one was found by a test, fixed, and given its own regression test. Each regression test was checked to fail without its fix.

1. **The tab bar and "View cart" bar sank to the bottom of a long menu.**
   - **What went wrong:** U1's `tokens.css` loads after `shell.css`, so its mockup rule `.dock { position: absolute }` beat the shell's `.d-dock { position: fixed }`. On a page longer than the screen, the bars were drawn at the end of the page (the tab bar measured 2071 px down instead of 800), not at the bottom of the screen.
   - **Where it was fixed:** `client/src/screens/diner/MenuScreen.css`, lines 4 to 9. A more specific rule, `.d-app > .dock.d-dock { position: fixed; z-index: 30; }`, keeps the U1 files unchanged.
   - **Regression test:** "regression: the "View cart" bar and the tab bar stay fixed at the bottom of the screen on a long menu", in `e2e/u2-diner-screens/menu-cart.spec.ts`.
2. **The Order placed panel drew its icon on a terracotta circle, not the mockup's green one.**
   - **What went wrong:** `tokens.css` rule `.empty .art` beat U2's rule at equal weight.
   - **Where it was fixed:** `client/src/screens/diner/CartScreen.css`, lines 27 to 28 (`.u2-placed.empty .u2-placed-art`).
   - **Regression test:** "regression: the Order placed panel draws its icon on the green circle of the mockup", in `e2e/u2-diner-screens/place-order.spec.ts`. Without the fix it read rgb(248, 233, 225).
3. **While the menu loaded, the skeleton pills were square-cornered, not round.**
   - **What went wrong:** the `tokens.css` rule `.skel { border-radius: 8px }` won.
   - **Where it was fixed:** `client/src/screens/diner/MenuScreen.css`, line 28 (`.pills .skel.u2-skel-pill`).
   - **Regression test:** "regression: while the menu loads, the skeleton pills are round like the pills they stand for", in `e2e/u2-diner-screens/menu-cart.spec.ts`.

Some screenshots caught a fade or a smooth scroll half done. This was fixed in the test code: screenshots are taken with animations disabled, and the at-limit case waits for the scroll to end. No threshold or time limit was changed.

## Notes

- No configuration, U1 file or `package.json` was changed.
- Only the three screens and their `.css` were replaced. Everything else is new, under `parts/`, `test/u2-diner-screens/` and `e2e/u2-diner-screens/`.
- `menu-view.test.ts` has 9 tests where the plan said 6:
  - the filled pill for the category on screen (BR1.2);
  - the wording of money, counts and times (`format.ts`);
  - the review fix's locked "+ Add".

  For the same review fix, `place-order.test.ts` has 10 tests where the plan said 8, and `orders-view.test.ts` has 8 where it said 7.
- Each browser spec uses its own tables, and the specs free them through U1's test hook:
  - menu-cart: tables 1 and 2;
  - place-order: tables 3 and 4;
  - my-orders: table 10;
  - mockup-match: table 5.
- A known trade-off of the cart lock (second review, Minor): if the server keeps answering 500, the cart stays locked with only "Try again". This is on purpose. The first send may already have placed the order under its key, so unlocking the cart could lose an edit or place a second order. The lock ends as soon as a send settles.
