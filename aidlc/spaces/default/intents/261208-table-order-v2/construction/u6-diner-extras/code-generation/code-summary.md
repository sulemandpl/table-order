# Code Summary: U6 `u6-diner-extras`

U6 is Bolt 6 of Table Order v2. It adds, on top of v1 and the U5 foundation:
- the allergy marks on the Menu and the unsafe-dish warning at "Place order";
- the chef's special: the staff "★ Specials" screen, the special card and "★ Special" pill on every open Menu, live portions, and the special ending (staff, sold out or time up), with the Cart's "No longer available" line;
- the "Order #n is ready" banner on every diner tab.

It finishes US4.2, US4.3, US5.1 to US5.4 and US7.1. It adds no database change and no server route: it uses U5's C9, C10, C11 and the live events U5 already sends.

## Sources

- The approved plan `code-generation-plan.md` (Steps 1 to 10) and `unit-test-instructions.md`.
- U6's functional design: `functional-design/functional-spec.md` and `rules.md` (BR12.1 to BR16.2), with the answers [Q1] to [Q7].
- U5's contracts C9 to C15 and its slot mount points (`client/src/slots/`), the user stories (`inception/user-stories/stories.md`).
- The refined mockups `menu.html`, `cart.html`, `specials.html`, `design-system.css` and `staff-additions.css` (`inception/refined-mockups/mockups/`).
- Project rules: ports and database from `PORT`, `E2E_PORT` and `DB_FILE`; the staff PIN only from `STAFF_PIN`; v1's and U5's tests stay; the 80% line floor is never lowered.

## How to run

From the project root:
- U6's unit and integration tests: `npx vitest run test/u6-diner-extras`
- U6's browser tests, on their own port and database: `E2E_PORT=4100 E2E_DB_FILE=test-results/e2e-db/u6.db npx playwright test e2e/u6-diner-extras`
- The whole app, v1, U5 and U6 together: `npm test && npm run test:e2e`

## Files created and modified

### Created (client)
| File | What it does |
|---|---|
| `client/src/allergies/allergyMatch.ts` | Which of a dish's allergens the phone holds, the "Contains …" words, the unsafe dishes of a cart and the Place-order warning (BR12.1 to BR12.5). |
| `client/src/specials/specialView.ts` | The running special from the menu, countdown text and screen-reader label, portions text, live portions (BR13.1 to BR13.4, BR13.7). |
| `client/src/specials/launchDraft.ts` | The launch form: defaults, range checks and messages, server field errors, the "already running" and "End …?" words (BR15.3, BR15.4, BR15.6). |
| `client/src/specials/cartLineState.ts` | A Cart line whose dish left the loaded menu; the words for an order refused because of the special (BR13.8, BR13.9). |
| `client/src/specials/specialsApi.ts` | C11 calls for the Specials screen, answering ok or the error with its code and details (BR15.2, BR15.4, BR15.6). |
| `client/src/specials/menuMemory.ts` | The menu last loaded and every dish seen on this page, for the Place-order check and the ended-special Cart line. Not named in the plan: see Deviations. |
| `client/src/specials/useRunningSpecial.ts` | The hook U5's Menu calls once: running special, 1-second tick, `special.portions_changed` and `special.ended` (BR13.1 to BR13.4, BR13.7). |
| `client/src/specials/diner-extras.css` | Diner styles from the approved mockup: unsafe card edge, special card, "★ Special" pill, gone Cart line, ready banners, reduced motion. |
| `client/src/banners/bannerStack.ts` | The ready-banner stack: newest first, 8 seconds, dismiss, each order number once per page (BR14.1 to BR14.5). |
| `client/src/slots/menu-card/10-u6-allergy-mark.tsx` | "🛡 Contains …" on a Menu card (US4.2). |
| `client/src/slots/cart-add-notice/10-u6-allergy-warning.tsx` | `check()` answering the unsafe-dish warning at Place order (US4.3). |
| `client/src/slots/menu-top/10-u6-special-card.tsx` | The chef's special card (US5.2 to US5.4). |
| `client/src/slots/app-overlay/10-u6-ready-banner.tsx` | The ready banners under the header on every diner tab, vibrating 200 ms where it can (US7.1). |
| `client/src/screens/staff/tabs/02-specials.ts` | The "★ Specials" staff tab, `/staff/specials`, order 2 (BR15.1). |
| `client/src/screens/staff/specials/SpecialsScreen.tsx`, `SpecialsScreen.css` | The Specials screen: Loading, Choosing, Launching, Running, Ending, LoadFailed; "End special now" with "Keep running" / "End it" (US5.1). |

### Created (tests)
| File | Tests |
|---|---|
| `test/u6-diner-extras/allergy-match.test.ts` | 8 |
| `test/u6-diner-extras/special-view.test.ts` | 9 |
| `test/u6-diner-extras/launch-draft.test.ts` | 7 |
| `test/u6-diner-extras/banner-stack.test.ts` | 7 |
| `test/u6-diner-extras/cart-line-state.test.ts` | 10 |
| `test/u6-diner-extras/specials-api.test.ts` | 6 (integration, real test server) |
| `e2e/u6-diner-extras/helpers.ts` | helpers |
| `e2e/u6-diner-extras/allergies.spec.ts` | 5 |
| `e2e/u6-diner-extras/special-launch.spec.ts` | 5 |
| `e2e/u6-diner-extras/special-portions.spec.ts` | 1 |
| `e2e/u6-diner-extras/special-end.spec.ts` | 2 |
| `e2e/u6-diner-extras/ready-banner.spec.ts` | 2 |
| `e2e/u6-diner-extras/keyboard.spec.ts` | 3 |
| `e2e/u6-diner-extras/mockup-match.spec.ts` | 11 |

### Changed U5 files [Q2], exact lines (line numbers in the new file)

`client/src/screens/diner/MenuScreen.tsx`
- 5: adds `useLayoutEffect` to the React import.
- 19-20: import `useRunningSpecial` and `shiftForSpecialPill`.
- 23-25: the `SPECIAL_PILL` pseudo-category `{ id: 'special', name: '★ Special' }`.
- 49-82: calls `useRunningSpecial(menu)` once; `pills` leads with "★ Special" while it runs; announces a new special and its end, and moves focus that was in the card to the first pill (BR13.4 to BR13.6). When the "★ Special" pill comes or goes, the highlighted index and any pill lock shift by one, so the same category stays filled (review fix 3).
- 91, 96, 99, 114: the scroll tracking counts `pills` instead of `categories`.
- 123: a pill whose section has no `h2` (the special card) focuses the section itself.
- 159: `CategoryPills` gets `pills`, with the active index kept in range.
- 194-216: the `menu-top` mount point sits in a focusable `#cat-special` wrapper and gets `{ tableId, special, onAdd }`.
- 227: category sections are indexed after the special card.

`client/src/screens/diner/CartScreen.tsx`
- 5, 13: adds `useLayoutEffect` and `useShellEvents` to the imports.
- 29-31: import `ENDED_HINT`, `endedSummary`, `specialRefusalNotice`, `money`, `knownDishes`, `rememberMenu`.
- 54-68: records the loaded menu in a layout effect, in the same commit that enables "Place order" (review fix 2); follows `special.portions_changed` for the "★ N left" chip; passes `{ menuLoaded, known, liveLeft }` to `buildCartView`; works out the ended-special summary (BR12.4, BR13.3, BR13.9).
- 131-132, 138: works out the special's refusal words from the API error (BR13.8).
- 163: the refused notice uses them as title and text, as the `special-refused` mockup.
- 242-256: the "Truffle Tagliatelle (ended) −$17.50 / Total" box under the lines (review fix 4).
- 283: the Place-order hint "The ended special stays out of your order." when a line is gone and nothing else disables it (review fix 4).
- 296-300: "Go back" in the warning returns focus to "Place order" (BR12.5).

`client/src/screens/diner/parts/cartView.ts`
- 6: import `missingFromMenu` and `specialLeftFor`.
- 31-36: the `gone`, `allergens` and `specialLeft` fields on a line view.
- 54-64, 68-70, 75-78, 82-84: `buildCartView(lines, items, options)` marks a line whose dish is missing from a loaded menu as `gone`, named from the dishes seen earlier; a missing dish is still left out of the total (`soldOut`). Each line carries its dish's allergens and, for the running special, the portions left (the live count first). Without options it behaves exactly as before.

`client/src/screens/diner/parts/cartParts.tsx`
- 6: import U6's `AllergyMark`.
- 58-65: the line gets the `gone` class and `data-gone`.
- 78, 82-83: the chip reads "No longer available" for a gone line, "Sold out" otherwise; it keeps "Not in your total" and only "Remove" (U5's sold-out path).
- 89-96: the "★ N left" chip for the running special and the "🛡 Contains …" mark on a line (review fix 4).

### Changed U5 test (not named in the plan)
`test/u5-foundation/slots.test.ts`, lines 56-63 and 84-88. Two assertions checked that the app had **no** slot fillers and **only** the Kitchen tab ("U5 itself has no fillers"). U6's fillers and "★ Specials" tab, which the plan requires, make them out of date. They now check:
- every installed filler belongs to a later Unit (file named `NN-u<6 or more>-…`);
- U6's own fillers are in their slots: `menu-card/10-u6-allergy-mark.tsx`, `cart-add-notice/10-u6-allergy-warning.tsx`, `menu-top/10-u6-special-card.tsx`, `app-overlay/10-u6-ready-banner.tsx` (review fix 1);
- Kitchen board stays first, every later tab comes after it, and "★ Specials" is at `/staff/specials`, order 2, right after Kitchen board (review fix 1).

See Deviations.

## Key implementation decisions

- **One owner for the special.** `useRunningSpecial` runs once in U5's Menu; the card and the "★ Special" pill read the same answer, so they never disagree.
- **The warning's menu.** The cart-add-notice `check` gets only the cart lines. It reads `menuForAllergyCheck()`: the menu last loaded on the page, else every dish seen on it. The Cart records its own menu in a layout effect, in the same commit that enables "Place order". So a Cart opened directly, with no Menu ever loaded on the page, still warns at the first press (unit test in `cart-line-state.test.ts`, browser test in `allergies.spec.ts`). Only before any menu has loaded is the answer empty, and then "Place order" is still disabled.
- **The countdown runs on the phone's clock.** The special card and its pill hide when the phone's own clock passes the run's `endsAt`, so a phone whose clock is wrong hides the card early or late. The server's end check stays authoritative: it ends the run on its own 1-second check (BR6.4) and refuses any order after `endsAt` with `SPECIAL_NOT_RUNNING`, whatever a phone shows. Its `special.ended` event, and the Menu read that follows it, take the card off every phone.
- **Ended special in the Cart.** A line reads "No longer available" only when the menu has loaded and lacks the dish; while it loads or after a failed read it keeps U5's display.
- **Ready banner.** Fixed under the header (measured, also after it changes) and above the tab bar. While banners show, the diner main area is padded by their height, so the banners push the content down as in the mockup instead of covering it.
- **Staff screen.** Reads `GET /api/specials` at once and on every `stream.reload`; follows `special.launched`, `special.portions_changed` and `special.ended`; one launch or end request at a time.

## v1 tests changed

None.

## Test coverage summary

Run on 2026-12-10, after the review fixes:
- `npx vitest run test/u6-diner-extras test/u5-foundation`: 28 files, 177 tests, all passed (U6 alone: 6 files, 47 tests).
- `E2E_PORT=4100 E2E_DB_FILE=test-results/e2e-db/u6.db npx playwright test e2e/u6-diner-extras`: 29 tests, all passed.
- `npm test`: 50 files, 347 tests, all passed. Line coverage of `client/src/**/*.ts` and the server: 95.43% (floor 80%, unchanged).
- `npm run test:e2e` (Chromium, default ports): 175 tests, all passed (v1, U5 and U6 together).
- `npm run build`: succeeds.

## Mockup match

Screenshots, side by side: `test-results/mockup-match/u6-diner-extras/` (11 pairs, with `left-out.json`). Every pair was looked at:
- `menu-milk-set`, `menu-two-allergens`, `menu-special`, `cart-special-ended`, `cart-special-refused`, `specials-choose`, `specials-running`, `specials-busy`: match.
- `menu-ready`: at first the banner covered the top of the Menu; the mockup pushes the content down. Fixed (padding while banners show); the pair now matches.
- `specials-running` / `specials-busy`: a note under the running card was not in the mockup; removed. "End special now" stays (added by [Q1]).
- `specials-range`: the mockup shows only the picked dish; the app keeps all three cards with the picked one marked "✓ Picked" (words, not colour).
- `cart-allergy-warning`: the dialog is U5's `CartAddDialog` (buttons side by side, no 🛡 icon). The Cart line's "🛡 Contains milk" mark is now built (review fix 4).
- `cart-special-ended`: the "Truffle Tagliatelle (ended) −$17.50 / Total $8.00" box and the hint "The ended special stays out of your order." are now built (review fix 4).
- `cart-special-refused`: the "★ 2 left" chip on the Cart line is now built (review fix 4).

### Left out of the mockup, and why
Each item is listed in `left-out.json`.
- The Sales and Ratings tabs: U9 builds them.
- The 🛎 button, the cart summary, "✓ 1 in cart" and the options hint: these belong to U2 and U5.
- The dialog frame of the unsafe-dish warning: U5's `CartAddDialog` draws it, without the mockup's 🛡 icon.
- "End special now": it is not in the mockup; the plan adds it [Q1].
- Exact order numbers and countdown seconds: the app runs on real time, and the server numbers the orders.
- The mockup illustrations: the app shows each dish's emoji instead.
- The staff title: the app shows "★ Specials" where the mockup shows "Specials", because U5's StaffShell uses the tab label.

The Cart-line allergy mark, the "(ended)" summary row and hint, and the "★ 2 left" chip are no longer left out: each was small and fits in the allowed U5 Cart files with U6 helpers.

## Deviations from the plan

- `client/src/specials/menuMemory.ts` is a new module the plan did not name. It was needed because the cart-add-notice `check` receives no menu.
- `specialRefusalNotice` was added next to `specialRefusalText` in `cartLineState.ts`, so the refused notice reads as the `special-refused` mockup ("Only 2 Truffle Tagliatelle are left" / "Nothing was placed. Lower the quantity to 2 or fewer and press Place order again.").
- `test/u5-foundation/slots.test.ts` was changed (see above). The plan names only four U5 files. Without the change, two U5 tests fail as soon as any later Unit adds a filler or a tab.
- The Cart-line allergy mark, the "(ended)" summary and hint, and the "★ 2 left" chip were added at review (fix 4). The plan did not name them, but they are in the approved mockup.
- The staff header shows "★ Specials" (the tab label, from U5's StaffShell) where the mockup shows "Specials".

## Review findings fixed

The code review was READY with five Minor findings. All five are fixed:
1. **`slots.test.ts` was too loose.** It now also pins U6's four fillers in their slots, and "★ Specials" at order 2.
2. **The allergy check with no menu loaded.** The check now uses `menuForAllergyCheck()`, and the Cart records its menu in a layout effect. A unit test and a browser test prove the warning shows on a Cart opened directly.
3. **The highlighted pill moved off its category.** It now shifts by one when "★ Special" is added or removed, through `shiftForSpecialPill` in `specialView.ts`. This is covered by a unit test and by a browser test in `special-launch.spec.ts`.
4. **Mockup parts left out.** The Cart-line allergy mark, the "(ended)" summary row and hint, and the "★ 2 left" chip are built. They are covered by unit tests, and `mockup-match.spec.ts` and `left-out.json` are updated to match.
5. **Who decides when the special ends.** There is now a note above, in "Key implementation decisions": the phone's clock hides the card, and the server's end check stays authoritative.

## Bugs found by the tests and fixed

None in the app code. Two browser-test failures came from the tests themselves and were fixed in the test code:
- `special-launch.spec.ts`: blocking new stream connections did not cut the open one, so the "second browser" screen still heard the launch. The test now also ends the open stream (`dropStreams`).
- `ready-banner.spec.ts`: the banner's position was measured during its drop-in animation. The test now waits for the animation to finish.
