## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-09
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-order-v2/inception/units-generation/unit-of-work-dependency.md > Units with no edge between them; inception/user-stories/stories.md > MT6.2.1 | U8 is said to pass with only v1 and U5 present, but the manual test for US6.2 (MT6.2.1) starts with "set Milk as an allergy" on `/table/5`. The only screen that sets allergies is the "My allergies" sheet, which belongs to U6. U5 holds only the allergy store's read API. U8 therefore has a hidden dependency on U6 for its sign-off, and the project rule says manual tests may not set state through the API or the database. | Either move the "My allergies" sheet (the writing side of the allergy store) into U5, or add an explicit U8-needs-U6 edge. Otherwise rewrite the Before step of MT6.2.1 so it works with U5 alone. Then update the unit table, edge block, prose and story map to match. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-table-order-v2/inception/units-generation/unit-of-work-story-map.md > Stories that span Units (US8.1 and US8.2); unit-of-work-dependency.md > Edges | U7 is stated to have no edge to U6, yet US8.2's manual test cases start by tapping the diner's 🛎 sheet, which is U6's. The story map says these run "after U6 is in place. Delivery Planning keeps this in mind." That is a build-order constraint hidden in prose and absent from the edge block. U7's code and tests cannot satisfy the "only v1 and U5" rule at its sign-off, and this stage is not supposed to pick a build order. | Resolve the contradiction in topology. Options: move the 🛎 sheet (US8.1) into U5 or U7; move US8.2 to the Unit that already has the sheet; or declare the U7-needs-U6 edge in the edge block and tell Delivery Planning that U6 and U7 cannot be parallel. Remove the "keeps this in mind" hand-off. | New |
| R-03 | Major | aidlc/spaces/default/intents/261208-table-order-v2/inception/units-generation/unit-of-work.md > U5 DinerApp, U6 DinerApp, U8 DinerApp, U9 DinerApp | The collision-avoidance claim ("slots that each Unit fills with its own component file") covers only the Menu card and My orders card. U6 also adds the Cart's unsafe-dish warning (US4.3), the 🛎 sheet, the order-ready banner on any tab, the special's card at the top of the Menu and the My allergies sheet. U9 adds the rating smileys after close. U8 adds the offer on My orders. No slot or mount point is named for the Cart, the app shell or the post-close rating. Parallel Units U6, U8 and U9 would all edit U5's diner screen and shell files, so merge conflicts or ad hoc rewiring are likely. | In U5's DinerApp responsibilities, name a mount point for each place a later Unit adds UI: Cart, app shell banner and sheet, top of Menu, and post-close rating. Or state that Contract Design must pin these before parallel Delivery Planning. Do the same for the staff tab bar. U5 builds it "with every v2 tab" while the Specials, Sales and Ratings screens arrive in U6 and U9, so say how the tabs resolve to screens that are not built yet. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/units-generation/unit-of-work-story-map.md > Coverage Check | The per-Unit counts "U5 10, U6 10, U7 3, U8 5, U9 4" add to 32, not 31. U6 finishes 9 stories (US4.1 to US4.3, US5.1 to US5.4, US7.1, US8.1). The map itself is correct and matches traceability.json. | Correct U6 to 9. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/units-generation/unit-of-work.md > U5 size XL | U5 holds 10 stories plus data upgrade, StaffAccess, Specials and Calls server parts, Ordering rework, LiveUpdates and the full diner redesign in one Bolt. It is the single path every other Unit waits on, and the project rule says to keep foundations lean. | Note the risk for Delivery Planning and confirm the split is intended. Alternatively, defer the Specials and Calls server parts to the Units that use them, if the Q2 decision allows. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/units-generation/unit-of-work.md > U5 Menu | The sold-out mark moves behind the staff check (FR1.2), and Recovery builds on it. The U5 Menu bullet does not list that guard. It is covered only implicitly by the StaffAccess line. | List the guarded sold-out route under U5's Menu changes so it is not lost. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Manual read of the edge block in unit-of-work-dependency.md | Well-formed. Five units, all `kind: service`, U6 to U9 each `depends_on: [u5-foundation]`, U5 `[]`. Acyclic. Matches the prose and the mermaid graph. | Structure is sound. The problem is that the edge set is incomplete (the U8 to U6 and U7 to U6 test-time needs above). |
| Story map against traceability.json | 31 of 31 stories map to exactly one Unit, identical in both files. | PASS. The only issue is the miscounted total in the coverage check. |
| Component coverage against components.md | Every component appears in some Unit: Platform, Menu, Ordering, Billing, LiveUpdates, StaffAccess, Specials and Calls in U5; Recovery in U8; Ratings and SalesReport in U9; DinerApp and StaffApp across units; Tables read answers in U9. | PASS. |

### Summary

The Unit split, edge block and story mapping are well-formed and acyclic, and every component lands in a Unit. The claim that U6 to U9 are independent does not hold. U8's manual test needs U6's allergy sheet, and U7's needs U6's 🛎 sheet. The slot design does not cover the places U6, U8 and U9 add to the diner screen and shell. These three Major findings must be resolved in the topology before Contract Design and Delivery Planning rely on a free parallel build order.
