# Code Summary: U7 `u7-kitchen-extras` (Bolt 7)

The kitchen board's extras: ticket wait timers (amber "Waiting long" from 10 minutes, red "Late" from 20), the 10-second outline and chime for a new order with a mute switch remembered on the browser, and call chips with Done and a calling ring. U7 adds no route, table, event or dependency; it builds on U5's Calls API (C12), live events (C13) and board mount points (C15).

## Files created

| File | What it does |
|---|---|
| `client/src/kitchen/waitView.ts` | Minutes waited, level `none`/`long`/`late` and the chip's words (BR17.1 to BR17.3) |
| `client/src/kitchen/arrivals.ts` | Which orders arrived while the board was open, the 10-second highlight, one chime per burst (BR18.1 to BR18.3) |
| `client/src/kitchen/chimeSetting.ts` | The mute saved under `table-order:chime-muted`, storage refused, sound allowed (BR18.4, BR18.5) |
| `client/src/kitchen/boardCalls.ts` | The board's open calls: load, follow `call.opened` / `call.done`, queue events during a read, retry after 5 s, waiter before bill (BR19.1, BR19.2, BR19.4) |
| `client/src/kitchen/callsApi.ts` | `listCalls`, `markCallDone` through U5's API client; a 404 counts as done (BR19.3) |
| `client/src/kitchen/boardExtras.ts` | The one board store combining the above, with `subscribe` and the `useBoardExtras` hook (BR18.6, BR19.3, BR20.1, BR20.4) |
| `client/src/kitchen/kitchen-extras.css` | Timer chips and edges, the arrival outline, call chips, the calling ring, the chime switch; reduced motion |
| `client/src/slots/board-top/10-u7-chime.tsx` | Starts the store, the switch (`role="switch"`, checked = chime on) "🔔 Chime on" / "🔕 Chime muted", the hint, the calls live region, the Web Audio tone |
| `client/src/slots/board-table/10-u7-call-chips.tsx` | One chip per open call with Done, the failed-Done toast (U3's `Toast`) |
| `test/u7-kitchen-extras/wait-view.test.ts` | 8 unit tests |
| `test/u7-kitchen-extras/arrivals.test.ts` | 7 unit tests |
| `test/u7-kitchen-extras/chime-setting.test.ts` | 6 unit tests |
| `test/u7-kitchen-extras/board-calls.test.ts` | 8 unit tests |
| `test/u7-kitchen-extras/calls-api.test.ts` | 3 integration tests against U5's real Calls routes |
| `e2e/u7-kitchen-extras/helpers.ts` | Order and call from `/table/<id>`, close from the bill, `page.clock`, aged board answers |
| `e2e/u7-kitchen-extras/timers.spec.ts` | 2 tests (US9.1) |
| `e2e/u7-kitchen-extras/new-order.spec.ts` | 3 tests (US7.2) |
| `e2e/u7-kitchen-extras/chime.spec.ts` | 5 tests, incl. 1 regression (US7.2); also run in WebKit |
| `e2e/u7-kitchen-extras/calls.spec.ts` | 6 tests (US8.1 board side, US8.2) |
| `e2e/u7-kitchen-extras/keyboard.spec.ts` | 2 tests (BR20.3) |
| `e2e/u7-kitchen-extras/mockup-match.spec.ts` | 2 tests: `board`, `muted` |

## Files changed (U5, chosen edits [Q1])

Only additions; no existing line was removed except the one `.ago` line and the ticket's opening `<div>`, which were rewritten as listed.

`client/src/screens/staff/board/OrderTicket.tsx`
- Lines 5 to 8 (new): header comment and imports of `useBoardExtras`, `waitParts`, `waitView`.
- Lines 40 to 45 (new): read the store, work out the wait view, add class `long` / `late`, add class `arrived`.
- Lines 48 to 55: the ticket's opening `<div>` now also carries `data-wait` and `data-arrived` (was one line, old line 38).
- Lines 60 to 66: v1's `<span className="ago">` shows only at level `none`; from 10 minutes the chip `ticket-wait-<n>` takes its place (was old line 43).

`client/src/screens/staff/board/TableCard.tsx`
- Line 4 (new): header comment. Line 6 (new): import of `useBoardExtras`.
- Lines 25 and 26 (new): read whether the table is calling and add class `calling`.
- Line 35 (new): `data-calling` on the card.

No other U5, U6 or v1 file was changed. `test/u5-foundation/slots.test.ts` did not need a change: its check already accepts fillers named `NN-u7-…`.

## v1 tests changed

None. Every v1, U5 and U6 test runs unchanged. The arrival outline is drawn on the ticket's `::after` layer so v1's "★ New" glow on the ticket itself (checked by `e2e/u3-kitchen-board/plain-text-and-motion.spec.ts`) is untouched.

## Bugs found by the tests and fixed

1. **The sound hint did not show after a reload.** The board took the browser's own "page was activated" flag (`navigator.userActivation.hasBeenActive`) as the first click or key press, but that flag is also set without any click or key press (scripts run with a user gesture, as Playwright's do) and can outlive a reload, so the board opened with sound "allowed" and no hint. Fixed in `client/src/slots/board-top/10-u7-chime.tsx` lines 27 to 51 (after the review comments were added): the page now listens for a real `pointerdown` or `keydown` from the moment the app loads (the slot fillers load with it), so the PIN screen's key presses still count and a reload starts with none. Regression test: "regression: after a reload the hint shows although a script ran on the page with no click or key press" in `e2e/u7-kitchen-extras/chime.spec.ts`; checked to fail without the fix (the hint was not found) and to pass with it.

Test-code fixes (not product bugs): the timers spec now waits for v1's two-cycle "★ New" glow to end before reading a Pending ticket's edge colour; the chime spec's `afterAll` signs its request context in, as the last test runs signed out.

## Key implementation decisions

- **One store** (`boardExtras`), started by the board-top filler and stopped when the board closes; `OrderTicket` and `TableCard` read it through `useBoardExtras` (`useSyncExternalStore`). It hears the shell's existing stream (`useShellEvents`), so the board opens no second connection.
- **Timers use the board's own 30-second clock** (`now` already passed to each ticket); no second timer.
- **Arrivals** come only from `order.placed` events the board heard; a `stream.reload` adds none; repeats are ignored by number; several within one second chime once.
- **Sound**: the audio context is made only once sound is allowed, so the browser never logs a blocked context; the tone is two sine notes (880 Hz, 1318.5 Hz), about 0.6 s, no sound file.
- **Calls**: one polite live region in the header announces calls only; new orders keep v1's announcer. A failed Done shows U3's `Toast` from the table's own filler (the header's backdrop filter would trap a fixed toast). After Done, keyboard focus moves to the table's other Done, or its "Open bill"; after a failed Done it returns to the same Done.
- **Touch areas**: Done looks 36 px tall with a 44 px touch area (as the mockup's `::before`); the switch is 44 px.

## Deviations from the plan

- The chime control follows the interaction spec, not the plan's wording: it is `role="switch"` with `aria-checked` (true means the chime is on), where the approved plan said a toggle button with `aria-pressed`. Changed after the code review (finding 1 below). The emoji is hidden from screen readers, so the accessible name is the visible words "Chime on" / "Chime muted".
- **One live region for calls, not one per card (decided at the code review, finding 3).** The mockup puts `role="status"` on each card's call list. U7 keeps a single polite live region in the board header (`call-announcer`) and the card's call list is not a live region. Reason: BR18.6 asks for one announcement per call. With ten per-card status regions, a screen reader could read the same call twice (the header plus the card), would also read a call's removal on Done or close, and would re-read every card's calls when the board reloads them. The single region says exactly "Table N is calling the waiter" / "Table N is asking for the bill" once per `call.opened`. Calls are announced only while the board is open, because the store applies live events only between the board's start and stop. When the board opens, or the stream reconnects (`stream.reload`), the open calls are read again from `GET /api/calls` and shown as chips and rings without being announced, so a call opened while nobody was watching is still on screen.
- `test/u7-kitchen-extras/calls-api.test.ts`'s third test also checks a signed-out Done (401) and an answer whose body cannot be read, beyond the planned 404.
- `e2e/u7-kitchen-extras/calls.spec.ts` adds two cases beyond the plan: a failed Done (toast) and a call opened while the stream was down; `chime.spec.ts` adds a key-press case, the sign-in case and the regression test.

## Review findings fixed

The code review came back READY with three Minor findings, all fixed in this Unit:

1. **The chime control's role and name did not match the interaction spec or its words.** It was a button with `aria-pressed` and the name "Mute the new-order chime" while it showed "Chime on". It is now `role="switch"` with `aria-checked` (true = chime on), and its name is its visible words "Chime on" / "Chime muted" (the 🔔 / 🔕 icon is `aria-hidden`).
   - Code: `client/src/slots/board-top/10-u7-chime.tsx` (the switch markup), and `client/src/kitchen/kitchen-extras.css`, where the muted track now keys on `[aria-checked="false"]` instead of `[aria-pressed="true"]`. The look is unchanged; the muted pair was checked again.
   - Tests: `e2e/u7-kitchen-extras/chime.spec.ts` checks `getByRole('switch', { name: 'Chime on' })`, `aria-checked` and the name after muting. `keyboard.spec.ts` checks `aria-checked` and that focus stays on the switch. `mockup-match.spec.ts` finds the muted switch by role and name. The unit tests needed no change: they test the mute state, not the markup.
2. **A hidden dependency was undocumented.** The "page had input" listener only counts the PIN screen's key presses because Slot.tsx loads every slot filler eagerly (`import.meta.glob('./*/*.tsx', { eager: true })`). A comment next to the import and above `pageHadInput` in `10-u7-chime.tsx` now says so, and says what would break if the fillers were loaded lazily.
3. **The per-card `role=status` of the mockup.** The single header live region is kept, and the decision and its reason are recorded under Deviations.

## Test results

- `npx vitest run test/u7-kitchen-extras`: 5 files, 32 tests, all passed. Coverage of U7's logic modules: `waitView.ts` 100%, `arrivals.ts` 100%, `chimeSetting.ts` 100%, `callsApi.ts` 100%, `boardCalls.ts` 95.7%, `boardExtras.ts` 93.1% lines.
- `E2E_PORT=5100 E2E_DB_FILE=test-results/e2e-db/u7.db npx playwright test e2e/u7-kitchen-extras`: 20 tests, all passed (Chromium). The chime and keyboard specs with `E2E_BROWSERS=chromium,webkit`: 14 passed. Both runs were repeated after the review fixes, with the same results; `npx tsc --noEmit -p .` is clean.
- The full `npm test` and `npm run test:e2e` results below are from before the review fixes. The fixes changed only U7's own switch markup, its CSS selector and U7's own specs.
- `npm test`: 55 files, 379 tests, all passed; all-files line coverage 95.43% (floor 80%).
- `npm run test:e2e` (default ports, v1, U5, U6 and U7 together): 195 tests, all passed (11.0 min), none flaky.
- `npm run build`: succeeded.

## Tests written but not executed

None. The chime and keyboard specs were also run in WebKit. The other U7 specs were not run in WebKit or the installed Chrome here; Build and Test runs them with `E2E_BROWSERS`.

## Mockup match

`test-results/mockup-match/u7-kitchen-extras/` holds `kitchen-board-board` and `kitchen-board-muted` (mockup, app and side by side). Every pair was looked at: timers, call chips, ring, chime switch and the muted outline match. Left out and listed in `left-out.json`: the `marked` state and the Unavailable / Delayed marks (U8), the Sales and Ratings tabs (U9), "⇄ Changed" (a line swap), the tone itself and the sound hint (not in the mockup). The only other differences are v1's own: "just now" / "4 min ago" for the mockup's "0 min" / "4 min", and v1 marking every Pending ticket "★ New".
