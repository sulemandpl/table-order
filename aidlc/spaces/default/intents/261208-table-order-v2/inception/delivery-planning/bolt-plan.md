# Bolt Plan: Table Order v2

| Bolt | Name | Unit | Builds with | Stories |
|---|---|---|---|---|
| 5 | Foundation (walking skeleton) | U5 `u5-foundation` | Alone, first | US1.1–US1.5, US2.1, US2.2, US3.1–US3.3, US4.1, US8.1 |
| 6 | Diner extras | U6 `u6-diner-extras` | In parallel with Bolts 7, 8, 9 | US4.2, US4.3, US5.1–US5.4, US7.1 |
| 7 | Kitchen extras | U7 `u7-kitchen-extras` | In parallel with Bolts 6, 8, 9 | US7.2, US8.2, US9.1 |
| 8 | Order recovery | U8 `u8-order-recovery` | In parallel with Bolts 6, 7, 9 | US6.1–US6.5 |
| 9 | Ratings and sales | U9 `u9-ratings-and-sales` | In parallel with Bolts 6, 7, 8 | US10.1, US10.2, US11.1, US11.2 |

A Bolt is one build pass over one Unit of the work, ending in something that runs and that the team signs off. v1's Bolts 1 to 4 are finished; v2's Bolts are numbered from 5, one per Unit, with the same number. v2's Bolts have no Code Generation timebox.

## Sources

- Initial description: "Build Table Order v2 from ideas/table-order-v2/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The team's answers in `delivery-planning-questions.md`: Bolt 5 alone, then Bolts 6 to 9 in parallel [Q1]; the v1 data upgrade first in Bolt 5 [Q2]; walking skeleton first, no scoring model [Q3]; the AI builds, the team signs off [Q4]; nothing outside the team [Q5]; a guided tour, then the manual test cases, at each sign-off [Q6] [Q7].
- `inception/units-generation/` (Units, dependency graph, story map); the component catalogue in `inception/domain-design/components.md` (which components each Bolt changes or adds); `inception/contract-design/contract-summary.md`; the requirements in `inception/requirements-analysis/requirements.md`; project rules (Way of Working, Walking Skeleton, Testing Posture).

## Build order

1. **Bolt 5** alone, in the main folder. The team signs it off; it is v2's walking skeleton (the smallest working slice of the whole app, end to end, that later Bolts build on).
2. The team is asked once to **commit** the signed-off work, because the parallel Bolts start from that commit.
3. **Functional Design** runs for U6, U7, U8 and U9, one Unit after another, then there is **one grouped code-plan approval** for the four.
4. **Bolts 6, 7, 8 and 9** are built at the same time, each in its own git worktree under `.aidlc/worktrees/`, with its own test port and database file:

   | Bolt | `E2E_PORT` | `DB_FILE` |
   |---|---|---|
   | 6 | 4100 | `<worktree>/data/test-u6.db` |
   | 7 | 5100 | `<worktree>/data/test-u7.db` |
   | 8 | 6100 | `<worktree>/data/test-u8.db` |
   | 9 | 7100 | `<worktree>/data/test-u9.db` |

5. After they merge back, the **checkpoint routine runs again in the main folder** on the merged app (all tests, the mockup match for every Unit, the code review). Only then is the app opened, and the team signs off the four Bolts together.
6. If the parallel build fails, the team can say "build them one at a time instead"; the approved plans are kept.

This order follows the dependency graph exactly: U6 to U9 each need only U5 and never each other, so no Bolt runs before a Unit it needs.

**Construction settings:** Construction runs stage by stage across the Units (set). Building Bolts 6 to 9 at the same time also needs the parallel-build setting, which the team stopped when it came up; it stays off until the team asks for it, and until then Bolts 6 to 9 are built one after another in the order 6, 7, 8, 9.

## Bolt 5: Foundation (walking skeleton)

- **Unit:** U5 `u5-foundation`.
- **Walking skeleton:** yes. It proves the data upgrade, the new order lines with options, staff sign-in on every staff route and the staff stream, the new live event names, the slot registry and the diner design system, all working together.
- **Code plan order:** the v1 data upgrade comes first [Q2]: the step pass, the dish facts, and the copy of v1's order lines, checked against a copy of a v1 database so every v1 order and bill stays the same, before anything is built on top. Then order lines and options, staff sign-in, the Specials and Calls server parts, the live event names, the diner design system with the restyled screens and slots, the "My allergies" and 🛎 sheets, and the PIN screen with the staff tabs.
- **Definition of Done:**
  - `npm test && npm run test:e2e` passes with v1's and v2's tests together; the 80% line-coverage floor holds.
  - A copy of a v1 database opened by v2 gives the same bills as v1, and v1's line table still holds its rows.
  - Every v1 and v2 staff route answers `SIGN_IN_REQUIRED` without a sign-in.
  - The mockup match passes for the restyled Menu, Cart, My orders, the options sheet, the "My allergies" and 🛎 sheets, and the PIN screen.
  - The code review's findings are fixed; any v1 test changed is listed with its reason.
  - The team has run U5's manual test cases and signed off.
- **Confidence hypothesis:** v2 can upgrade a live v1 database without losing a cent, and the new foundation carries a whole order from the restyled diner screens to the PIN-protected kitchen board, so the four later Bolts can build on it without touching each other.
- **Expected demo:** a short guided tour of the restyled diner screens and the PIN screen, then U5's manual test cases: order a burger twice with different spice levels from `/table/5`, sign in at `/staff`, see both lines with their options on the ticket; set allergies; call the waiter.

## Bolt 6: Diner extras

- **Unit:** U6 `u6-diner-extras`.
- **Definition of Done:** the shared checks above for U6's screens (allergy marks and warning, the special card, the ready banner, the Specials screen); its manual test cases pass at the shared sign-off.
- **Confidence hypothesis:** the slot registry lets a Unit add to the Menu, Cart and app overlay without editing another Unit's files, and a launched special reaches every open Menu within 2 seconds with portions that never go below zero.
- **Expected demo:** guided tour, then U6's manual test cases: mark a milk allergy and see the marks and the warning; launch a special and order the last portions; see the ready banner on the Menu.

## Bolt 7: Kitchen extras

- **Unit:** U7 `u7-kitchen-extras`.
- **Definition of Done:** the shared checks for the board's timers, new-order highlight and chime, and call chips; its manual test cases pass at the shared sign-off.
- **Confidence hypothesis:** the kitchen board can take three new behaviours through its slots and still keep v1's look and mockup-match checks.
- **Expected demo:** guided tour, then U7's manual test cases: an order turning amber and red, the chime and its mute, a waiter call from the 🛎 sheet pulsing on the board until Done.

## Bolt 8: Order recovery

- **Unit:** U8 `u8-order-recovery`.
- **Definition of Done:** the shared checks for Recovery's offers, the settle check, the kitchen marks and the diner offer; the "first answer wins" and "never a higher total" rules have their own tests; its manual test cases pass at the shared sign-off.
- **Confidence hypothesis:** an unavailable or delayed dish is resolved within 5 minutes with no total ever going up, whether the diner answers, another phone answers first, or nobody answers.
- **Expected demo:** guided tour, then U8's manual test cases: mark a dish unavailable on the board, see the offer with safe alternatives on the phone, swap with one tap, and watch the ticket and bill agree.

## Bolt 9: Ratings and sales

- **Unit:** U9 `u9-ratings-and-sales`.
- **Definition of Done:** the shared checks for the rating smileys, the Ratings screen and the Sales screens; local-day and "n/a" rules have their own tests; its manual test cases pass at the shared sign-off.
- **Confidence hypothesis:** the closed visits v1 already keeps, plus v2's lines, give sales figures that match the bills exactly, and ratings stay honest per phone.
- **Expected demo:** guided tour, then U9's manual test cases: rate dishes after closing a table, see today's best and worst, open yesterday on the Sales screen.

## Sign-off at every Bolt

Each sign-off follows the project's checkpoint routine: the tests, then the mockup match with every screenshot pair looked at, then the code review, then the results are shared and the app is opened. The team then gets a short guided tour of the new screens, followed by the Unit's manual test cases, each with its ID, Before, Steps and Expected [Q6] [Q7]. For Bolts 6 to 9 they come grouped by Unit. A failed manual test case is fixed, gets its own "regression: …" test, and is listed in the Unit's `code-summary.md`; then the routine runs again.

## Assumptions & Open Questions

None.
