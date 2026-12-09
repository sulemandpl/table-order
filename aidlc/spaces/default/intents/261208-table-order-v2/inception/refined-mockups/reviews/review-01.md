## Review

**Verdict:** READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2026-12-09
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-order-v2/inception/refined-mockups/interaction-spec.md > Allergies flow step 2 and Assumptions & Open Questions | The spec caps the allergy mark at two allergens, then "+n more". AC4.2.2 says the mark names each allergen. No mockup state shows a dish with two matching allergens. | Name every matching allergen, or change AC4.2.2 with the team. Add a Menu state where a dish matches two allergens. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-table-order-v2/inception/refined-mockups/interaction-spec.md > Wait time (US9.1) | The spec says ticket minutes update "each minute". AC9.1.1 says every 30 seconds. | Align the spec and the AC on 30 seconds. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/refined-mockups/mockups.md > Menu state `menu` | It says "the 7 dishes with milk". menu.html shows 6 (Margherita Pizza, Mushroom Risotto, Lava Cake, Cheesecake, Ice Cream, Iced Coffee). | Change the text to 6. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/refined-mockups/mockups.md > Screens and States (order numbers across Menu, Cart, My orders, Kitchen board) | Table 5 holds #18, #17 and #15, yet Menu `recovery` and `ready` and Cart `placed` use #16, which the board gives to Table 3. `recovery-delayed` shows #17 with a Pizza line that My orders' #17 does not have. | State that the states are independent scenarios, or align the order numbers and tables. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/refined-mockups/mockups.md > Menu state `ready` | The ready banner is mocked only on the Menu. AC7.1.1 and AC7.1.3 also cover the Cart and My orders. | Add a `ready` state to My orders and Cart, or say the Menu mockup stands for all tabs. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/refined-mockups/interaction-spec.md > Ready alert and new-order chime | The banner auto-hides after 8 seconds. This is in neither the AC nor the accessibility checklist. | Record the 8 seconds in the AC or the checklist and say what stays visible afterwards. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/refined-mockups/mockups/sales.html > state `days` chart | Q14 C says each day opens its visits. The bars are not links; only the table rows are. | Make the bars links, or record that they are display only. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/refined-mockups/mockups.md > Table bill | The staff tab row, the changed closing note and the removed-dish line go beyond what AC3.3.4 and FR12.3 allow (options and "Changed" marks only). | Note them as accepted additions, or align the AC. | New |
| R-09 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/refined-mockups/mockups.md > Kitchen board state `marked` | There is no Delayed line state, so US6.1's Delayed visual is not shown. | Add a Delayed line to `marked`. | New |
| R-10 | Minor | aidlc/spaces/default/intents/261208-table-order-v2/inception/refined-mockups/refined-mockups-questions.md > header | The header says "4 questions, its limit", but 14 are answered. The 10 follow-ups came from the team's "Convert to follow-up questions" choice. | Note in the file that the extra questions came from the team's choice. | New |

### Summary

The mockups honour all 14 team answers and the screen design rules, and every story with a screen maps to a state. Sampled totals, ratings and recovery logic are consistent. Two Majors are spec text that contradicts an acceptance criterion (allergen mark cap, ticket timer refresh); each has a clear workaround, so engineering can start.
