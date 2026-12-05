# Architecture Decisions

The significant choices made at Domain Design, from `components.md`. Each ADR covers its Context, Decision, Consequences (including security), and Alternatives Rejected. Requirements are cited from `requirements.md`.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". The brief names React, Node/Express, SQLite and Server-Sent Events, and says the app runs locally only. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]

## ADR Index

| ADR | Title | Status |
|---|---|---|
| ADR-001 | Split the app into eight components | Proposed (the team chooses at the gate) |
| ADR-002 | Billing owns closing a table | Accepted |
| ADR-003 | One live-event component with catch-up by sequence number | Accepted |
| ADR-004 | The cart lives on the diner's device | Accepted |
| ADR-005 | Order lines copy the item's name and price | Accepted |
| ADR-006 | Status changes are compare-and-set; the first change wins | Accepted |

## ADR-001: Split the app into eight components

**Status:** Proposed. The team chooses at the gate (Q1 in `domain-design-questions.md`).

**Context**
- The app has three groups of business rules that change for different reasons and at different moments of a visit:
  - menu and availability, which staff change mid-service;
  - ordering and statuses, the busiest path;
  - the bill and close, at the end of the visit.
- The team's plan builds a walking skeleton first, then the diner screens and the kitchen board in parallel, then the bill and close. Units Generation needs building blocks that let those slices be built without touching each other.

**Decision**
- Use eight components: Menu, Tables, Ordering, Billing, LiveUpdates, DinerApp, StaffApp and Platform (Option A).
- Their dependencies form a graph with no cycles: Ordering uses Menu and Tables; Billing uses Ordering and Tables.

**Consequences**
- Positive:
  - Each rule lives in exactly one place.
  - Billing can be built after Ordering without changing it.
  - The two screen components depend only on server components, never on each other.
- Negative:
  - There are more internal calls.
  - All server components share one SQLite file, so the "each writes only its own tables" rule must be kept by discipline and review.
- Security:
  - Every server component checks its own inputs (NFR5), so no component trusts another's caller.
  - Staff actions are unprotected by design (requirements Q3, staff-access note); keeping them in their own routes makes adding a PIN later a change to one place.

**Alternatives Rejected**
- **Option B, merge Tables and Billing into Ordering:** fewer calls, but one large component, and the bill and close can't be built in parallel with ordering.
- **Option C, one "Restaurant" server component plus Platform and the two screen components:** the simplest wiring, but every rule is in one place and nothing can be built in parallel except the screens.

## ADR-002: Billing owns closing a table

**Status:** Accepted

**Context**
- A table may close only when it has orders and none is still Pending or Preparing (FR10.2, FR10.3).
- A close and a new order at the same moment must be settled one after the other (FR10.7).
- If Tables owned the close it would need Ordering's statuses, while Ordering already needs Tables for the visit. That is a dependency cycle.

**Decision**
- Billing owns the close.
- In one transaction, started with an immediate write lock before anything is read, it reads the visit's orders through Ordering, checks the rules, and asks Tables to close the visit.
- The transaction is handed down to Ordering and Tables, and the table-closed event is written in it too.
- Cancelled orders count as orders, so a visit whose orders were all cancelled can be closed with a $0.00 bill.
- Each placement carries the visit its phone last saw, and Ordering places it in its own write-locked transaction. Whichever lands first decides:
  - an order that lands first makes the close refuse, naming that order;
  - an order that lands after the close carries the closed visit. It is refused, and its phone shows "This table was closed" (FR10.7).
- Only a placement made after seeing the table free opens a new visit.

**Consequences**
- Positive:
  - There are no cycles.
  - The race has one clear outcome and is easy to test.
  - The close rules sit next to the bill they protect.
- Negative:
  - Every write needs the shared transaction helper and the write lock up front. Functional Design must make both explicit.
  - The phone must send the visit it saw with each order.
- Security:
  - A close request is checked on the server whatever the screen shows, so a stale or forged request is refused (AC4.2.2).

**Alternatives Rejected**
- **Tables owns the close:** this creates the Tables-to-Ordering cycle.
- **Ordering owns the close:** this puts end-of-visit rules into the busiest component, and stops the bill being built in parallel with ordering.

## ADR-003: One live-event component with catch-up by sequence number

**Status:** Accepted

**Context**
- Every screen must show changes within 2 seconds (NFR1) and catch up after a dropped connection (NFR2).
- That includes a phone that missed the table being closed (AC4.3.2).
- The brief names Server-Sent Events.

**Decision**
- LiveUpdates records each event with an increasing sequence number and keeps one hour of events.
- Screens subscribe over one stream. Staff receive everything; a diner's phone receives its table's events and menu changes.
- On reconnect a screen sends the last sequence it saw and receives what it missed.
- Each database has a random stream id. A sequence older than the oldest event kept, or a different stream id, tells the screen to reload its data.
- A diner's reload always asks Tables whether its visit is still open, so "This table was closed" survives any length of time offline.
- Each event is written in the same transaction as its change, and streamed after commit, so no committed change is ever without its event.

**Consequences**
- Positive:
  - Menu, Ordering and Billing publish without knowing who listens.
  - Catch-up is one rule for every screen.
- Negative:
  - Events are stored and pruned.
  - Screens must apply events idempotently, in case of a duplicate after a reconnect.
- Security:
  - Events carry only ids, statuses and plain text, never markup (NFR5).
  - A diner's stream is filtered by table, so one table's phone never receives another table's orders.

**Alternatives Rejected**
- **Polling every second:** simpler, but it puts constant load on the server and makes the 2-second target depend on timing luck.
- **WebSockets:** two-way traffic isn't needed, and the brief names Server-Sent Events.
- **No stored events, just a reload on reconnect:** this needs a full reload after every blip, which is slower and flickers. The visit check keeps the closed message for long gaps.
- **Publishing events after commit, outside the transaction:** a failure between commit and publish would lose the change for every screen.

## ADR-004: The cart lives on the diner's device

**Status:** Accepted

**Context**
- Each phone keeps its own cart, even at the same table (FR2.5).
- The cart survives a refresh (FR2.4), and a failed send keeps it (FR3.5).
- The cart is private until it is placed.

**Decision**
- DinerApp keeps the cart in the browser's local storage, per table, together with the visit it was built in and the idempotency key for the submission in progress.
- The key is a random id, unique across the restaurant. Sending it again always returns the order first created.
- When the visit is found closed, the cart, the key and My orders are cleared together.
- The server sees a cart only when it is placed as an order.

**Consequences**
- Positive:
  - There are no server-side cart writes, and refresh and per-device rules come for free.
  - The server's rules apply at placement, the moment that matters.
- Negative:
  - A cart can go stale. Sold-out lines are flagged from live events and from the placement answer (FR2.7, FR3.3).
  - On close, the phone must clear its own cart when it receives the event (FR10.6).
- Security:
  - Prices and availability in a cart are never trusted. Ordering re-reads them from Menu at placement.

**Alternatives Rejected**
- **Server-side cart per device:** this needs a device identity and more writes, for no requirement that asks for it.
- **One shared cart per table:** this contradicts FR2.5.

## ADR-005: Order lines copy the item's name and price

**Status:** Accepted

**Context**
- The bill must equal what was ordered (FR9.1, AC4.1.2).
- Archived visits are stored. Menu management is out of scope, but seed data could change between versions.

**Decision**
- Ordering copies the item's name and unit price into each order line when the order is placed.
- An order stores only its visit. Its table is read through the visit, so the two can never disagree.

**Consequences**
- Positive:
  - The bill and My orders never change after ordering.
  - Billing doesn't need Menu.
- Negative:
  - The same text is stored twice, which is a small cost.
- Security:
  - The copied text is shown as text, never markup (NFR5).

**Alternatives Rejected**
- **Look up the current menu when showing the bill:** a later change would silently alter old bills.

## ADR-006: Status changes are compare-and-set; the first change wins

**Status:** Accepted

**Context**
- Two staff screens may move the same order at once (FR7.3).
- A diner's cancel may race a staff move (FR5.2, AC2.2.3).
- Statuses only move forward one step (FR7.1, FR7.2).

**Decision**
- Every status change names the status the caller saw and the one it wants.
- Ordering applies it only if the order still has the expected status and the step is allowed. Otherwise it refuses with a message and the current status.

**Consequences**
- Positive:
  - There is one rule for every race; both screens then agree through the live event.
  - The rule is easy to test.
- Negative:
  - Screens must send the status they saw.
- Security:
  - A skipped, backward or late change that reaches the server is refused whatever the screen offered (AC3.2.2).
  - A diner may cancel only a Pending order of their own table.

**Alternatives Rejected**
- **Last write wins:** two screens would disagree and a cancelled order could be resurrected.
- **Locking an order while a screen has it open:** this is heavy, and a closed tab would leave the lock behind.
