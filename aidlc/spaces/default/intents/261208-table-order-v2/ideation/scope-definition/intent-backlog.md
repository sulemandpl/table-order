# Intent Backlog: Table Order v2

Proto-Units for the 10 features in `scope-document.md`, drawn from the intent statement (`ideation/intent-capture/intent-statement.md`). Every item is **Must** (Q1). Order follows the dependency-first sequencing (Q2); Units Generation turns these into Units numbered from U5, and Delivery Planning sets the Bolts.

Because every item is Must, items are ordered by WSJF (cost of delay ÷ size) only within each sequencing tier, so the groundwork that unblocks the most work comes first. Scores are relative estimates on a 1 to 10 scale, not measurements.

## Tier 1: Shared groundwork

| ID | Proto-Unit | Covers | Unblocks | Value | Time criticality | Risk reduction | Size | WSJF |
|---|---|---|---|---|---|---|---|---|
| PB1 | Dish facts: options, allergens and typical preparation time for each dish, added to v1's menu data without removing anything | Groundwork for F4, F6, F7 | F4, F6, F7 | 8 | 8 | 8 | 3 | 8.0 |
| PB2 | Design system: colours, type scale, spacing, radius, shadows and components, and the v1 diner screens (Menu, Cart, My orders) rebuilt on it (C1) | Groundwork for every new screen | Every new or changed screen | 7 | 8 | 6 | 5 | 4.2 |
| PB3 | Staff PIN: the staff view asks for a PIN (F1, C5) | F1 | F3, F5 and every new staff screen | 6 | 7 | 7 | 2 | 10.0 |

## Tier 2: Features that don't depend on each other

| ID | Proto-Unit | Covers | Needs | Value | Time criticality | Risk reduction | Size | WSJF |
|---|---|---|---|---|---|---|---|---|
| PB4 | Make it yours: choose options, price changes, options on the kitchen ticket (C2) | F4 | PB1, PB2 | 9 | 6 | 6 | 5 | 4.2 |
| PB5 | Allergy shield: set allergies once, unsafe marks on the Menu, Cart warning (C3) | F6 | PB1, PB2 | 9 | 6 | 6 | 4 | 5.3 |
| PB6 | Kitchen board extras: ticket timers (amber, then red) and Call the waiter / Ask for the bill pulses (C6) | F8, F9 | v1 only | 7 | 5 | 4 | 3 | 5.3 |
| PB7 | Notifications: order-ready banner for the diner, new-order alert on the kitchen board (C7) | F2 | PB2 | 6 | 5 | 3 | 3 | 4.7 |
| PB8 | Chef's special drop: launch a special with countdown and stock; it shows live on every open menu (C7) | F5 | PB2, PB3 | 7 | 5 | 3 | 4 | 3.8 |

## Tier 3: Features that need several others

| ID | Proto-Unit | Covers | Needs | Value | Time criticality | Risk reduction | Size | WSJF |
|---|---|---|---|---|---|---|---|---|
| PB9 | Smart Order Recovery: staff mark a dish unavailable or delayed; affected diners approve a safe, same-or-cheaper, same-or-faster alternative with one tap; ticket and total update (C4) | F7 | PB1, PB4, PB5 | 10 | 6 | 8 | 6 | 4.0 |
| PB10 | Rate your meal: one-tap rating per dish after the table is closed; today's best- and worst-rated dishes for staff (C7) | F10 | PB2, PB3 | 5 | 4 | 2 | 3 | 3.7 |
| PB11 | Past visits and sales: closed visits by day, totals, best sellers, average time from order to Completed | F3 | PB3, and PB10 if ratings are shown beside sales | 5 | 4 | 2 | 4 | 2.8 |

## Dependency Map

```mermaid
flowchart TD
  PB1["PB1 Dish facts"] --> PB4["PB4 Make it yours"]
  PB1 --> PB5["PB5 Allergy shield"]
  PB2["PB2 Design system"] --> PB4
  PB2 --> PB5
  PB2 --> PB7["PB7 Notifications"]
  PB2 --> PB8["PB8 Chef's special drop"]
  PB2 --> PB10["PB10 Rate your meal"]
  PB3["PB3 Staff PIN"] --> PB8
  PB3 --> PB10
  PB3 --> PB11["PB11 Past visits and sales"]
  PB4 --> PB9["PB9 Smart Order Recovery"]
  PB5 --> PB9
  PB1 --> PB9
  PB6["PB6 Kitchen board extras"]
```

<!-- Text fallback: Dish facts (PB1) feeds Make it yours (PB4), Allergy shield (PB5) and Smart Order Recovery (PB9). The design system (PB2) feeds Make it yours, Allergy shield, Notifications (PB7), Chef's special drop (PB8) and Rate your meal (PB10). Staff PIN (PB3) feeds Chef's special drop, Rate your meal and Past visits and sales (PB11). Make it yours and Allergy shield both feed Smart Order Recovery. Kitchen board extras (PB6) depends only on v1. -->

## Coverage

| Feature | Proto-Unit |
|---|---|
| F1 Staff PIN | PB3 |
| F2 Notifications | PB7 |
| F3 Past visits and sales | PB11 |
| F4 Make it yours | PB4 (with PB1) |
| F5 Chef's special drop | PB8 |
| F6 Allergy shield | PB5 (with PB1) |
| F7 Smart Order Recovery | PB9 |
| F8 Call the waiter / Ask for the bill | PB6 |
| F9 Kitchen ticket timers | PB6 |
| F10 Rate your meal | PB10 |
