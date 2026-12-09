# Intent Capture & Framing: Questions

## Sources

- [desc] Initial description: "Build Table Order v2 from ideas/table-order-v2/IDEA.md"
- [scope] Workflow-selected scope: `dpl-workshop`.

Each question below is drawn from the v2 brief (`ideas/table-order-v2/IDEA.md`). The brief asks every team to pick at least 2 features from each of its three lists, so Q1 to Q3 are multi-select. Pick fewer things done well over many things half done.

## Q1. [Product owner] Which features left out of v1 (List A) are in? (select all that apply, at least 2)

The brief's List A holds features v1 left out. Staff PIN and Notifications are recommended: Staff PIN also settles whether new staff-only screens are protected, and Notifications pairs with the diner order tracker.

A. Staff PIN: the staff view asks for a PIN; v1 opens it with no protection (Recommended)
B. Notifications: the diner is told when an order is ready (in-app banner, sound or vibration), and staff are alerted to new orders (Recommended)
C. QR codes: a staff page that prints a QR code for every table, linking to `/table/:id`
D. Menu management: staff add, edit and hide items, categories, prices and images; changes reach open menus live
E. Past visits and sales: closed visits by day, with totals, best-selling items and average time from order to Completed
F. Multi-language: a language switcher on the diner screens, English plus at least one other language (a right-to-left language counts double)
X. Other (please specify)

[Answer]: A, B, E

## Q2. [Product owner] Which features most ordering apps don't have (List B) are in? (select all that apply, at least 2)

List B is where v2 stands out from competitors. Make it yours and Allergy shield are recommended: both build on the v1 menu and cart, and each is easy to show in a demo.

A. Make it yours: items have options (spice level, no onions, extra cheese, size) that change the price and show on the kitchen ticket (Recommended)
B. Allergy shield: the diner sets their allergies once; unsafe dishes are marked on the menu, and the cart warns before an unsafe order is placed (Recommended)
C. Honest wait time: the diner sees an estimated wait, worked out from how long today's orders have taken and how busy the kitchen is right now
D. Kitchen stations: each item belongs to a station (Grill, Cold, Bar, Desserts) with its own board; an order is Completed when every station has finished its part
E. Live floor map: staff see the floor with every table coloured by what is happening there (empty, browsing, waiting, eating, needs the bill), updated live
F. Chef's special drop: staff launch a limited special with a countdown and a stock count; it appears live on every open menu and disappears when it sells out or time runs out
G. Shared table cart: several phones at one table share one live cart; each person sees who added what, and anyone can place the order
X. Other (please specify)

[Answer]: A, F, X: Smart Order Recovery (Never Lose an Order): When a dish becomes unavailable or significantly delayed after an order is placed, the system automatically identifies affected customers and suggests suitable alternatives based on their preferences, allergies, price range, and preparation time. Customers can approve an alternative with one tap, and the kitchen ticket and order total are automatically updated.

## Q3. [Product owner] Which X-factors (List C) are in? (select all that apply, at least 2, or invent your own under X)

An X-factor is the thing a diner or manager remembers after the demo. Call the waiter / Ask for the bill and Kitchen ticket timers are recommended: both build directly on the v1 kitchen board and make it feel alive.

A. Call the waiter / Ask for the bill buttons that make the table's card pulse on the kitchen board (and floor map, if picked) until staff respond (Recommended)
B. Kitchen ticket timers that turn amber, then red, as an order ages (Recommended)
C. Animated order tracker for the diner: Pending, Preparing, Completed as a progress bar with the estimated wait
D. "Same again" on My orders: one tap re-adds a previous order's drinks or items to the cart
E. Manager TV wall: a big-screen view for the pass with live orders, today's takings so far, the busiest table and the top dish
F. Dark mode that follows the device setting, with a manual toggle
G. Rate your meal: a one-tap rating per dish after the table is closed, shown to staff as today's best- and worst-rated dishes
X. Other (please specify)

[Answer]: A, B, G

## Q4. [Product owner] What problem is v2 solving, and why now?

The brief frames v2 as turning the signed-off v1 app into a product a restaurant would choose over its competitors, as the workshop's follow-up exercise due on Friday 11 December 2026. This sets the problem statement and the trigger for everything after it.

A. As the brief says: make v1 a product a restaurant would choose over competitors (bring back left-out features, add what others don't have, look professional), triggered by the follow-up exercise (Recommended)
B. Mainly the diner's experience: make ordering at the table faster, safer and more delightful than competing apps
C. Mainly the restaurant's operations: make the kitchen and floor staff faster and less error-prone
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q5. [Product owner] What does success look like?

This becomes the measurable success criteria in the intent statement, and Build and Test checks against it at the end.

A. The brief's hand-in bar: every picked feature and X-factor runs end to end, `npm test && npm run test:e2e` passes with v1's tests included, every new or changed screen matches its mockup, and the work is handed in by Friday 11 December 2026 (Recommended)
B. The brief's hand-in bar, plus diner-side targets the team sets (for example, place an order with options in at most 5 taps)
C. The brief's hand-in bar, plus staff-side targets the team sets (for example, every new order visible on the kitchen board within 2 seconds)
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q6. [Product owner] Who are the stakeholders, who decides, and what does this version leave out?

This fills the stakeholder map and the product boundary for v2. The brief names a Product Owner who decides its open questions, a facilitator who assesses the hand-in and demo, and a list of things that are out of scope.

A. The team's Product Owner decides scope and priority; the rest of the team influences; the facilitator assesses the hand-in, `JOURNEY.md` and the 5-minute demo; diners, kitchen staff and floor staff are the users; progress is shown on the live dashboard. Left out: the brief's out-of-scope list (payments, native mobile apps, cloud deployment, diner accounts, email or SMS, paid external services) and every List A, B or C feature not picked above (Recommended)
B. As A, but unpicked List A, B and C features are left open for later rather than ruled out
C. Stakeholders as in A, and the product boundary is not yet defined
D. Not identified
X. Other (please specify)

[Answer]: A

## Q7. [Product owner] Smart Order Recovery: where do the diner's allergies and preferences come from?

Follow-up to Q2. Smart Order Recovery suggests alternatives "based on their preferences, allergies, price range, and preparation time", but Allergy shield (where a diner sets their allergies) was not picked, and Q6 rules unpicked features out. v1 stores no allergies or preferences for a diner, so the suggestions need a source for them.

A. Ask only when needed: when an order is affected, the recovery screen asks the diner once which allergies to avoid (optional), then suggests alternatives from the same category, in a similar price range and with a similar or shorter preparation time, keeping their chosen item options where they apply; Allergy shield stays out (Recommended)
B. No allergy input: suggest alternatives only by category, price range and preparation time, and show each alternative's allergens so the diner judges for themselves
C. Bring Allergy shield into v2 as well, so the allergies the diner set once also drive the recovery suggestions
D. Not yet defined
X. Other (please specify)

[Answer]: C

## Assumption Confirmation

The intent statement carries this assumption:

- What counts as a "similar price range" and a "similar preparation time" for a suitable Smart Order Recovery alternative is a detailed rule, so it is set in Requirements Analysis rather than here.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B. Convert to follow-up questions

## Q8. [Product owner] Smart Order Recovery: what counts as the diner's "preferences"?

Follow-up to the first assumption. Smart Order Recovery suggests alternatives "based on their preferences, allergies, price range, and preparation time"; allergies now come from Allergy shield (Q7), but nothing yet says what a preference is.

A. The item options the diner chose for the affected dish (Make it yours, such as spice level or size), carried over to the alternative where they apply; no separate preference profile (Recommended)
B. As A, plus the dishes the diner already ordered in this visit (alternatives from the same categories rank first)
C. The diner picks a few preference tags once (for example vegetarian, spicy, no pork), stored with their allergies
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q9. [Product owner] Smart Order Recovery: what makes a dish "significantly delayed"?

Follow-up to the second assumption. Recovery starts when a dish becomes unavailable or significantly delayed; this sets what starts it for a delay.

A. Kitchen staff mark a dish on a ticket as unavailable or delayed with one tap; that starts recovery for every affected diner (Recommended)
B. Automatic: a dish is delayed when its ticket turns red on the Kitchen ticket timers; staff still mark unavailable dishes by hand
C. Both: staff can mark it any time, and recovery also starts on its own when the ticket turns red
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q10. [Product owner] Are all 10 features in, or should v2 be trimmed?

Follow-up to the third assumption. The brief asks for at least 6 (2 from each list) and says to pick fewer things done well over many things half done; the team has picked 10.

A. Keep all 10; Scope Definition sets the build order so the most important ones are built first (Recommended)
B. Keep 8: drop one List A feature and one X-factor, chosen in Scope Definition
C. Trim to the brief's minimum of 6, chosen in Scope Definition
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q11. [Product owner] Smart Order Recovery: what price range makes an alternative suitable?

Follow-up to the assumption on price range. When a dish becomes unavailable or delayed, the suggested alternatives must be in a suitable price range; this sets what that means.

A. The same price or cheaper than the affected dish, with its chosen options; the order total goes down or stays the same, never up without the diner seeing it (Recommended)
B. Within 20% of the affected dish's price, up or down; the new total is shown before the diner approves
C. Any price; alternatives are sorted by how close their price is to the affected dish
D. Not yet defined
X. Other (please specify)

[Answer]: A

## Q12. [Product owner] Smart Order Recovery: what preparation time makes an alternative suitable?

Follow-up to the assumption on preparation time. The point of recovery is that the diner is not left waiting longer; this sets how preparation time limits the suggestions.

A. Each dish carries a typical preparation time in minutes; only alternatives with the same or a shorter time are suggested, quickest first (Recommended)
B. Each dish carries a typical preparation time; alternatives up to 5 minutes longer are allowed, quickest first
C. Preparation time only sorts the suggestions (quickest first); it never rules a dish out
D. Not yet defined
X. Other (please specify)

[Answer]: A
