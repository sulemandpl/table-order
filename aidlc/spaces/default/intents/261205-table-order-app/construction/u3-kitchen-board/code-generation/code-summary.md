# Code Summary: U3 `u3-kitchen-board`

The staff Kitchen board is built inside U1's staff shell. It has:
- 10 table cards in table order, with "○ Free" tables, running totals, tickets newest first and "Open bill";
- "★ New" and the card's terracotta ring on every Pending order, until it leaves Pending;
- the "⏳ N Pending" and "🍳 N Preparing" counts in the header;
- forward-only moves with "Moving…", and the "Order #n was already moved" toast when another screen came first;
- the Menu availability side panel, with "Saving…" switches and live sold-out changes.

All of Steps 1 to 8 of `code-generation-plan.md` are done. The verification command `npm test && npm run test:e2e`, run in this Bolt's worktree by `aidlc engine swarm check u3-kitchen-board`, exits 0 (`"converged":true`).

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The answer to this Unit's design question: every Pending order is highlighted as New. [Q1]
- `code-generation-plan.md` and `unit-test-instructions.md` (this folder), the approved plan.
- `functional-design/rules.md` (BR1.1 to BR4.3), `functional-spec.md` and `frontend-components.md`.
- Contracts C1, C3, C4 and C6 in `inception/contract-design/contract-summary.md`.
- The refined mockup `inception/refined-mockups/mockups/kitchen-board.html` and `interaction-spec.md`.
- US3.1 to US3.3 in `inception/user-stories/stories.md`.
- U1's shell and API client, as described in `construction/u1-walking-skeleton/code-generation/code-summary.md`.

## How to run

From the project root (this Bolt's worktree while it is built in parallel), each a command of its own:
- Board-logic tests: `npx vitest run test/u3-kitchen-board`
- Browser tests: `npx playwright test e2e/u3-kitchen-board`, with `E2E_PORT=5100` and `E2E_DB_FILE` inside the worktree (for example `test-results/e2e-db/u3.db`). U1's `playwright.config.ts` reads the database file from `E2E_DB_FILE` and hands it to the server as `DB_FILE`.
- The whole app: `npm test && npm run test:e2e`.

## Files created and modified

Modified (U3's own placeholder files, contract C6):
- `client/src/screens/staff/KitchenBoardScreen.tsx`: the screen. Loads the board at once and on every `stream.reload`, applies live events, moves orders, opens the panel, shows the toast and the polite announcement.
- `client/src/screens/staff/KitchenBoardScreen.css`: the screen's styles, with U1's tokens only.

Created in `client/src/screens/staff/board/` (a folder only U3 owns):
- `format.ts`: money as "$x.xx" and "N min ago".
- `boardState.ts`: the board's state; builds the cards and applies `order.placed`, `order.status_changed`, `order.cancelled` and `table.closed`.
- `moves.ts`: the one forward move per status, and what every answer of the status API turns into.
- `availability.ts`: the panel's state; grouping, "Saving…", success, failure and live changes.
- `CountChips.tsx`, `TableCard.tsx` (with the skeleton cards), `OrderTicket.tsx`, `AvailabilityPanel.tsx`, `AvailabilityRow.tsx`, `Toast.tsx`.

Tests:
- `test/u3-kitchen-board/`: `board-state.test.ts`, `moves.test.ts`, `availability.test.ts`, and `fixtures.ts` (plain test data).
- `e2e/u3-kitchen-board/`: `board.spec.ts`, `moves.spec.ts`, `availability.spec.ts`, `reconnect.spec.ts`, `plain-text-and-motion.spec.ts`, `mockup-match.spec.ts`, and `helpers.ts`.

No U1 file, no U2 or U4 file, and not `package.json` was changed.

## Key implementation decisions

- **Logic in plain modules.** Every board rule lives in `board/*.ts`, which Vitest covers in its Node environment with no new package. The rendered board is proved in the browser.
- **One stream.** The board and the panel hear the staff shell's stream through `useShellEvents`; neither opens its own.
- **Nothing lost during a load.** Events that arrive while `GET /api/board` or `GET /api/menu` is out are kept and applied to the fresh board or menu when it lands. An event naming an order or a table the board does not know loads the board again (BR1.3).
- **New is the status.** A ticket is New exactly while its status is Pending, whatever the payload's `isNew` says (BR1.2).
- **Moves.** A press sends `{ from, to }` once; a second press while "Moving…" sends nothing. The answer is applied at once, but only forward: it never moves an order back behind a change the board already heard. The event that follows changes nothing more. After every answer, focus goes to the ticket's next button, or to its number heading when no button is left (BR2.2).
- **Lost race.** STATUS_CONFLICT sets the ticket to `details.currentStatus` and shows "Order #n was already moved" with the mockup's second line "Another staff screen moved it to Preparing first. This board now shows its current status.", or "Order #n was cancelled by the diner" (BR2.3).
- **Plain text.** Every name and message is rendered as React text, never as markup (BR4.1).

## Test coverage summary

| Suite | Tests | Result |
|---|---|---|
| U3 board logic (`test/u3-kitchen-board/`) | 26 (12 board state, 7 moves, 7 availability) | all pass |
| U3 browser tests (`e2e/u3-kitchen-board/`) | 28 (6 board, 8 moves, 8 availability, 1 reconnect, 3 plain text and motion, 3 mockup match) | all pass |
| Whole app `npm test` | 106 in 14 files | all pass |
| Whole app `npm run test:e2e` | 53 | all pass |

Line coverage of the whole suite is 94.6% (floor 80%, unchanged). U3's logic modules: `availability.ts` 100%, `boardState.ts` 98.4%, `format.ts` 100%, `moves.ts` 100%.

Mockup match (`test-results/mockup-match/u3-kitchen-board/`): three states of `kitchen-board.html`, each set up through U1's APIs with the mockup's exact orders, so the totals ($16.50, $50.00, $49.50, $15.50, $11.00) and counts match:
- `board-with-new-orders`: the board with New, Preparing, Completed and Cancelled tickets;
- `menu-availability-open`: the panel with "Mushroom Risotto" sold out;
- `moved-on-another-screen`: the "already moved" toast.

Every screenshot pair was looked at. Two differences U3 owned were fixed: the board kept four narrow columns beside the panel (now three wider columns, as drawn), and the move button sat right (now left, as drawn). Left out and listed in `left-out.json`: the reconnecting state and the header frame (compared by U1), the Table bill behind "Open bill" (U4), and order numbers and "N min ago", which depend on when the test runs.

## Deviations from the plan

- **The count chips sit beside the title, not in the actions slot.** The plan and `frontend-components.md` put the counts in the header's actions slot. The mockup draws them next to "Kitchen board", on the left, which is U1's `below` slot. The team rule says the built board matches the mockup, so the counts use `HeaderSlot name="below"` and "Menu availability" uses `name="actions"`.
- **Ticket header line wraps.** In the mockup, "#17 ★ New ⏳ Pending" plus the time overflows a narrow card. In the app the chips wrap to a second line inside the ticket instead.
- **Diner menu reach.** U2 builds the diner's Menu screen in parallel, so the sold-out browser test checks that `item.availability_changed` reaches an open `/table/2` page within 2 seconds (U1's shell records it) and that the server holds the mark. The "Sold out" mark on the diner menu itself is U2's to show.
- **More logic tests than planned.** `board-state.test.ts` has 11 tests (the plan said 8), adding formatting, an unchanged status and a malformed answer.

## Review findings fixed

The code review found five Minor findings. All five are fixed in this Unit:

1. **A sold-out change heard while the panel loaded the menu was lost.** The switch could then show a stale state.
   - Fixed in `board/availability.ts` lines 138 to 149: new `applyAvailabilityChanges`.
   - Fixed in `board/AvailabilityPanel.tsx` lines 25 to 62 and 86 to 98: changes heard during any menu load are queued, then applied in order to the menu that lands, as the board does.
   - Test: "changes heard during a menu load are applied, in order, to the menu that lands (BR3.3)" in `test/u3-kitchen-board/availability.test.ts`.
2. **New orders were announced twice.** The whole board was a polite live region, so every ticket change was also read out. `KitchenBoardScreen.tsx` line 223 drops `aria-live` from the grid; only the "New order #n at Table t" announcer remains.
3. **Missing tests for BR4.1 and BR4.2.** New file `e2e/u3-kitchen-board/plain-text-and-motion.spec.ts`:
   - "an order line and a menu item whose names hold markup show the characters as written". The seed holds no markup and no API renames an item, so this test answers `GET /api/board` and `GET /api/menu` with Playwright's `page.route`; the real screens render those answers.
   - "with reduced motion the New ticket does not glow and nothing animates or transitions". It runs with `reducedMotion: 'reduce'`.
   - "the New ticket glows, so the reduced-motion check above is not empty": a control test without reduced motion.
4. **A fixed wait in the reconnect test.** `e2e/u3-kitchen-board/reconnect.spec.ts` lines 24 to 31 replace `waitForTimeout(300)`. The test now checks that the server holds the move, that the banner and the "reconnecting" state show, and that the board still shows the old status and the Free table.
5. **A failed menu reload was silent.** `board/AvailabilityPanel.tsx` lines 52 to 61 and 134 to 145: after a failed reload, the panel keeps its switches and shows "We couldn't load the menu" with "Try again".
   - Test: "a menu reload that fails keeps the switches and shows "We couldn't load the menu" with "Try again"" in `e2e/u3-kitchen-board/availability.spec.ts`. It forces a real `stream.reload` by sending a stream id the server never had.

The second review recorded U3 READY with two more Minor findings. Both are fixed. For each, a browser test written first failed on the unchanged code, so those tests carry a "regression: …" name.

6. **A move's late answer could move an order backwards.** The move's own 200 answer always overwrote the board. When another screen completed the order (or the diner cancelled it) and the board heard that live before the answer arrived, the older status won, and no later event put it right.
   - Fixed in `board/boardState.ts` lines 166 to 179: new `advanceOrderStatus`, which applies an answer only when it moves the order forward. Completed and Cancelled are final.
   - Fixed in `KitchenBoardScreen.tsx` lines 142 to 149: the move's answer, including a STATUS_CONFLICT's current status, goes through `advanceOrderStatus`. An order no longer on the board loads the board again.
   - Logic test: "a move's answer moves an order forward but never back behind a later change (BR2.2, BR2.3)" in `test/u3-kitchen-board/board-state.test.ts`.
   - Browser test: "regression: a move's late answer never moves the order back behind a later change" in `e2e/u3-kitchen-board/moves.spec.ts`. It holds the board's 200 answer until another screen has completed the order. Before the fix the ticket went back to Preparing.
7. **Focus fell to the page after a refused move.** The button is disabled while "Moving…", and the refused branch set no focus target, so focus ended on the page body.
   - Fixed in `KitchenBoardScreen.tsx` lines 133 to 134: the focus target is set for every answer.
   - Fixed in `KitchenBoardScreen.tsx` line 163: the focus step also runs when "Moving…" ends, so focus returns even when the board itself did not change.
   - Browser tests in `e2e/u3-kitchen-board/moves.spec.ts`, both pressing Enter on a focused move button:
     - "regression: keyboard: after a refused move focus lands on the ticket, not the page" failed before the fix;
     - "keyboard: after a lost race (STATUS_CONFLICT) focus lands on the ticket, not the page" already passed, and now guards that case.

The full run also showed one flaky test. "the panel opens beside the board…" compared the panel width with exactly 400, and the browser reported 400.00006. The test now accepts 400 to one decimal place (`availability.spec.ts` line 36). The panel's width did not change.

## Bugs found by the tests and fixed

- **The panel covered the rightmost board cards while it opened.** The browser test "the panel opens beside the board…" failed in the full run: the board's right edge (903 px) passed the panel's left edge (883 px). The board made room for the panel with a 0.25 s margin animation, while the panel appeared at once, so for that moment it hid the last column of cards.
  - **Fixed in:** `client/src/screens/staff/KitchenBoardScreen.css`, lines 6 to 10: the margin transition is removed, so the board makes room at once.
  - **Regression test:** "regression: the panel never covers the board, not even while it opens" in `e2e/u3-kitchen-board/availability.spec.ts`. It presses the button and measures two frames later. Before the fix it failed with 372 px of overlap; after the fix it passes.

## Assumptions & Open Questions

- The swarm check ran the browser tests on its own default port (3100) and database file (`test-results/e2e-db/table-order.db`, inside this worktree). This Unit's own runs used `E2E_PORT=5100` and `test-results/e2e-db/u3.db`. [assumption]
- The run uses Chromium only; Chrome and WebKit are added at Build and Test, as the project rules say. [assumption]
