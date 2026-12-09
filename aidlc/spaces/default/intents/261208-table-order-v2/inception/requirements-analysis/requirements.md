# Requirements: Table Order v2

Built from the approved intent statement (`ideation/intent-capture/intent-statement.md`), the approved scope document (`ideation/scope-definition/scope-document.md`), the v1 code knowledge base (`aidlc/spaces/default/codekb/table-order/business-overview.md`, `architecture.md`, `code-structure.md`) and the answers in `requirements-analysis-questions.md`.

How sources are written below: **F1 to F10** and **C1 to C7** are the features and v1 changes in the scope document; **RA Q<n>** is a question in this stage's questions file; **IC Q<n>** and **SD Q<n>** are questions in the Intent Capture and Scope Definition question files.

## Intent Analysis

- **What the team is trying to achieve:** turn the signed-off Table Order v1 into a product a restaurant would choose over its competitors, by bringing back features v1 left out, adding features most ordering apps lack, and giving the diner screens a professional look (intent statement).
- **Request type:** enhancement of an existing app (brownfield). v1 stays exactly as signed off, except for the seven changes C1 to C7.
- **Scope:** system-wide. Every v1 component is touched by at least one feature: tables, menu, ordering, billing, live updates, both shells and every screen (`architecture.md`, "Where v2 changes v1").
- **Complexity:** complex. Ten features, all Must (SD Q1). The hardest parts are Smart Order Recovery and Make it yours: both change v1's rule that an order never changes after it is placed, and that a dish appears only once per order.
- **Success:** the four metrics SM1 to SM4 in the intent statement. Every picked feature works end to end, the full test suite passes with v1's tests included, every new or changed screen matches its mockup, and the work is handed in by Friday 11 December 2026.

## Functional Requirements

Each requirement has a pass/fail criterion. "Within 2 seconds" always means on the restaurant's own network, measured from the action to the change on the other screen (NFR1).

### FR1 Staff PIN (F1, C5)

- **FR1.1** Every staff page (`/staff`, `/staff/tables/<id>` and every new staff screen: specials, past visits and sales, today's ratings) shows a PIN screen until the browser is signed in. Pass: opening `/staff` in a fresh browser shows the PIN screen and no order data. (RA Q1, brief open question 3)
- **FR1.2** Every staff action on the server refuses a request from a browser that is not signed in: v1's five staff actions (move an order, mark a dish sold out or back, load the bill, close the table, the staff live stream) and every new staff action. Pass: each one answers "sign-in required" with no data and changes nothing. (RA Q1, C5)
- **FR1.3** The PIN is read from the `STAFF_PIN` setting when the app starts and must be 4 to 6 digits. If the setting is not set, the app makes up a random 6-digit PIN and prints it once in the terminal. A value that is not 4 to 6 digits stops the app at start with a message naming `STAFF_PIN` and the expected form. Pass: each of the three cases behaves as stated. (RA Q1)
- **FR1.4** One PIN serves all staff. A sign-in lasts 12 hours on that browser, or until staff tap Sign out; after either, the next staff page or action asks for the PIN again. Pass: a sign-in older than 12 hours is refused; Sign out ends it at once. (RA Q1)
- **FR1.5** After 5 wrong PINs in a row from one device, that device must wait 30 seconds before it can try again, and the PIN screen says how long is left. The count is kept on the server by the device's network address, so clearing the browser's data does not reset it. A correct PIN resets the count. Pass: the 6th try within 30 seconds is refused without checking the PIN, also from a fresh browser on the same device. (RA Q8)
- **FR1.6** Diner pages, diner actions and the diner live stream stay open with no PIN, exactly as in v1. Pass: v1's diner tests pass unchanged. (C5, scope "Changes to v1")

### FR2 Notifications (F2, C7)

- **FR2.1** When an order turns Completed, the diner sees a banner naming the order number on whichever diner screen is open (Menu, Cart or My orders), within 2 seconds. The phone vibrates briefly where it can. There is no sound. The banner can be dismissed and does not cover the bottom tab bar. Pass: with My orders closed and the Menu open, completing the order on the board shows the banner on the Menu. (RA Q9)
- **FR2.2** When a new order arrives, its ticket on the kitchen board is highlighted for 10 seconds and a short chime plays. Staff can mute the chime on the board; the choice is remembered on that browser. Pass: a placed order shows the highlight for 10 seconds; with mute on, no chime plays. (RA Q10)
- **FR2.3** Nothing v1 already shows changes because of these alerts: v1's status chips, progress and announcements stay. (SD Q5)

### FR3 Past Visits and Sales (F3)

- **FR3.1** A staff screen lists the last 30 days, one row per day, newest first, by the restaurant's local calendar day. Each row shows the number of closed visits, the takings (the sum of the day's orders, leaving out cancelled orders), the 3 best-selling dishes by quantity (ties go to the dish with the higher takings, then by name), and the average time from order to Completed. Pass: seeded visits on known days produce the expected rows. (F3, RA Q18)
- **FR3.2** Staff can open a day to see its visits: table, opened time, closed time and total. Pass: opening a day lists exactly its closed visits. (RA Q18)
- **FR3.3** The average time from order to Completed counts only Completed orders, from the time each was placed to the time it was completed. A day with no Completed orders shows "n/a", never 0. A day with no visits shows 0 visits and 0 takings. Pass: each case shows the stated value. (F3, corner checklist "unknown vs zero")
- **FR3.4** A visit counts on the day it was closed. Visits still open are not counted. Pass: an open visit never appears in a row.

### FR4 Dish Facts (groundwork for F4, F6, F7)

- **FR4.1** Every dish has its allergens and a typical preparation time in whole minutes (1 to 120). The allergens are any of the 14 that restaurants must declare, or none: celery, cereals containing gluten, crustaceans, eggs, fish, lupin, milk, molluscs, mustard, tree nuts, peanuts, sesame, soya and sulphites. Pass: every dish on the Menu has a preparation time and an allergen list (possibly empty) drawn only from these 14. (RA Q15, IC Q12)
- **FR4.2** Dishes where options make sense have option groups; other dishes have none. At the least, every Main has a spice-level group, every Drink has a size group, and at least one Starter and one Main have a several-choice group (for example no onions, extra cheese). Functional Design names the groups for each dish. Pass: the Menu meets these minimums. (RA Q15)
- **FR4.3** v1's 12 dishes get these facts, and the special dishes of FR7.1 are added, through a one-time data step that runs when v2 first starts, because v1's menu seed never runs again. The step only adds: no v1 dish, price or order changes. Running it again changes nothing. Pass: a v1 database started under v2 shows all 12 dishes with their facts, has the special dishes ready to launch, and keeps every v1 order unchanged. (RA Q15, constraint "database only adds")
- **FR4.4** A fresh, empty database gets v1's menu and tables plus the dish facts and the special dishes (FR7.1). Pass: v1's seed tests pass and the new facts are present.

### FR5 Make It Yours (F4, C2)

- **FR5.1** A diner can open a dish with options and choose them before adding it. A one-choice group (spice level, size) always has one option selected, the first by default. A several-choice group (no onions, extra cheese) may have none, some or all selected. The price shown updates as options change. Pass: choosing options changes the shown price by their sum. (F4, RA Q16)
- **FR5.2** Each option adds 0 or more cents to the dish's price. A line's price is (dish price + the chosen options' prices) × quantity, in whole cents. Names and prices of the dish and its options are copied into the order when it is placed, as v1 does, so a later menu change never alters a placed order. Pass: a dish of 1,200 cents with options of 150 and 0 cents, quantity 2, costs 2,700 cents. (F4, RA Q16)
- **FR5.3** Each time a diner adds a dish with options chosen, it becomes its own line in the Cart with its own quantity. The same dish may appear on one order more than once, each time with different options. Adding a dish without options again raises that line's quantity, as in v1. Pass: two burgers with different spice levels show as two Cart lines and two ticket lines. (C2, RA Q16)
- **FR5.4** The kitchen ticket, My orders and the table bill show each line's chosen options under the dish name. Pass: the options chosen in the Cart appear on all three. (F4)
- **FR5.5** An order holds 1 to 12 lines, and each line a quantity of 1 to 20, as in v1; an order outside those limits is refused with a message naming the limit. (v1 rule, `business-overview.md`)
- **FR5.6** Order lines are kept in a new order-lines table that allows the same dish more than once. Every v1 order line is copied into it once when v2 first starts, and from then on lines are read and written only there. v1's own order-lines table stays as it was. Pass: after the copy, every v1 order shows the same lines, prices and total as before, and v1's table still holds its original rows. (RA Q6)

### FR6 Allergy Shield (F6, C3)

- **FR6.1** A diner can choose their allergies from the 14 food allergens and change them at any time from the diner screens. They are kept on the phone and remembered across visits on that phone; there are no diner accounts. Pass: allergies set before a table is closed are still set at the next visit on the same phone. (F6, RA Q17)
- **FR6.2** With allergies set, the Menu marks every dish that contains one of them, naming which. The mark is a label and an icon, never colour alone. Pass: a diner allergic to milk sees every dish with milk marked "Contains milk". (C3, NFR3)
- **FR6.3** Before an order holding an unsafe dish is placed, the Cart warns the diner, naming each unsafe dish and its allergens. The diner can go back, or confirm and place the order anyway. Pass: confirming places the order; going back places nothing. (C3, RA Q17)
- **FR6.4** With no allergies set, the Menu and Cart behave exactly as in v1: no marks, no warning. Pass: v1's Menu and Cart tests pass with no allergies set. (scope "Changes to v1")

### FR7 Chef's Special Drop (F5, C7)

- **FR7.1** Signed-in staff can launch one of a few special dishes that come with the app. Each has a name, picture, description, price, category, allergens, preparation time and options, and is hidden from the Menu until launched. Staff set how long it runs (5 to 120 minutes) and how many there are (1 to 99). Values outside those ranges are refused with the range shown. (RA Q4)
- **FR7.2** A launched special appears on every open Menu within 2 seconds, with a countdown and the number left. Diners can add it to the Cart like any dish, with its options and allergy marks. Pass: a Menu open before the launch shows the special without a reload. (F5)
- **FR7.3** Each placed order reduces the special's number left by its quantity. An order asking for more than is left, or placed after the time ran out, is refused, naming the special, as v1 does for a sold-out dish. Pass: with 2 left, an order for 3 is refused and an order for 2 succeeds. (F5, corner checklist "concurrency")
- **FR7.4** The special disappears from every open Menu within 2 seconds when none are left or its time runs out. A Cart holding it says it is no longer available, as v1 does for a sold-out dish. Pass: both endings remove it from an open Menu. (F5)
- **FR7.5** Only one special runs at a time; launching another while one runs is refused with a message naming the running one. (assumption A1)

### FR8 Smart Order Recovery (F7, C4)

- **FR8.1** On a ticket on the kitchen board, staff can mark a dish "unavailable" or "delayed" with one tap. The mark reaches every order holding that dish that is not yet Completed (Pending or Preparing). Marking a dish unavailable also marks it sold out on the Menu, as v1's sold-out mark does. Pass: two open orders holding the dish both get an offer; a Completed order does not. (IC Q9, RA Q12)
- **FR8.2** Within 2 seconds, each affected table's diner screens show an offer naming the affected dish and why (unavailable or delayed), with up to 3 alternatives. An alternative must: be from the same category; be safe for the allergies set on the phone showing the offer; cost the same or less than the affected dish with its chosen options, counting the alternative with the options it would actually get on the swap (those carried over as in FR8.4, and its defaults for any other group), so a dish that would end up dearer is never listed; have the same or a shorter preparation time; not be sold out. Alternatives are listed quickest first, then cheapest, then by name. Pass: a dish that breaks any one rule is never listed. (IC Q7, IC Q8, IC Q11, IC Q12, RA Q13)
- **FR8.3** Next to the alternatives, the diner can tap "Remove this dish" and, for a delayed dish only, "Keep waiting". When no alternative fits, only those choices are shown. (RA Q2)
- **FR8.4** One tap on an alternative swaps it into the order. The new line keeps the affected dish's quantity; options carry over where the alternative has the same option group, and otherwise its defaults apply. Its name and price are copied in as when an order is placed. Within 2 seconds the kitchen ticket marks the line "Changed", and My orders and the table bill show the new total. Pass: all three screens agree on the new line and total. (IC Q2, IC Q8, RA Q14, C4)
- **FR8.5** "Remove this dish" takes the line off the order, and the total goes down on My orders and the bill within 2 seconds. When the last line of an order is removed, the order becomes Cancelled. "Keep waiting" leaves the order unchanged and closes the offer. (RA Q2, assumption A3)
- **FR8.6** If the diner has not answered 5 minutes after the mark, an unavailable dish is removed as in FR8.5, and a delayed dish stays on the order. Either way the offer closes. The 5 minutes count from the mark even when no diner screen at the table is open; a phone that opens later shows the offer for the time left, and once it has closed, My orders shows the removed dish as "Removed: unavailable". Pass: with no answer, and also with no phone open, the order changes as stated at 5 minutes. (RA Q2)
- **FR8.7** The first answer wins. If another phone at the table, or the 5-minute limit, has already settled the offer, a later answer changes nothing and the screen shows what was chosen. Each phone at the table shows the offer with the alternatives that are safe for its own allergies. If the order is Completed before an answer for a delayed dish, the offer closes with no change. Pass: two phones answering at once produce one swap. (corner checklist "two actors at once", assumptions A4 and A6)
- **FR8.8** A swap or removal never raises the order's total. Pass: no path in FR8.4 to FR8.6 ends with a higher total. (IC Q11)

### FR9 Call the Waiter / Ask for the Bill (F8, C6)

- **FR9.1** The diner screens have two buttons, "Call the waiter" and "Ask for the bill". Pressing one makes the table's card on the kitchen board pulse within 2 seconds, labelled with which call it is. (F8)
- **FR9.2** The card pulses until staff tap Done on it. Until then the diner sees "Staff are on the way", and pressing the same button again changes nothing. Both calls can be open at once, each with its own Done. Pass: Done stops the pulse and the diner's notice within 2 seconds. (RA Q11)
- **FR9.3** Closing the table ends any open call. Pass: a closed table's card never pulses. (corner checklist "stale state")
- **FR9.4** With reduced motion asked for by the device, the card is highlighted without pulsing. (NFR3)

### FR10 Kitchen Ticket Timers (F9, C6)

- **FR10.1** Each ticket that is not yet Completed shows how long ago its order was placed. The time updates every 30 seconds, as v1's board does. (RA Q19)
- **FR10.2** A ticket turns amber once its order is 10 minutes old and red once it is 20 minutes old, counted from when the order was placed. Its colour changes within 30 seconds of crossing a limit. A Completed ticket has no timer colour. Besides the colour, the ticket shows a word ("Waiting long", "Late"). Pass: with the clock set, tickets 9, 11 and 21 minutes old show none, amber and red. (RA Q3, RA Q19, NFR3)
- **FR10.3** The kitchen board otherwise keeps v1's look. (SD Q3, C6)

### FR11 Rate Your Meal (F10, C7)

- **FR11.1** When the table is closed, the phone's "This table was closed" notice lists each dish on that visit's bill with three smileys: happy, neutral and unhappy, each with a text label. Dishes removed by Smart Order Recovery and dishes on cancelled orders are not listed. One tap rates a dish; a later tap on the same dish replaces the rating. The phone remembers the closed visit, so the rating prompt is still offered after a reload, until a new visit opens at the table. Pass: a tap is recorded and shown as chosen, and the prompt returns after a reload. (F10, RA Q5, assumption A5)
- **FR11.2** A ratings screen for signed-in staff shows, for today, each rated dish's counts of happy, neutral and unhappy ratings. (RA Q5)
- **FR11.3** At the top it shows today's 3 best and 3 worst dishes by score, where score = share of happy ratings − share of unhappy ratings. Only dishes with at least 2 ratings today are ranked; ties go to the dish with more ratings, then by name. With fewer than 2 rated dishes, the list says there are not enough ratings yet. Pass: known ratings produce the expected order. (RA Q7)
- **FR11.4** Only dishes on a closed visit can be rated, and only from that table's phones, until the next visit opens at the table. Pass: a rating for a dish not on the visit is refused. (corner checklist "invalid input")

### FR12 Design System and the Diner Screens' New Look (C1)

- **FR12.1** A small design system is written down once: colours, type scale, spacing, radius, shadows and components. Every new screen and v1's Menu, Cart and My orders use it. (SD Q3, C1)
- **FR12.2** Menu, Cart and My orders keep v1's bottom tab bar (with the Cart count), the sticky category pills, 44 px touch areas, reduced motion and keyboard access. Pass: v1's checks for these still pass, updated only where the new look changes a label or style. (C1, brief "Design")
- **FR12.3** The diner screens get their own set of design values. The kitchen board and the table bill keep v1's design file and look, apart from the additions in C6 and C7. Pass: the v1 kitchen board and bill mockup-match checks still pass. They are updated only where C5, C6, C7 or F4 add something to those screens (the PIN, timers, call pulses, options, the "Changed" mark), and each update is listed under "v1 tests changed". (RA Q20, SD Q3)
- **FR12.4** Every new or changed screen has a high-fidelity standalone HTML mockup in v2's record, and the built screen matches it (mockup-match spec). v1's mockups are not edited. (brief "Design", SM3)

### FR13 Protecting v1

- **FR13.1** Every v1 screen and behaviour not named in C1 to C7 works as it was signed off. Pass: v1's tests pass. A v1 test is changed only when one of C1 to C7 makes it out of date, and each such change is listed with its reason in the Unit's `code-summary.md` under "v1 tests changed". (scope "Changes to v1")
- **FR13.2** The database only gains new tables and new columns with defaults. v1 data is migrated, never wiped, and a v1 database opened by v2 keeps every visit, order and line. Pass: a copy of a v1 database opened by v2 gives the same bills as v1. (scope "Changes to v1", RA Q6)

## Non-Functional Requirements

- **NFR1 Live updates:** every new live change (special launched, sold out or ended; recovery offer; swap; removal; call; call answered; order ready; new order) reaches every open screen it concerns within 2 seconds on the restaurant's own network, and a screen that reconnects catches up as v1's screens do. Every new kind of live change is understood by the screens; none is silently dropped. (`architecture.md`, F2, F5, F7, F8)
- **NFR2 Security:** the PIN is never written into the code, the tests' committed files or any log, and the terminal shows it only in the one case of FR1.3. The sign-in is checked on the server for every staff action and the staff live stream, so no staff data or action is reachable without it. Every new input (options, allergies, special time and stock, ratings, recovery answers, PIN) is checked on the server, and a bad one is refused with a message naming the field. (C5, construction rules "Security")
- **NFR3 Accessibility:** every new control works by keyboard and has a 44 px touch area; no status is shown by colour alone (timers, allergy marks, smileys, call pulses carry words or icons too); all motion stops when the device asks for reduced motion. (brief "Design", project rules "Screen design")
- **NFR4 Tests:** `npm test && npm run test:e2e` passes with v1's tests included. Every Unit adds unit and integration tests, Playwright tests for its main flows, and a mockup-match spec for every new or changed screen. The 80% line-coverage floor in `vitest.config.ts` is kept and never lowered. Browsers checked: Chromium, the installed Google Chrome and WebKit; never Firefox. (SM2, project Testing Posture)
- **NFR5 Ports and database file:** every port and the database file still come from `PORT`, `E2E_PORT` and `DB_FILE`, so Bolts built at the same time never share either. (brief "Tech & data")
- **NFR6 Money:** every price, option price, total and takings figure is whole cents; shown totals equal the sum of their shown lines. (corner checklist "money")
- **NFR7 Time:** "today", "a day" and the 30 days of FR3 follow the restaurant's local time (the computer running the app). Ages and durations come from stored times, so they are never negative. (corner checklist "time")
- **NFR8 All or nothing:** every new change (a swap, a removal, a special's stock going down, a call, a rating) is saved together with its live update, or not at all; a repeated tap or a retried request never applies a change twice. (`architecture.md`, corner checklist "double submit")
- **NFR9 Runs locally:** `npm install && npm start` still runs the whole app at http://localhost:3000, with no new external or paid service. (brief "Tech & data", scope "Out of Scope")

## Constraints

- **Stack:** React single-page app, Node.js with Express, SQLite and Server-Sent Events, as in v1 (brief "Tech & data", `code-structure.md`).
- **v1 is protected:** only C1 to C7 change v1; v1's records and mockups are never edited; v2 writes into its own record (scope document, project rules "Protecting v1").
- **Database only adds** new tables and new columns with defaults; v1 data is migrated, never wiped; v1's seed still loads (project rules).
- **Units from U5,** one Bolt per Unit; the split and build order are the team's decisions in Units Generation and Delivery Planning (brief "Units and Bolts").
- **Deadline:** handed in by Friday 11 December 2026, end of day (SM4).

## Assumptions

Points this stage settled that no question covered. Each can be changed at the approval gate.

- **A1 One special at a time.** The feature describes "a limited special"; one at a time keeps the Menu and the countdown simple (FR7.5).
- **A2 Adding a plain dish again raises its quantity.** This is v1's behaviour for dishes without options and nothing asked to change it (FR5.3).
- **A3 Removing an order's last dish cancels the order.** An order with no lines cannot be billed or prepared (FR8.5).
- **A4 A delayed dish's offer closes if the order is Completed first.** The delay no longer matters once the food is ready (FR8.7).
- **A5 A later smiley replaces an earlier one.** One rating per dish per phone keeps the counts honest (FR11.1).
- **A6 The phone filters alternatives by its own allergies.** Allergies live only on the phone (RA Q17), so the phone showing the offer leaves out what is unsafe for it (FR8.2).
- **A7 The diner screens keep v1's addresses** (`/table/<id>`), and the new staff screens sit under `/staff`.

## Out of Scope

- Payments, native mobile apps, cloud deployment, diner accounts, email or SMS, and anything needing a paid external service (intent statement).
- The List A, B and C features the team did not pick, among them QR codes, Menu management, Multi-language, Honest wait time, Kitchen stations, Live floor map, Shared table cart, Animated order tracker, "Same again", Manager TV wall and Dark mode (scope document).
- A new look for the kitchen board and the table bill (SD Q3).
- Separate staff accounts or roles; one PIN serves all staff (RA Q1).
- Staff creating or editing dishes, including specials (RA Q4; Menu management is not picked).
- Sound on the diner's phone (RA Q9).
- Any v1 change not in C1 to C7 (SD Q4, SD Q5).

## Open Questions

None for the team. Design details left to later stages: how the sign-in travels with the staff live stream (Contract Design), the new tables and the one-time data steps (Domain Design), the special dishes' content and the option groups per dish (Functional Design), and the screens' look (Refined Mockups).

## Traceability to the Scope

| Scope item | Requirements |
|---|---|
| F1 Staff PIN, C5 | FR1.1 to FR1.6 |
| F2 Notifications, C7 | FR2.1 to FR2.3 |
| F3 Past visits and sales | FR3.1 to FR3.4 |
| F4 Make it yours, C2 | FR4.1 to FR4.4, FR5.1 to FR5.6 |
| F5 Chef's special drop, C7 | FR7.1 to FR7.5 |
| F6 Allergy shield, C3 | FR4.1, FR6.1 to FR6.4 |
| F7 Smart Order Recovery, C4 | FR8.1 to FR8.8 |
| F8 Call the waiter / Ask for the bill, C6 | FR9.1 to FR9.4 |
| F9 Kitchen ticket timers, C6 | FR10.1 to FR10.3 |
| F10 Rate your meal, C7 | FR11.1 to FR11.4 |
| C1 Diner screens' new look, design system | FR12.1 to FR12.4 |
| Protecting v1 | FR13.1, FR13.2 |
| SM1 to SM4 | NFR1 to NFR9, FR12.4, FR13.1 |
