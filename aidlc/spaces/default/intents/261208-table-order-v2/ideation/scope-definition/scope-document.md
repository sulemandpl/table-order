# Scope Document: Table Order v2

Built from the approved intent statement (`ideation/intent-capture/intent-statement.md`) and the answers in `scope-definition-questions.md`. No feasibility assessment or constraint register was produced for this piece of work.

## Purpose

Turn the signed-off Table Order v1 into a product a restaurant would choose over its competitors, as the workshop's follow-up exercise, handed in by Friday 11 December 2026 (intent statement).

## In Scope

All 10 features from the intent statement are in, and all are **Must-have**, with no ranking between them (Q1).

| # | Feature | List | Who it serves |
|---|---|---|---|
| F1 | Staff PIN: the staff view asks for a PIN | A | Floor and kitchen staff |
| F2 | Notifications: the diner is told when an order is ready; staff are alerted to new orders | A | Diners, kitchen staff |
| F3 | Past visits and sales: closed visits by day, totals, best-selling items, average time from order to Completed | A | Managers |
| F4 | Make it yours: dish options (spice level, no onions, extra cheese, size) that change the price and show on the kitchen ticket | B | Diners, kitchen staff |
| F5 | Chef's special drop: a limited special with a countdown and a stock count, live on every open menu | B | Floor staff, diners |
| F6 | Allergy shield: the diner sets allergies once; unsafe dishes are marked; the cart warns before an unsafe order | B | Diners |
| F7 | Smart Order Recovery: when staff mark a dish unavailable or delayed, affected diners get suitable alternatives (safe for their allergies, keeping their chosen options, same price or cheaper, same or shorter preparation time) and approve one with one tap; the kitchen ticket and order total update | B (team's own) | Diners, kitchen staff |
| F8 | Call the waiter / Ask for the bill: the table's card pulses on the kitchen board until staff respond | C | Diners, floor staff |
| F9 | Kitchen ticket timers: tickets turn amber, then red, as an order ages | C | Kitchen staff |
| F10 | Rate your meal: a one-tap rating per dish after the table is closed; staff see today's best- and worst-rated dishes | C | Diners, managers |

Also in scope:

- **A professional look** built on a small design system (colours, type scale, spacing, radius, shadows, components), used by every new screen and by the v1 diner screens Menu, Cart and My orders (Q3).
- **New planning work** for all of the above: user stories, refined mockups, Units numbered from U5 and their Bolts, and a code plan per Unit (intent statement).
- **Green tests:** the full automated test suite passes, v1's tests included (intent statement, SM2).

## Out of Scope

- Payments, native mobile apps, cloud deployment, diner accounts, email or SMS, and anything that needs a paid external service (intent statement).
- Every List A, B or C feature not picked: QR codes, Menu management, Multi-language, Honest wait time, Kitchen stations, Live floor map, Shared table cart, Animated order tracker, "Same again", Manager TV wall, Dark mode (intent statement).
- Any change to v1 not listed under "Changes to v1" below (Q4, Q5).
- A new look for the v1 staff screens: the kitchen board and the table bill and Close table keep v1's look (Q3).

## Changes to v1

Only these v1 screens and behaviours change. Everything else in v1 stays exactly as it was signed off (Q4).

| # | v1 screen or behaviour | What changes | Why |
|---|---|---|---|
| C1 | Menu, Cart and My orders (diner screens) | Rebuilt on the new design system. Their bottom tab bar, sticky category pills, 44 px touch areas, reduced motion and keyboard access stay. | Diners see these most and the new diner features appear on them (Q3) |
| C2 | Order lines | One dish may appear on an order more than once, each time with different options, and options can change its price. | Make it yours (F4) cannot work otherwise (Q4) |
| C3 | Menu and Cart | Dishes unsafe for the diner's allergies are marked on the Menu; the Cart warns before an unsafe order is placed. | Allergy shield (F6) (Q4) |
| C4 | Placed orders, kitchen tickets and order totals | A dish on a placed order can be swapped for an alternative the diner approves, and the ticket and total update. | Smart Order Recovery (F7) (Q4) |
| C5 | Staff view | The staff view asks for a PIN before it opens; v1 opens it with no protection. | Staff PIN (F1) (Q4) |
| C6 | Kitchen board | Tickets show how long the order has waited and turn amber, then red; a table's card pulses when it calls for the waiter or the bill. Its look stays v1's. | Kitchen ticket timers (F9) and Call the waiter / Ask for the bill (F8) (Q4) |
| C7 | Diner screens and kitchen board (additions only) | An order-ready banner for the diner and a new-order alert on the kitchen board; the chef's special appears on the Menu; a rating prompt appears once the table is closed. Nothing v1 already does changes because of these. | Notifications (F2), Chef's special drop (F5), Rate your meal (F10) (Q5) |

v1's own records and mockups are never edited; where v2 changes a v1 screen it makes a new mockup in v2's record. v1's tests stay in the suite and keep passing; a v1 test is changed only when one of the changes above makes it out of date. The data v1 stores is kept: v2 only adds to it.

## Minimum Viable Scope

All 10 features are Must-have (Q1), so the minimum viable scope is the whole in-scope list above, with the changes to v1 limited to C1 to C7.

## Sequencing

Dependency-first (Q2):

1. **Shared groundwork first:** the extra facts each dish needs (its options, allergens and typical preparation time), the Staff PIN, and the new design system.
2. **Then the features that don't depend on each other,** side by side.
3. **Then the features that need several others,** such as Smart Order Recovery, which needs dish options, allergies and preparation times.

Delivery Planning turns this into Units and Bolts numbered from U5 and Bolt 5.

## Value Stream

```mermaid
flowchart LR
  A["Diner sits down"] --> B["Sets allergies (F6)"]
  B --> C["Browses menu with safe marks and the chef's special (F6, F5)"]
  C --> D["Customises dishes (F4)"]
  D --> E["Places order; kitchen alerted (F2)"]
  E --> F["Kitchen cooks; ticket timers (F9)"]
  F --> G{"Dish unavailable or delayed?"}
  G -- yes --> H["Diner approves an alternative (F7)"]
  H --> F
  G -- no --> I["Order ready; diner notified (F2)"]
  I --> J["Calls waiter or asks for bill (F8)"]
  J --> K["Table closed; diner rates dishes (F10)"]
  K --> L["Manager sees sales and ratings (F3, F10)"]
```

<!-- Text fallback: The diner sits down, sets allergies, browses the menu with safe marks and the chef's special, customises dishes and places the order, which alerts the kitchen. The kitchen cooks with ticket timers. If a dish becomes unavailable or delayed, the diner approves an alternative and cooking continues; otherwise the diner is notified the order is ready. The diner calls the waiter or asks for the bill, the table is closed and the diner rates the dishes, and the manager sees sales and ratings. Staff PIN (F1) protects every staff step. -->

Staff PIN (F1) protects every staff step in this stream.

## Deadline

Hand-in by Friday 11 December 2026, end of day, followed by a 5-minute demo (intent statement). No feature has its own separate deadline.
