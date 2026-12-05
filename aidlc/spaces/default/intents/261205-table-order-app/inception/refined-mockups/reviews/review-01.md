## Review

**Verdict:** READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2026-12-05T08:34:22Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261205-table-order-app/inception/refined-mockups/mockups/my-orders.html (states orders, empty, late-cancel, closed) and interaction-spec.md > Live Updates, "Text the App Must Match" | The spec says an amber "Reconnecting…" banner appears on diner screens and in the "Follow and cancel an order" flow ("The connection drops -> Reconnecting… banner"). US2.1 AC2.1.4 (catch-up after a lost connection) and US4.3 AC4.3.2 (offline phone shows the closed-table state on reconnect) depend on it. Only menu.html and kitchen-board.html have a reconnecting state. my-orders.html has none, and its row in "Text the App Must Match" omits "Reconnecting…". The built My orders screen could look different from the mockup, and a mockup-match spec has nothing to compare. | Add a `reconnecting` state to my-orders.html, and a catch-up or closed-on-reconnect variant if wanted. Add "Reconnecting…" to the My orders row of the match table and to the story coverage table for AC2.1.4 and AC4.3.2. Or state that My orders reuses the Menu banner exactly. | New |
| R-02 | Minor | interaction-spec.md > MenuItemCard states ("disabled at 20") vs mockups/menu.html | The spec defines "+ Add disabled once the line holds 20", but no Menu state shows it and no reason text is given. The Cart `limit` state has "20 is the most per item", but the Menu has no equivalent. A diner at the Menu would meet a dead button with no explanation, and the match spec has no wording to check. | Add the disabled Menu card to the mockup with a short reason (for example "20 in cart, the most per item"). Or drop the state and let the Menu keep "+ Add" enabled. | New |
| R-03 | Minor | interaction-spec.md > "Text the App Must Match" | The in-progress labels the spec defines ("Placing…", "Cancelling…", "Moving…", "Closing…", "Saving") are not in the match table, and no mockup state shows them. Double-press protection (AC1.5.3) and the race handling in AC3.2.3 and AC4.2.5 will therefore be built with free-form wording. | Add these labels to the match table. Show at least "Placing…" in a mockup state, or mark them as not mockup-matched. | New |
| R-04 | Minor | mockups.md > Kitchen board `availability`; interaction-spec.md > MenuAvailabilityPanel | The availability panel is modal (`aria-modal`, dimmed board, focus trapped). While Sam marks items sold out, the board's live updates and new-order highlights are hidden behind it. This works against US3.1's "nothing a diner orders is missed" during a busy service. The mockups do not show how a new order is signalled while the panel is open. | Say in the spec whether the count chips or a "new order" cue stay visible over the panel. Or make the panel non-modal so the board stays readable beside it. | New |
| R-05 | Minor | accessibility-checklist.md > Operable and Perceivable rows marked "Designed" (focus trap, Escape returns focus, zoom to 200%, contrast values) | The static HTML mockups cannot demonstrate focus management, focus return or 200% zoom. They are specified, not shown. The checked values (touch targets 44 px, the "+ Add" 32 px pill with a 44 px `::before` area, 12-13 px muted text at 5.5:1, status words next to icons) are met in shared.css and the markup. | Label those rows "Specified" rather than "Designed", or keep them as they are and let Build and Test's keyboard test and its zoom check be the proof. | New |

### Summary

The mockups cover all 15 stories' screens, states and messages. They follow the team's rules (bottom tab bar, category pills, "+ Add" pill, warm terracotta look, USD, the Menu availability panel on the Kitchen Board). Status always uses an icon plus a word, and 44 px targets are met in the CSS. The one gap worth fixing before the build is the missing reconnecting state on My orders, which leaves AC2.1.4 and AC4.3.2 without a screen to match. The Minor items can be fixed at the team's choice.
