# Code Generation Plan: U2 `u2-diner-screens`

## Summary

- Builds: the diner's Menu (category pills, item cards, "+ Add", sold-out, cart summary), Cart (stepper, sold-out lines, Place order with every answer) and My orders (live status, Cancel order) screens, inside U1's diner shell.
- Touches: only U2's files: `client/src/screens/diner/{Menu,Cart,MyOrders}Screen.tsx` and their `.css`, the new folder `client/src/screens/diner/parts/`, `test/u2-diner-screens/` and `e2e/u2-diner-screens/`. No file of U1 changes, and `package.json` is not changed.
- Tests: about 30 Vitest tests of the screens' logic in `test/u2-diner-screens/`, and Playwright browser tests (menu and cart, placing, My orders live and cancel, plus the mockup match) in `e2e/u2-diner-screens/`.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Design: `functional-design/rules.md` (BR1.1 to BR4.3), `functional-spec.md` and `frontend-components.md` for this Unit.
- Contracts C1, C3, C4 and C6: `contract-summary.md`. The Unit's scope: `unit-of-work.md` and `unit-of-work-story-map.md` (U2 finishes US1.1 to US2.2).
- The refined mockups `menu.html`, `cart.html` and `my-orders.html`, and `interaction-spec.md`.
- U1's shell and stores: `construction/u1-walking-skeleton/code-generation/code-summary.md`.
- Project rules: the bottom tab bar and sticky category pills, Playwright tests and the mockup match, ports and `DB_FILE` from the environment (this Bolt uses `E2E_PORT` 4100).

## Tech Choices

| Need | Choice | Why |
|---|---|---|
| Screens | React 18 function components on U1's shell (`HeaderSlot`, `useShellEvents`, `useShellLive`, `useCart`) | Contract C6: one stream per page, one cart store |
| Screen logic | Pure TypeScript modules in `parts/` (`menuView.ts`, `cartView.ts`, `placeOrder.ts`, `ordersView.ts`) | Testable in Vitest's Node environment with no new package, and inside the coverage set (`client/src/**/*.ts`) |
| Component tests | None with a DOM: the rendered screens are proved by Playwright | Adding jsdom or Testing Library would change `package.json`, which U3 builds in parallel; the logic modules carry the rules instead |
| Browser tests | Playwright with Chromium, on `E2E_PORT` | The project rule; WebKit and Chrome are added at Build and Test |

No secrets are needed. The browser tests read `E2E_PORT` and `DB_FILE` from the environment.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "org",
  "ordering": "implement each applicable testable layer, then write and run that layer's tests.",
  "scope": "dpl-workshop",
  "test_strategy": "standard",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "project",
      "text": "These notes add to the methodology the framework sets; they don't change it.\n- **Browser tests:** besides unit and integration tests, every Unit adds Playwright tests in `e2e/<unit>/` for its main flows. The walking skeleton installs Playwright with Chromium.\n- **Verification command:** `npm test && npm run test:e2e`.\n  - `npm test` writes `test-results/unit.json` and `coverage/coverage-summary.json`.\n  - `npm run test:e2e` writes `test-results/e2e.json`.\n  - The workshop dashboard reads these files.\n- **Mockup match:**\n  - Every Unit adds `e2e/<unit>/mockup-match.spec.ts`. For each refined mockup the Unit builds, it sets up the same state and checks that the screen shows the mockup's headings, labels, buttons, messages and status words.\n  - It saves the mockup and app screenshots side by side in `test-results/mockup-match/<unit>/`.\n  - Parts that a later Unit owns are left out of the comparison and listed.\n- **Browsers checked at Build and Test:**\n  - Chromium, the installed Google Chrome, and WebKit (Safari's engine).\n  - Firefox is not installed or tested.\n  - Build and Test also adds a keyboard-only test of the whole journey, for NFR6.\n- **Ports and database:** every port and the SQLite database file come from environment variables, so Bolts built in parallel never share either:\n  - `PORT`, default 3000: the app the team uses, in the main folder only.\n  - `E2E_PORT`, default 3100: the browser tests. Specs that need their own server use `E2E_PORT` + 100 and + 200 (3200 and 3300 by default).\n  - `DB_FILE`: the database file.\n  - Each parallel Bolt runs its tests with its own `E2E_PORT`: 4100, 5100, 6100 and 7100, in batch order. It also uses its own `DB_FILE` inside its worktree.\n- **A flaky test** is fixed in the test code; a threshold is never lowered.\n- **Manual test cases (written at User Stories, run at each Unit's sign-off).** (Added by the facilitator on 2026-11-24.)\n  - **How many:** every story gets 1 manual test case, and a second one only for an error or edge case that matters to the user. Never more than 2 per story.\n  - **Where:** in `stories.md`, right after the story's acceptance criteria, under a line \"Manual test cases:\". Each test case is a bullet item, never a heading, so story counts stay right.\n  - **Numbering:** `MT<story number>.<n>`, so US1.1's test cases are MT1.1.1 and MT1.1.2.\n  - **What each one holds:**\n    - a short title and the acceptance criteria it covers;\n    - **Before:** the starting state, set up by hand in the browser (for example \"place an order from `/table/5` first\"). Never by editing the database or calling the API;\n    - **Steps:** at most 6 numbered steps, one action each, with the real page (`/table/<id>` or `/staff`);\n    - **Expected:** what the person sees on screen when it passes.\n  - **Written for a person:** no code and no tools besides the browser. Phone width means the browser's device mode.\n  - **Questions:** writing them adds no questions; User Stories still asks none. At the User Stories gate the AI says how many manual test cases it wrote.\n  - **Which Unit runs them:** the Unit that finishes the story, from the Units Generation story map. A story split across Units is tested at the last of them.\n  - **At each Unit's sign-off:**\n    - In step 4 of the Unit checkpoint routine, the AI's step-by-step test instructions are that Unit's manual test cases, each with its ID, Before, Steps and Expected. For the parallel Bolts, they come grouped by Unit.\n    - The team runs each one in the browser, then replies \"Approve\" when all pass, or \"Request Changes\" naming the failed IDs and what they saw.\n    - A failed manual test case is handled like a bug the tests caught: fixed, given its own \"regression: …\" automated test, and listed in the Unit's `code-summary.md`. The AI runs the checkpoint routine again, then asks the team to rerun the failed test cases.\n  - **Build and Test:** its test instructions list every manual test case, grouped by Unit, as the final hand check of the whole app."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:199613a3caee81ccc0ee0ef2314db2582a535568a49cff44c2465ab97016374e",
  "contract_sha256": "sha256:6e042d69cc94d678b3db0029e1065ab4f399944dec047bb082d8edfa475c7ba1"
}
```

The methodology is test-after: implement each layer, then write and run its tests. U2 is a screen-only Unit, so the data model, repository and API layers are U1's and are not touched here; U2's testable layers are its screen logic (business logic on the client) and its rendered screens (frontend behavior). The 80% line threshold in `vitest.config.ts` stays as it is and is checked on the full suite by `npm test`.

## Steps

### Step 1: Structure (all U2 stories)

- [ ] Create `client/src/screens/diner/parts/` and the test folders `test/u2-diner-screens/` and `e2e/u2-diner-screens/`.
- [ ] Read U1's shell exports (`ShellContext.tsx`), the cart store (`cartStore.ts`), the API client and the design tokens, and use them as they are.

### Step 2: Test runner (all U2 stories)

- [ ] The runners are U1's (`vitest.config.ts`, `playwright.config.ts`). Confirm `npx vitest run test/u2-diner-screens` and `npx playwright test e2e/u2-diner-screens` start with `E2E_PORT=4100` and this worktree's own `DB_FILE`.

### Step 3: Screen logic: implement (US1.1 to US2.2; BR1.x, BR2.x, BR3.x)

- [ ] `parts/format.ts`: money as "$x.xx", "N item(s)", time ago ("just now", "N min ago").
- [ ] `parts/menuView.ts`: group items by category in menu order; "+ Add" off for a sold-out item or a line at 20; "✓ N in cart"; apply `item.availability_changed` to one item (BR1.1 to BR1.7).
- [ ] `parts/cartView.ts`: join cart lines to menu items; mark sold-out lines; count and total without sold-out lines; whether "Place order" is enabled and its hint "Remove the sold-out items to place your order." (BR2.1 to BR2.7).
- [ ] `parts/placeOrder.ts`: turn every answer of `POST /api/tables/:id/orders` into the next screen state: placed (201/200), ITEM_SOLD_OUT ("<Item> just sold out" and "We took it out of your cart. Nothing was placed yet: check your cart and press Place order again."), TABLE_CLOSED (`resetForClosedTable`), no answer or 500 ("Your order wasn't placed", "We couldn't reach the kitchen. Your cart is kept: check your connection and try again." and "Try again" with the same key), other (the server's sentence) (BR2.8 to BR2.12).
- [ ] `parts/ordersView.ts`: newest first; add or replace one order from a live event; progress step per status; cancel allowed only while Pending; STATUS_CONFLICT gives "Order #<n> can't be cancelled" with "The kitchen has already started preparing it." (BR3.1 to BR3.5).

### Step 4: Screen logic: write and run its tests

- [ ] `test/u2-diner-screens/menu-view.test.ts` (6 tests): grouping and order, sold-out disables "+ Add", the 20 limit, "✓ N in cart", a live availability change, a name holding markup stays plain text.
- [ ] `test/u2-diner-screens/cart-view.test.ts` (7 tests): count and total, sold-out lines left out of the total, all lines sold out disables "Place order" with its hint, an empty cart, a restored cart with an item now sold out, stepper limits 1 and 20, removing the last line.
- [ ] `test/u2-diner-screens/place-order.test.ts` (8 tests): 201, a 200 replay, ITEM_SOLD_OUT naming the item and keeping the rest, TABLE_CLOSED, no answer, 500, another refusal with the server's sentence, the key kept for "Try again" and cleared after success.
- [ ] `test/u2-diner-screens/orders-view.test.ts` (7 tests): newest first, a live status change replaces one order, an unknown order is added, Cancelled has no button, cancel only while Pending, STATUS_CONFLICT wording, time ago.
- [ ] Run `npx vitest run test/u2-diner-screens` until every test passes.

### Step 5: Screens: implement (US1.1 to US2.2; BR1.x to BR4.x; contract C6)

- [ ] `parts/`: `CategoryPills`, `MenuItemCard` (image left, name, description, price row with the "+ Add" pill at the far right: 32 px look, 44 px touch area), `CartSummaryBar`, `CartLine`, `QuantityStepper`, `PlaceOrderBar`, `OrderCard`, `StatusChip`, `Notice`, `EmptyState`, `PlacedPanel`.
- [ ] `MenuScreen.tsx`: loads the menu at once and on every `stream.reload`; sticky frosted category pills that scroll smoothly to their heading and fill for the category on screen; the summary bar "View cart · N items · $x.xx" in the dock slot; the polite "<Item> added. N items in cart." announcement; "We couldn't load the menu" with "Try again".
- [ ] `CartScreen.tsx`: the lines with steppers or "Remove", the sold-out lines, "Your cart is empty" with "Browse the menu", the Place order bar in the dock slot with "Placing…" and "Try again", the Order placed panel ("The kitchen has your order. Follow its status under My orders."), and the notices from Step 3.
- [ ] `MyOrdersScreen.tsx`: the intro "Everything ordered at Table <n> this visit, newest first." or the reconnecting note "Showing the last status we received. It updates as soon as you're back online."; order cards with status chip, progress bar, lines and subtotal; "Cancel order" with "Cancelling…"; "No orders yet" with "Orders placed at Table <n> show up here, with their status."; a failed cancel reloads the list.
- [ ] The three `.css` files: U1's tokens only; rounded cards with soft shadows, tabular prices, frosted bars, gentle transitions, all motion off under reduced motion; at most 480 px wide, no sideways scroll at 360 px.
- [ ] `data-testid` on every interactive element.

### Step 6: Screens: write and run their browser tests

- [ ] `e2e/u2-diner-screens/menu-cart.spec.ts`: the menu groups and pills; "+ Add" updates the card, the badge and the summary bar; a sold-out item (set through the staff API) shows "Sold out" live within 2 seconds; the stepper and the 20 limit; the cart kept across a reload; 360 px with no sideways scroll.
- [ ] `e2e/u2-diner-screens/place-order.spec.ts`: placing shows "Order placed" with its number; an item sold out after it was added gives the "just sold out" notice and nothing placed; the stream down at placing (route aborted) gives "Your order wasn't placed" and "Try again" places it once.
- [ ] `e2e/u2-diner-screens/my-orders.spec.ts`: a placed order shows Pending and moves to Preparing live within 2 seconds when staff move it; "Cancel order" cancels a Pending order; a cancel after the kitchen started gives "Order #<n> can't be cancelled".
- [ ] `e2e/u2-diner-screens/mockup-match.spec.ts`: for each state of `menu.html`, `cart.html` and `my-orders.html`, set up the same state, check the mockup's headings, labels, buttons, messages and status words, and save the mockup and app screenshots side by side in `test-results/mockup-match/u2-diner-screens/`. The shell parts are U1's and are already matched; nothing on these screens belongs to a later Unit.
- [ ] Run `npx playwright test e2e/u2-diner-screens` with `E2E_PORT=4100` and this worktree's `DB_FILE` until every test passes, and look at every screenshot pair.

### Step 7: Environment and build

- [ ] No configuration changes. Run `npm run build` to confirm the screens compile, then `npx vitest run test/u2-diner-screens` and `npx playwright test e2e/u2-diner-screens` once more.

### Step 8: Documentation and traceability

- [ ] Write `code-summary.md`: what was built, the test results, and "Bugs found by the tests and fixed" (each with its "regression: …" test).
- [ ] Write `source-manifest.json` and `traceability.json` for this Unit.

## Story Traceability

| Story | Steps |
|---|---|
| US1.1 | 3, 4, 5, 6 (menu groups, category pills) |
| US1.2 | 3, 4, 5, 6 (sold out, live) |
| US1.3 | 3, 4, 5, 6 ("+ Add", the Cart screen) |
| US1.4 | 3, 4, 5, 6 (restored cart, sold-out line) |
| US1.5 | 3, 4, 5, 6 (Place order, Placing…, Order placed, not placed) |
| US1.6 | 3, 4, 5, 6 (just sold out) |
| US2.1 | 3, 4, 5, 6 (My orders, live status, reconnecting note) |
| US2.2 | 3, 4, 5, 6 (Cancel order, cancel refused) |

## Assumptions & Open Questions

- The rendered screens are tested in the browser rather than with a DOM test library, so `package.json` stays unchanged while U3 is built in parallel. The rules live in the `parts/*.ts` logic modules, which the Vitest tests cover.
- Server states that a diner cannot reach by hand in a browser test (a sold-out mark, a status move) are set through the staff API, which U1 built.
