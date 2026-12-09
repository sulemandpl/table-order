# Units Generation: Questions

These build on the approved component catalogue and decisions (`inception/domain-design/components.md`, `decisions.md`), the requirements and the stories (31 stories, US1.1 to US11.2). This stage asks 2 questions, its limit. Which Units are built in sequence and which in parallel is decided at Delivery Planning; this stage only says which Unit's code needs which.

Already settled, and not asked again:
- v2's Units are numbered from U5, one Bolt per Unit with the same number; v1's U1 to U4 are never planned again (project rules).
- The whole app stays one Node process with one SQLite file, deployed as v1 is (requirements, NFR9).
- Units built in parallel may use only v1 and Units already built, never each other; a Unit that others need is built first (project rules).
- Ordering's and Menu's changes, and the Specials portion action Ordering calls, go in one Unit built before the features that use them (Domain Design, review fix R-03).
- The first v2 Unit that builds screens makes the diner design system (project rules, "Screen design").

## Q1. [Architect] How should v2 be split into Units?

A. Five Units:
   - **U5 `u5-foundation`**, which everything else needs: the one-time data steps, dish facts and options, the new order lines with swap and remove, staff sign-in with the PIN screen and staff tabs, the new live event names, and the diner design system with the restyled Menu, Cart and My orders and the options sheet. Stories US1.x, US2.x and US3.x.
   - **U6 `u6-diner-extras`**: allergies, the chef's special on the Menu with the Specials screen, the 🛎 sheet with waiter and bill calls, and the order-ready banner.
   - **U7 `u7-kitchen-extras`**: ticket timers, the new-order highlight and chime, and the call chips with Done.
   - **U8 `u8-order-recovery`**: Unavailable and Delayed marks, offers, swaps and removals.
   - **U9 `u9-ratings-and-sales`**: the rating smileys, the Ratings screen and the Sales screens.

   U6 to U9 each need only U5, so Delivery Planning can build them side by side. (Recommended)
B. Three larger Units: U5 the foundation as in A; U6 every diner-side feature (allergies, specials, calls, ready banner, recovery offers, ratings); U7 every staff-side feature (timers, chime, call chips, recovery marks, Specials, Sales and Ratings screens). Fewer handovers, but each feature is split across two Units and tested at the end.
C. One Unit per feature after the foundation (staff sign-in, options, allergies, specials, recovery, calls, timers, alerts, ratings, sales): about eleven small Units. The most parallel work, but many Units editing the same Menu screen and kitchen board files.
X. Other (please specify)

[Answer]: A

## Q2. [Architect] Where are the Specials and Calls server parts built?

The diner Unit shows the running special and makes calls; the kitchen Unit shows call chips and Done. If those server parts live in one feature Unit, the other Unit needs that Unit and cannot be built beside it.

A. Build the Specials and Calls server parts (their storage, rules, routes and events) in U5, the foundation, with their tests. The diner, kitchen and other Units then add only their screens and need only U5, so they can be built side by side. (Recommended)
B. Build Specials in U6 and Calls split across U6 and U7: smaller foundation, but U7 then needs U6 and waits for it.
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

The split also takes these choices. Accept them as a list, or turn them into questions.

- Every Unit is kind `service`: each adds server code, screens and tests to the one app, so each gets the full set of Construction design documents.
- Every Unit is deployed embedded in the one app, as v1's Units were; there is no separate deployment per Unit.
- Sizes: U5 XL (it carries the shared changes and the new look), U6 L, U7 M, U8 L, U9 M.
- A story is mapped to the Unit that finishes it, which runs its manual test cases at sign-off (project rules): for example US8.1 (call the waiter) to U6 and US8.2 (answer a call) to U7, with the Calls server built in U5.
- U5's Bolt is v2's walking skeleton: it ends with the restyled diner screens taking an order with options end to end, and staff signing in to see it on the board.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B

## Follow-up Questions

The team turned the assumptions above into questions.

## Q3. [Architect] What kind is each Unit?

The kind decides which Construction design documents a Unit gets.

A. Every Unit is kind `service`: each adds server code, screens and tests to the one app, so each gets the full set of design documents. (Recommended)
B. U5 `service`; U6 and U7 `ui`, because most of their work is screens; U8 and U9 `service`. The ui Units skip the server design documents, even though they wire into server events.
X. Other (please specify)

[Answer]: A

## Q4. [Architect] How is each Unit deployed?

A. Each Unit is part of the one app, as v1's Units were: one `npm start`, one process, one database file. (Recommended)
B. Each new feature Unit runs as its own small server beside the app. This goes against the brief's one local app (NFR9).
X. Other (please specify)

[Answer]: A

## Q5. [Architect] How big is each Unit?

A. U5 XL (it carries the shared changes and the new look), U6 L, U7 M, U8 L, U9 M. (Recommended)
B. Make U5 smaller by moving the new look and the options sheet into U6, which becomes XL. U6 would then restyle the screens while adding its features.
X. Other (please specify)

[Answer]: A

## Q6. [Architect] How is a story that spans Units mapped?

A. To the Unit that finishes it, which runs its manual test cases at sign-off (project rules). For example US8.1 (call the waiter) goes to U6 and US8.2 (answer a call) to U7, with the Calls server built and tested in U5. (Recommended)
B. To every Unit that touches it, each running its manual test cases at its own sign-off. Some test cases would then be run before the story works end to end.
X. Other (please specify)

[Answer]: A

## Q7. [Architect] What does U5, v2's walking skeleton, prove when it ends?

A. The restyled diner screens take an order with options end to end, a staff member signs in with the PIN to see it on the kitchen board with its options, and a v1 database opened by v2 keeps every v1 bill. (Recommended)
B. Only the server parts: the data steps, options and sign-in pass their tests. The new screens are first seen working in U6.
X. Other (please specify)

[Answer]: A
