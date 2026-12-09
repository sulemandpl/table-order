# Domain Design: Questions

These build on the approved requirements (`inception/requirements-analysis/requirements.md`), stories (`inception/user-stories/stories.md`), mockups (`inception/refined-mockups/`) and v1's code as Reverse Engineering found it (`aidlc/spaces/default/codekb/table-order/architecture.md`, `component-inventory.md`). This stage asks 2 questions, its limit.

Already settled, and not asked again:
- v1 is a modular monolith: each server component is a folder under `server/components/` with its own tables, seed, services and routes, loaded by convention; components call each other only through services, inside the caller's transaction (v1 code).
- Order lines move to a new order-lines table that allows the same dish more than once; v1's own table stays as it was (Requirements Q6, FR5.6).
- The database only adds tables and columns with defaults; v1 data is migrated once at start (project rules, FR13.2).
- One PIN for all staff, kept for 12 hours per browser; the wrong-PIN count kept on the server per device (Requirements Q1, Q8).
- Allergies live only on the diner's phone (Requirements Q17).

## Q1. [Architect] How are v2's new features split into server components?

v2 adds staff sign-in, chef's specials, order recovery, waiter and bill calls, ratings and the sales report, and changes ordering (options, several lines of one dish).

A. One new component folder per feature: Staff access, Specials, Recovery, Calls, Ratings and Sales report, each owning its own tables, routes and live events, next to v1's Tables, Menu, Ordering, Billing and Live updates. v1's components gain only what is theirs: Menu gains dish facts and options, Ordering gains option lines and the ability to swap or remove a line. Each feature can be built and tested on its own, so independent features can be built in parallel later. (Recommended)
B. Fold the features into v1's components: specials and recovery into Menu and Ordering, calls and ratings into Tables, the sales report into Billing. Fewer folders, but each v1 component grows several jobs and parallel work touches the same files.
C. One new "v2" component holding every new feature, leaving v1's components untouched apart from the order-lines change. Simple to find, but one large component with many reasons to change.
X. Other (please specify)

[Answer]: A

## Q2. [Architect] Where do the chef's special dishes live?

Each special has a name, picture, price, category, allergens, preparation time and options, like any dish, plus a launch with a time limit and a number left.

A. The special dishes are Menu dishes marked "special", hidden from the Menu until launched. A separate Specials component owns each launch (dish, ends at, number left) and tells the Menu which special is showing. Ordering, allergy marks, options and recovery treat a special like any other dish, so none of them needs a second kind of dish. (Recommended)
B. The Specials component owns its own special dishes, apart from the Menu. Ordering, the allergy marks, options and recovery each learn to handle a second kind of dish.
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

The design also takes these choices. Accept them as a list, or turn them into questions.

- **Staff access** owns the staff sign-in (a random token in an HTTP-only cookie, stored hashed, ending after 12 hours or at sign-out) and the wrong-PIN count per network address. It gives every staff route and the staff live stream one shared check, so the browser's live connection is signed in by the same cookie.
- **Dish facts** (allergens, preparation time, option groups and their choices) belong to the Menu component, filled in for v1's 12 dishes by a one-time step at start.
- **Ordering** owns orders and their lines, including each line's chosen options with their copied names and prices, the "Changed" mark and the removed lines. Swapping and removing a line are Ordering actions that Recovery calls; only Ordering writes order lines.
- **Recovery** owns each offer (the order line, unavailable or delayed, when it was marked, how it was settled) and settles unanswered offers after 5 minutes with a check that runs every few seconds on the server. It works out the alternatives from the Menu's dish facts; each phone then leaves out what is unsafe for its own allergies.
- **Calls** owns open calls per table and their type (waiter or bill); closing a table ends them.
- **Ratings** owns one rating per dish per phone per closed visit, keyed by a random phone id kept on the phone.
- **Sales report** stores nothing. It reads closed visits, orders and lines through the Tables, Ordering and Billing services, and works out each day in the restaurant's local time.
- **Timers, the order-ready banner and the new-order chime** need no server component. They are screen behaviour on top of v1's events and order times.
- On the client, a new **diner design system** file sits beside v1's tokens, used only by the diner screens; the staff screens keep v1's tokens. A new **allergy store** on the phone sits beside the cart store, and the cart store keys lines by their own line id instead of the dish.
- The new live events (special launched and ended, stock changed, recovery offered and settled, line swapped or removed, call opened and done, ratings saved) are added to the live client's list of known events, so none is dropped.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B

## Follow-up Questions

The team turned the assumptions above into questions.

## Q3. [Architect] How does a staff browser stay signed in, including its live connection?

A. Staff access gives the browser a random sign-in token in an HTTP-only cookie and stores only its hash, ending after 12 hours or at Sign out. One shared check guards every staff route and the staff live stream; the browser's live connection sends the same cookie by itself, so no PIN or token ever appears in an address. Staff access also keeps the wrong-PIN count per network address. (Recommended)
B. As A, but the token is kept in the browser's storage and sent as a header on each request, and as a query value on the live connection (which cannot send headers).
C. The server keeps a list of signed-in network addresses instead of a token: a device is signed in by its address for 12 hours.
X. Other (please specify)

[Answer]: A

## Q4. [Architect] Which component owns the dish facts: allergens, preparation time and option groups?

A. Menu owns them, beside each dish, and a one-time step at start fills them in for v1's 12 dishes. Everyone else asks Menu. (Recommended)
B. A new Dish facts component owns them, apart from the Menu; Menu, Ordering, Recovery and Specials all ask it.
X. Other (please specify)

[Answer]: A

## Q5. [Architect] Who may change an order's lines?

A. Only Ordering writes order lines. It owns each line's chosen options with their copied names and prices, the "Changed" mark and removed lines, and offers "swap a line" and "remove a line" actions that Recovery calls. (Recommended)
B. Recovery writes the swapped or removed lines itself, straight into the order-lines table.
X. Other (please specify)

[Answer]: A

## Q6. [Architect] How are recovery offers kept and settled after 5 minutes?

A. Recovery owns each offer (the order line, unavailable or delayed, marked at, how and when it was settled). A check on the server every few seconds settles offers older than 5 minutes, even with no phone open. Recovery works out the alternatives from the Menu's dish facts, and each phone leaves out those unsafe for its own allergies. (Recommended)
B. As A, but an offer is settled only when someone next opens the table's screens or the board after the 5 minutes, with no check running on the server.
C. As A, but the server filters alternatives by allergies, which means the phone sends its allergies to the server.
X. Other (please specify)

[Answer]: A

## Q7. [Architect] Who owns waiter and bill calls?

A. A Calls component owns the open calls per table and their type (waiter or bill), one of each type at most. Closing a table ends its calls. (Recommended)
B. Tables owns them, as two flags on the table's open visit.
X. Other (please specify)

[Answer]: A

## Q8. [Architect] How are ratings kept?

A. A Ratings component owns one rating per dish per phone per closed visit. Each phone is told apart by a random phone id kept on the phone, and a later tap replaces that phone's rating. (Recommended)
B. One rating per dish per closed visit for the whole table: the last tap from any phone wins.
X. Other (please specify)

[Answer]: A

## Q9. [Architect] Where does the sales report get its figures?

A. A Sales report component stores nothing. It reads closed visits, orders and lines through the Tables, Ordering and Billing services and works out each day in the restaurant's local time when the screen asks. (Recommended)
B. A Sales report component keeps its own daily totals table, updated whenever a table is closed.
X. Other (please specify)

[Answer]: A

## Q10. [Architect] Do the ticket timers, the order-ready banner and the new-order chime need a server component?

A. No. They are screen behaviour on top of v1's order times and events (`order.placed`, `order.status_changed`). (Recommended)
B. Yes, a Notifications component on the server sends its own "ready" and "new order" events.
X. Other (please specify)

[Answer]: A

## Q11. [Architect] How is the client organised for the new look, allergies and option lines?

A. A new diner design-system file sits beside v1's tokens and is used only by the diner screens, so the staff screens keep v1's tokens. A new allergy store on the phone sits beside the cart store. The cart store keys lines by their own line id instead of the dish, so the same dish can appear twice. (Recommended)
B. As A, but v1's tokens file is changed into the new design system, and the staff screens get a copy of the old values.
X. Other (please specify)

[Answer]: A

## Q12. [Architect] How do the screens learn about v2's new live events?

A. Every new event (special launched and ended, stock changed, recovery offered and settled, line swapped or removed, call opened and done, ratings saved) is added to the live client's list of known events, and each screen applies the ones it cares about, so none is dropped. (Recommended)
B. New events go out under one generic name, `v2.changed`, and the screens reload what they show when they hear it.
X. Other (please specify)

[Answer]: A
