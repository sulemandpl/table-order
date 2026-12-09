# Architecture Decisions: Table Order v2

The decisions behind `components.md`. v1's decisions (`aidlc/spaces/default/intents/261205-table-order-app/inception/domain-design/decisions.md`, ADR-001 to ADR-006) still stand; v2's are numbered on from ADR-007 so the two logs never clash. All are Accepted on 2026-12-09 by the team's answers.

## Sources

- Initial description: "Build Table Order v2 from ideas/table-order-v2/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The team's answers in `domain-design-questions.md`. [Q1] [Q2] [Q3] [Q4] [Q5] [Q6] [Q7] [Q8] [Q9] [Q10] [Q11] [Q12]
- Requirements FR1 to FR13 and NFR1 to NFR9; v1's architecture (`aidlc/spaces/default/codekb/table-order/architecture.md`).

## ADR Index

| ADR | Title | Status |
|---|---|---|
| ADR-007 | One new server component per feature | Accepted |
| ADR-008 | Special dishes are hidden Menu dishes; Specials owns launches | Accepted |
| ADR-009 | Staff sign-in by a hashed token in an HTTP-only cookie | Accepted |
| ADR-010 | Menu owns the dish facts and options | Accepted |
| ADR-011 | Only Ordering writes order lines, in a new table | Accepted |
| ADR-012 | Recovery settles offers with a server check; phones filter by allergies | Accepted |
| ADR-013 | A Calls component owns waiter and bill calls | Accepted |
| ADR-014 | One rating per dish per phone per closed visit | Accepted |
| ADR-015 | The sales report is computed when asked and stores nothing | Accepted |
| ADR-016 | Timers, the ready banner and the chime are screen behaviour | Accepted |
| ADR-017 | New diner files beside v1's; cart lines get their own id | Accepted |
| ADR-018 | Every new live event has its own name | Accepted |

## ADR-007: One new server component per feature

- **Context:** v2 adds six features with their own data and rules (staff sign-in, specials, recovery, calls, ratings, sales). v1 loads component folders by convention, and the team wants Units it can build in parallel where they do not depend on each other. [Q1]
- **Decision:** Add StaffAccess, Specials, Recovery, Calls, Ratings and SalesReport as new component folders. v1's Menu and Ordering gain only what belongs to them (dish facts and options; option lines and swap/remove). Billing, LiveUpdates and Platform gain small, named additions.
- **Consequences:**
  - Positive: each feature has one home, its own tests, and can be built and reviewed alone; parallel Bolts mostly touch different folders; v1's components change little.
  - Negative: more folders and more service-to-service calls; Ordering and Menu are still shared by several features, so changes to them must be built first.
  - Security: every new staff route goes through StaffAccess's single check (ADR-009), so no feature can forget it.
- **Alternatives Rejected:**
  - Fold the features into v1's components: each v1 component would take on several jobs, and parallel work would edit the same files.
  - One "v2" component: one large component with many reasons to change.

## ADR-008: Special dishes are hidden Menu dishes; Specials owns launches

- **Context:** A special needs everything a dish has (price, allergens, options, preparation time) plus a launch with a time limit and portions. Ordering, the allergy marks, options and recovery all work on dishes. [Q2]
- **Decision:** Special dishes are Menu dishes marked special and hidden from the Menu unless running. The Specials component owns each launch (`SpecialRun`): the dish, when it ends, and the portions left. Ordering asks Specials to take portions in the place-order transaction.
- **Consequences:**
  - Positive: ordering, allergy marks, options, pricing and recovery handle a special with no extra code; the bill and sales report count it like any dish.
  - Negative: Menu listings must leave hidden specials out unless running, and the Menu data step must add them.
  - Security: launching is staff-only; taking portions is checked on the server, so a phone cannot order past the limit.
- **Alternatives Rejected:**
  - Specials keeping their own dishes: every dish-handling component would learn a second kind of dish.

## ADR-009: Staff sign-in by a hashed token in an HTTP-only cookie

- **Context:** Every staff route and the staff live stream must refuse unsigned requests (FR1.2). The browser's live connection (`EventSource`) cannot send headers. A sign-in lasts 12 hours; wrong PINs are limited per device (FR1.4, FR1.5). The PIN must never appear in code, logs or addresses (NFR2). [Q3]
- **Decision:** StaffAccess turns a correct PIN into a random token sent in an HTTP-only, SameSite cookie, storing only its hash with its expiry; Sign out ends it. One shared check guards every staff route and the staff stream; the cookie travels with the stream by itself. Wrong PINs are counted per network address on the server.
- **Consequences:**
  - Positive: no token in addresses or page scripts, so it cannot leak through logs or be read by page code; the stream needs no special handling; signing out is immediate.
  - Negative: browser tests and v1's staff helpers must sign in first; the cookie ties a sign-in to one browser.
  - Security: hashing the stored token means a copied database gives no working sign-in; the cookie is SameSite=Strict, which blocks cross-site requests; an open staff stream re-checks its sign-in at every 15-second keep-alive and closes after Sign out or expiry; wrong PINs are counted by the connection's own address, trusting no forwarded-address header; the PIN is compared in constant time and never stored. Several staff phones behind one network address share the wrong-PIN count, which is acceptable on a restaurant's own network.
- **Alternatives Rejected:**
  - Token in browser storage, sent as a header and as a query value on the stream: readable by page scripts and visible in addresses and logs.
  - Sign-in by network address alone: anyone on the same address, or behind the same router, would be signed in.

## ADR-010: Menu owns the dish facts and options

- **Context:** Allergens, preparation time and option groups describe dishes; Ordering, Specials, Recovery and the diner screens all read them. v1's menu seed never runs again on an existing database (FR4.3). [Q4]
- **Decision:** Menu owns the facts and option groups beside each dish, and answers "what does this dish cost with these options". A one-time data step adds them to v1's 12 dishes and adds the special dishes.
- **Consequences:**
  - Positive: one owner per dish fact; pricing is done the same way for placing and swapping.
  - Negative: Menu grows; it must be built before the features that read the facts.
- **Alternatives Rejected:**
  - A separate dish-facts component: two components would own parts of one dish.

## ADR-011: Only Ordering writes order lines, in a new table

- **Context:** v1's lines allow a dish only once per order, and SQLite cannot drop that rule without rebuilding the table, which the add-only rule forbids. Recovery must swap and remove lines on placed orders (FR5.6, FR8.4, FR8.5, FR13.2). [Q5]
- **Decision:** Ordering keeps lines in a new order-lines table with their own id, plus their chosen options. A one-time step copies v1's lines into it, leaving v1's table untouched. Ordering offers "swap a line" and "remove a line"; Recovery calls them, and no other component writes lines. Removed lines are kept, marked, and left out of every total.
- **Consequences:**
  - Positive: one place enforces line rules (prices copied, total never rises, last line removed cancels the order); v1's data stays as it was.
  - Negative: two line tables exist, and every v1 read of lines moves to the new one; a mistake in the copy would change bills, so it is tested against v1's bills.
  - Security: answers from phones are checked by Recovery against the offer before Ordering changes anything.
- **Alternatives Rejected:**
  - Recovery writing lines directly: two writers of one table, and line rules duplicated.
  - Rebuilding v1's line table: breaks the add-only database rule.

## ADR-012: Recovery settles offers with a server check; phones filter by allergies

- **Context:** An unanswered offer must settle after 5 minutes even with no phone open (FR8.6). Allergies live only on the phone (FR6.1). The first answer must win across phones (FR8.7). [Q6]
- **Decision:** Recovery owns each `RecoveryOffer`. A check on the server every second settles offers 5 minutes old. Recovery works out the alternatives from Menu's facts; each phone leaves out those unsafe for its own allergies. Ordering tells Recovery when an order completes or is cancelled, through a listener Recovery registers, so offers close without Ordering depending on Recovery.
- **Consequences:**
  - Positive: settling happens on time whatever the phones do; allergies never leave the phone; no dependency cycle.
  - Negative: a timer runs on the server, and tests need a controllable clock.
  - Security: the server checks each answer against the offer's own alternatives, so a phone cannot swap in another or dearer dish.
- **Alternatives Rejected:**
  - Settling only when someone next opens a screen: an unanswered dish could stay on a bill indefinitely.
  - Server-side allergy filtering: the phone would have to send its allergies, against FR6.1.

## ADR-013: A Calls component owns waiter and bill calls

- **Context:** Calls are short-lived, per table, at most one of each type, and end on Done or when the table closes (FR9.1 to FR9.3). [Q7]
- **Decision:** Calls owns `TableCall` rows for the open visit. Billing ends them in the close-table transaction.
- **Consequences:**
  - Positive: Tables stays unchanged; calls have their own events and tests.
  - Negative: Billing depends on one more component.
- **Alternatives Rejected:**
  - Two flags on the visit in Tables: changes a v1 component for a new concern and gives no history of when calls were made.

## ADR-014: One rating per dish per phone per closed visit

- **Context:** Several phones share a table; a later tap replaces an earlier one (FR11.1, A5). There are no diner accounts. [Q8]
- **Decision:** Ratings owns `DishRating`, one per dish per phone per closed visit, the phone told apart by a random phone id kept on the phone.
- **Consequences:**
  - Positive: each diner's view counts; counts stay honest.
  - Negative: a phone that clears its storage gets a new id and could rate again; acceptable for a small restaurant.
  - Security: a rating is accepted only for a dish on that table's latest closed visit.
- **Alternatives Rejected:**
  - One rating per dish for the whole table: the last phone to tap would overwrite the others.

## ADR-015: The sales report is computed when asked and stores nothing

- **Context:** The 30-day figures come from visits, orders and lines that are already kept (FR3). [Q9]
- **Decision:** SalesReport reads through the Tables, Ordering and Billing services when the screen asks, in the restaurant's local time.
- **Consequences:**
  - Positive: figures always match the bills, with nothing to keep in step.
  - Negative: each request reads up to 30 days of orders; fine at one restaurant's volume.
- **Alternatives Rejected:**
  - A daily totals table updated at close: a second copy of the truth that can drift, for example after a swap.

## ADR-016: Timers, the ready banner and the chime are screen behaviour

- **Context:** v1 already publishes `order.placed` and `order.status_changed` and keeps each order's placed time (FR2, FR10). [Q10]
- **Decision:** The ticket timers, the ready banner with vibration and the new-order chime are built in the screens, on v1's events and times.
- **Consequences:**
  - Positive: no new server work; nothing new to keep in step.
  - Negative: a screen that is closed shows nothing, which matches the requirements.
- **Alternatives Rejected:**
  - A Notifications component sending its own events: duplicates v1's events.

## ADR-017: New diner files beside v1's; cart lines get their own id

- **Context:** The diner screens get a new design system while the staff screens keep v1's look; v1's tokens file is shared by both (FR12.1 to FR12.3). The same dish may be in the cart twice (FR5.3). [Q11]
- **Decision:** Add a diner design-system file beside v1's tokens, used only by the diner screens. Add an allergy store beside the cart store. Key cart lines by their own line id.
- **Consequences:**
  - Positive: the staff screens and their mockup-match checks are untouched; the new look is in one place.
  - Negative: two style files to know about; v1 diner tests that key on the dish id are updated and listed under "v1 tests changed".
- **Alternatives Rejected:**
  - Turning v1's tokens into the new design system and copying old values for staff: touches every staff screen's styles for no gain.

## ADR-018: Every new live event has its own name

- **Context:** v1's live client drops any event name it does not know (NFR1). [Q12]
- **Decision:** Each new event gets its own name and is added to the live client's list; each screen applies the ones it needs.
- **Consequences:**
  - Positive: screens update in place within 2 seconds; tests can check each event.
  - Negative: every new event needs a handler in each screen that shows it.
- **Alternatives Rejected:**
  - One generic `v2.changed` event with reloads: slower, heavier, and hides what changed.
