# Units of Work: Table Order v2

v2 is built as five Units, U5 to U9, on top of the signed-off v1 app (Units U1 to U4, never planned again). Each Unit is one Bolt with the same number. Every Unit is part of the one app: one `npm start`, one Node process, one SQLite file, as in v1. Which Units are built side by side is decided at Delivery Planning.

## Sources

- Initial description: "Build Table Order v2 from ideas/table-order-v2/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The team's answers in `units-generation-questions.md`: five Units [Q1]; Specials and Calls server parts in the foundation [Q2]; every Unit kind `service` [Q3]; part of the one app [Q4]; sizes [Q5]; stories mapped to the Unit that finishes them [Q6]; what the walking skeleton proves [Q7].
- The approved component catalogue and decisions (`inception/domain-design/components.md`, `decisions.md`, ADR-007 to ADR-018), the requirements (FR1 to FR13, NFR1 to NFR9) and the stories (US1.1 to US11.2).
- Project rules: v2 Units numbered from U5; a Unit others need is built first; parallel Units use only v1 and Units already built.

## Unit Table

| Unit ID | Directory | Kind | Size | Deployment | Stories it finishes |
|---|---|---|---|---|---|
| U5 | `u5-foundation` | service | XL | Embedded in the one app | US1.1 to US1.5, US2.1, US2.2, US3.1 to US3.3, US4.1, US8.1 |
| U6 | `u6-diner-extras` | service | L | Embedded in the one app | US4.2, US4.3, US5.1 to US5.4, US7.1 |
| U7 | `u7-kitchen-extras` | service | M | Embedded in the one app | US7.2, US8.2, US9.1 |
| U8 | `u8-order-recovery` | service | L | Embedded in the one app | US6.1 to US6.5 |
| U9 | `u9-ratings-and-sales` | service | M | Embedded in the one app | US10.1, US10.2, US11.1, US11.2 |

## U5 `u5-foundation`: the shared foundation and v2's walking skeleton

**Description:** Everything the other v2 Units need, built once and first: the data upgrade, dish facts and options, the new order lines, staff sign-in, the Specials and Calls server parts, the new live event names, and the diner design system with the restyled diner screens.

**Components and what this Unit does to them:**
- **Platform:** the versioned one-time data step pass, run in the fixed component order (Tables, Menu, Specials, Ordering, then the rest), recorded in AppMeta; start-up resolves the staff PIN (FR4.3, FR13.2, FR1.3).
- **Menu:** allergens and preparation time per dish, option groups and choices, the hidden special dishes, and "price this dish with these options"; v1's sold-out route moves behind the staff check (FR4, FR5.1, FR5.2, FR1.2).
- **Ordering:** the new order-lines table with line options, the copy of v1's lines, prices copied at ordering, the same dish twice with different options, "swap a line" and "remove a line", the status listener hook (every status change, cancels included), taking special portions through Specials in the place-order transaction; staff-only status moves (FR5.3 to FR5.6, FR8.4, FR8.5 server side, FR1.2).
- **StaffAccess (new):** PIN sign-in, hashed token in an HTTP-only SameSite=Strict cookie, 12-hour expiry, Sign out, wrong-PIN wait counted per connection address, cleanup of old rows, the one staff check on every staff route (FR1).
- **Specials (new), server part:** `SpecialRun` storage, launch and end rules, the portion action Ordering calls, the 5-minute check that ends specials, routes and `special.*` events, with their tests (FR7 server side). The Specials screen is U6's.
- **Calls (new), server part:** `TableCall` storage, open and Done rules (one of each type per table), routes and `call.*` events, with their tests (FR9 server side). The diner's 🛎 sheet is built here too (see DinerApp); the kitchen's call chips are U7's.
- **Billing:** option lines and their prices on the bill; ends open calls in the close-table transaction (FR5.5, FR9.3).
- **LiveUpdates:** every new event name added to the live client's list; the staff stream guarded and re-checked at each keep-alive (FR1.2, FR1.4, NFR1).
- **DinerApp:** the diner design-system file beside v1's tokens; the restyled Menu, Cart and My orders (bottom tab bar and sticky category pills kept); the options sheet; cart lines keyed by their own line id; the allergy store (saved on the phone) and the "My allergies" sheet that sets it, so U6 and U8 can both read it, and their manual tests set allergies on screen, without needing each other; the 🛎 sheet with "Call waiter" and "Ask for the bill", so U7's manual tests can start a call on screen (FR12, FR5, FR6.1, FR9.1). It also provides the named mount points later Units fill with their own component files, so no two Units edit the same screen file:
  - **Menu top**, above the category pills (U6's special card);
  - **Menu card**, beside the price row (U6's allergy mark);
  - **Cart add notice**, shown before a dish is added (U6's unsafe-dish warning);
  - **App overlay**, above every diner tab (U6's ready banner; U8's offer prompt);
  - **My orders card**, per line (U8's offer and line notices);
  - **After close**, the screen My orders shows once the table is closed (U9's rating smileys).
- **StaffApp:** the PIN screen, Sign out, and a staff tab bar built from the screens found in one folder, loaded by convention: each screen file declares its tab's label and order, so a tab appears only once its Unit has added its screen file (Specials in U6, Ratings and Sales in U9) and no shared router or tab list is edited; mount points on the kitchen ticket for line marks (U8), the timer (U7) and call chips (U7) (FR1, FR12.3).

**Responsibilities it delivers:** the restyled diner screens take an order with options end to end; a staff member signs in with the PIN and sees it on the kitchen board with its options; a v1 database opened by v2 keeps every v1 order and bill [Q7].

**Implementation notes and constraints:**
- U5 is the largest Unit (XL), and every other v2 Unit needs it; that risk is for Delivery Planning to weigh.
- Contract Design pins down each named mount point (its props and what it may show) before any Unit that fills it is built.
- Database changes only add tables, or columns with defaults; v1's line table is kept untouched and read only by the copy step (FR13, ADR-011).
- v1's tests stay in the suite; any v1 test that keys the cart on dish id, or calls a staff route without signing in, is updated and listed under "v1 tests changed" (ADR-009, ADR-017).
- The staff PIN comes from an environment variable, never from code (NFR2).
- Its mockup-match spec covers the restyled Menu, Cart, My orders, the options sheet, the "My allergies" sheet, the 🛎 sheet and the PIN screen, leaving out what later Units own.

## U6 `u6-diner-extras`: allergy marks, specials and the ready banner

**Description:** The diner-side features that need only the foundation, plus the staff Specials screen.

**Components and what this Unit does to them:**
- **DinerApp:** allergy marks naming every allergen on Menu cards, read from U5's allergy store; the warning before adding an unsafe dish; the special's card at the top of the Menu with portions and time left, ordering it; the order-ready banner with vibration on any tab; each in U5's named mount points (FR6.2, FR6.3, FR7 diner side, FR2.1).
- **StaffApp:** the Specials screen: choose a special, set the time and portions, launch, see it running, end it (FR7 staff side).

**Implementation notes and constraints:** uses only the Specials and Calls server parts and the allergy store built in U5; adds no server component. Its mockup-match spec covers the Menu's allergy and special states, the ready banner and the Specials screen.

## U7 `u7-kitchen-extras`: timers, the new-order alert and call chips

**Description:** The kitchen board's extras.

**Components and what this Unit does to them:**
- **StaffApp:** ticket timers that turn amber and red, updated every 30 seconds; the new-order highlight and chime with its on/off setting (`ChimeSetting`); call chips on the board with Done (FR10, FR2.2, FR9.2).

**Implementation notes and constraints:** fills U5's kitchen-ticket slots; uses v1's events and order times and U5's Calls server part; adds no server component. Its mockup-match spec covers the kitchen board's timer, chime and call states.

## U8 `u8-order-recovery`: unavailable and delayed dishes

**Description:** Smart order recovery, end to end.

**Components and what this Unit does to them:**
- **Recovery (new):** `RecoveryOffer` storage; working out alternatives from Menu's facts; offers to the table; answers accepted only from the offer's own table while its visit is open and checked against the offer's own alternatives; the 5-minute settle check; closing offers through Ordering's status listener; `recovery.*` events (FR8).
- **StaffApp:** Unavailable and Delayed marks on ticket lines, "Asked table" with its time, in U5's ticket slots (FR8.1).
- **DinerApp:** the offer on My orders, alternatives filtered by the phone's allergies from U5's store, swap with one tap, remove, keep waiting (FR8.2 to FR8.6).

**Implementation notes and constraints:** calls Ordering's swap and remove from U5, never writes lines itself (ADR-011); needs a controllable clock in tests. Its mockup-match spec covers the kitchen board's `marked` state and the diner's offer states.

## U9 `u9-ratings-and-sales`: ratings, the Ratings screen and Sales

**Description:** What happens after the table closes, and the owner's look back.

**Components and what this Unit does to them:**
- **Ratings (new):** `DishRating`, one per dish per phone per closed visit, accepted only for a dish on the table's latest closed visit; today's best and worst dishes (FR11).
- **SalesReport (new):** the last 30 days by local day, each day's visits, computed when asked (FR3).
- **Tables:** two new read answers: visits closed in a time range, and whether a closed visit is still the table's latest (FR3.1, FR11.4).
- **Billing:** the bill of a closed visit, with the same rules as an open one (FR3.2).
- **DinerApp:** the rating smileys after the table closes, with the phone id (FR11.1 to FR11.3).
- **StaffApp:** the Ratings screen and the Sales screens with the chart and the day-by-day table (FR11.5, FR3).

**Implementation notes and constraints:** read-only over v1 and U5 data except its own ratings table. Its mockup-match spec covers the Ratings and Sales screens and the diner's rating state.

## Cross-cutting rules for every Unit

- Browser tests in `e2e/<unit>/` and a mockup-match spec for every refined mockup it builds; screenshots in `test-results/mockup-match/<unit>/`.
- Ports and the database file from `PORT`, `E2E_PORT` and `DB_FILE`.
- The verification command `npm test && npm run test:e2e` runs v1's tests and v2's together.
- Screens keep the bottom tab bar, the sticky category pills, 44 px touch areas, reduced motion and keyboard access.

## Assumptions & Open Questions

None.
