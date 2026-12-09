# Unit Dependencies: Table Order v2

What each v2 Unit's code and tests need. This describes which Unit needs which; the build order, and which Units are built side by side, are chosen at Delivery Planning.

## Sources

- The team's answers in `units-generation-questions.md`: U6 to U9 each need only U5 [Q1]; the Specials and Calls server parts are in U5 so the diner and kitchen Units need only U5 [Q2]; U5 is v2's walking skeleton and works end to end [Q7].
- `unit-of-work.md`; the component catalogue in `inception/domain-design/components.md`.

## Dependency Graph

```mermaid
graph TD
  V1["v1 app (U1 to U4, signed off)"]
  U5["U5 u5-foundation"]
  U6["U6 u6-diner-extras"]
  U7["U7 u7-kitchen-extras"]
  U8["U8 u8-order-recovery"]
  U9["U9 u9-ratings-and-sales"]
  U5 --> V1
  U6 --> U5
  U7 --> U5
  U8 --> U5
  U9 --> U5
```

Text version: U5 builds on the finished v1 app. U6, U7, U8 and U9 each depend on U5 only. There is no edge between U6, U7, U8 and U9.

## Edges

| Unit | Depends on | Why |
|---|---|---|
| U5 `u5-foundation` | v1 only | It changes v1's components and adds the shared server parts. |
| U6 `u6-diner-extras` | U5 | Reads dish allergens and the allergy store (set on U5's "My allergies" sheet), shows the running special through the Specials routes, uses the new diner look, the named mount points and the staff screen folder. |
| U7 `u7-kitchen-extras` | U5 | Fills the kitchen-ticket mount points, uses the Calls server part and the staff sign-in; its call tests start from U5's 🛎 sheet. |
| U8 `u8-order-recovery` | U5 | Calls Ordering's swap and remove and its status listener hook, reads dish facts and the allergy store, fills the ticket and My orders slots. |
| U9 `u9-ratings-and-sales` | U5 | Reads the new order lines and option prices, uses the staff screen folder and the new diner look. |

## Machine-readable edge block

```yaml
units:
  - name: u5-foundation
    kind: service
    depends_on: []
  - name: u6-diner-extras
    kind: service
    depends_on: [u5-foundation]
  - name: u7-kitchen-extras
    kind: service
    depends_on: [u5-foundation]
  - name: u8-order-recovery
    kind: service
    depends_on: [u5-foundation]
  - name: u9-ratings-and-sales
    kind: service
    depends_on: [u5-foundation]
```

v1's Units are not listed: they are finished and never planned again, and U5 builds on the code as it stands.

## Integration Points

| Between | Through | What crosses |
|---|---|---|
| U5 to U6 | Specials routes and `special.*` events; Menu listing with allergens; the allergy store; the Menu top, Menu card, Cart add notice and App overlay mount points; the staff screen folder | The running special and portions left; a call's state; each dish's allergens; the phone's allergies |
| U5 to U7 | Calls routes and `call.*` events; v1's `order.placed` and `order.status_changed` with placed times; the kitchen-ticket slots | Open calls per table; new orders and their age |
| U5 to U8 | Ordering's "swap a line", "remove a line" and status listener; Menu's dish facts and "price with options"; the allergy store; `order.line_swapped`, `order.line_removed`; the ticket and My orders slots | Line changes on placed orders; alternatives and their prices |
| U5 to U9 | Ordering's lines with options; Billing's bill rules; the staff screen folder; the diner design system | Bill totals per visit; dishes on a closed visit |
| Every Unit to U5 | The live client's list of event names (all new names registered in U5); the one staff check | Live updates within 2 seconds; staff-only access |

Contract Design pins down each of these before the Units are built.

## Units with no edge between them

U6, U7, U8 and U9 have no dependency between them. Once U5 is built, any of them can be built in its own copy of the project with only v1 and U5 present, and its code, automated tests and manual test cases pass there:
- every state a manual test case starts from is set up on screens that v1 or U5 provide: allergies on U5's "My allergies" sheet (US6.2's test cases), calls on U5's 🛎 sheet (US8.2's test cases), orders and closed tables on v1's screens.

To keep their changes apart:
- staff screens are separate files in the folder U5 loads by convention, and the staff tab bar is built from that folder, so no Unit edits a shared router or tab list;
- U5 names every mount point a later Unit fills (Menu top, Menu card, Cart add notice, App overlay, My orders card, After close, and the kitchen ticket's mark, timer and call chip points), and each Unit fills them with its own component files;
- every new live event name is registered once in U5;
- Contract Design pins down each mount point before any Unit that fills it is built.

Any of the valid orders (for example U5, then U6 to U9 in any order or side by side) satisfies the graph; Delivery Planning chooses.

## Walking Skeleton

U5 is the first Unit in the graph and v2's walking skeleton. It runs before every later Unit, on v1 alone: at its end the restyled diner screens take an order with options end to end, a signed-in staff member sees it on the kitchen board with its options, and a v1 database opened by v2 keeps every v1 bill [Q7]. Later Units only add to it.

## Assumptions & Open Questions

None.
