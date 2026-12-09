# Intent Statement: Table Order v2

The request is to build Table Order v2 from the v2 brief at `ideas/table-order-v2/IDEA.md`, on top of the signed-off v1 app. [desc]

## Problem Statement

Table Order v1 lets diners order from the table, shows orders to the kitchen live, and lets staff bill and close tables, but it is not yet a product a restaurant would choose over its competitors. [Q4]

v2 solves that in three ways: it brings back features v1 left out, adds features most ordering apps don't have, and gives the app a professional look. [Q4]

## Target Customer

- **Restaurants** choosing an ordering app: they benefit from a product that beats competing apps on features and polish. [Q4]
- **Diners** at the table: they order, customise dishes, stay safe from allergens, are told when food is ready, recover from a dish that becomes unavailable, call staff and rate their meal. [Q1] [Q2] [Q3] [Q6] [Q7]
- **Kitchen staff**: they see options on tickets, see how long each order has waited, and are alerted to new orders and to tables calling for them. [Q1] [Q2] [Q3] [Q6]
- **Floor staff and managers**: they protect the staff view with a PIN, launch limited specials, and see past visits, sales and dish ratings. [Q1] [Q2] [Q3] [Q6]

## What v2 Delivers

Features picked by the team: [Q1] [Q2] [Q3] [Q7]

| List | Feature | What it does | Source |
|---|---|---|---|
| A (left out of v1) | Staff PIN | The staff view asks for a PIN; v1 opens it with no protection. | [Q1] |
| A (left out of v1) | Notifications | The diner is told when an order is ready (in-app banner, sound or vibration), and staff are alerted to new orders. | [Q1] |
| A (left out of v1) | Past visits and sales | Closed visits by day, with totals, best-selling items and average time from order to Completed. | [Q1] |
| B (not in most apps) | Make it yours | Items have options (spice level, no onions, extra cheese, size) that change the price and show on the kitchen ticket. | [Q2] |
| B (not in most apps) | Chef's special drop | Staff launch a limited special with a countdown and a stock count; it appears live on every open menu and disappears when it sells out or time runs out. | [Q2] |
| B (not in most apps) | Allergy shield | The diner sets their allergies once; unsafe dishes are marked on the menu, and the cart warns before an unsafe order is placed. | [Q7] |
| B (team's own) | Smart Order Recovery (Never Lose an Order) | When a dish becomes unavailable or significantly delayed after an order is placed, the system automatically identifies affected customers and suggests suitable alternatives based on their preferences, allergies, price range, and preparation time. Customers can approve an alternative with one tap, and the kitchen ticket and order total are automatically updated. | [Q2] |
| C (X-factor) | Call the waiter / Ask for the bill | Buttons that make the table's card pulse on the kitchen board until staff respond. | [Q3] |
| C (X-factor) | Kitchen ticket timers | Tickets turn amber, then red, as an order ages. | [Q3] |
| C (X-factor) | Rate your meal | A one-tap rating per dish after the table is closed, shown to staff as today's best- and worst-rated dishes. | [Q3] |

Allergy shield was added so that the allergies a diner sets once also drive Smart Order Recovery's suggestions. [Q7]

How Smart Order Recovery works: [Q2] [Q7] [Q8] [Q9] [Q11] [Q12]

- **Allergies** come from Allergy shield: alternatives that are unsafe for the diner are never suggested as safe. [Q7]
- **Preferences** are the item options the diner chose for the affected dish (Make it yours, such as spice level or size), carried over to the alternative where they apply; there is no separate preference profile. [Q8]
- **What starts it:** kitchen staff mark a dish on a ticket as unavailable or delayed with one tap, and that starts recovery for every affected diner. [Q9]
- **Price range:** an alternative costs the same as the affected dish (with its chosen options) or less, so the order total never goes up without the diner seeing it. [Q11]
- **Preparation time:** each dish has a typical preparation time in minutes; only alternatives with the same or a shorter time are suggested, quickest first. [Q12]

All 10 features stay in v2; Scope Definition sets the build order so the most important ones are built first. [Q10]

## Success Metrics

| # | Metric | Pass criterion | Source |
|---|---|---|---|
| SM1 | Features work end to end | Every feature and X-factor in the table above runs end to end in the app, as judged by the facilitator at the hand-in and demo. | [Q5] [Q6] |
| SM2 | Tests are green | The full automated test suite passes, with v1's tests included. | [Q5] |
| SM3 | Screens match the mockups | Every new or changed screen matches its mockup, as judged by the facilitator at the hand-in and demo. | [Q5] [Q6] |
| SM4 | Handed in on time | The work is handed in by Friday 11 December 2026. | [Q5] |

## Initiative Trigger

The trigger is the workshop's follow-up exercise: v2 turns the signed-off v1 into a product a restaurant would choose over its competitors. [Q4]

## Initial Scope Signal

- **Workflow-selected scope:** `dpl-workshop` (workflow-selected). [scope]
- **User-confirmed product boundary, out of v2:** payments, native mobile apps, cloud deployment, diner accounts, email or SMS, and paid external services. [Q6]
- **Also out of v2:** every List A, B or C feature not picked above (QR codes, Menu management, Multi-language, Honest wait time, Kitchen stations, Live floor map, Shared table cart, Animated order tracker, "Same again", Manager TV wall, Dark mode). [Q1] [Q2] [Q3] [Q6]

## Assumptions & Open Questions

None.
