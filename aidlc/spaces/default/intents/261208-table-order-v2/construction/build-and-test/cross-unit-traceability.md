# Cross-Unit Traceability: Table Order v2

Every v2 requirement and acceptance criterion, which Unit built it and in which file, across U5 to U9.

## Sources

- Initial description: the v2 follow-up exercise built from `ideas/table-order-v2/IDEA.md`. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The output of `aidlc engine sensor-traceability --stage build-and-test`, read on 2026-12-11, which joins the Units' `traceability.json` files with `inception/requirements-analysis/requirements.md` and `inception/user-stories/stories.md`.
- Each Unit's `code-generation-plan.md`, `unit-test-instructions.md` and `code-summary.md` under `construction/u5-foundation/` to `u9-ratings-and-sales/` `code-generation/`.
- This stage's run: `test-results.md`.

## Verdict

**Pass, with two requirements checked here rather than through a story.**

- All 57 functional requirements (FR1.1 to FR13.2) are covered through their acceptance criteria.
- All 113 acceptance criteria (AC1.1.1 to AC11.2.2) are built, each in a named Unit and file. No acceptance criterion is a gap.
- 7 of the 9 non-functional requirements are covered through acceptance criteria.
- **NFR4 (tests) and NFR5 (ports and database file) are not traced to any story.** The traceability check reports them as uncovered (`"pass": false`, `"uncovered": ["NFR4","NFR5"]`). Both are about how the project is built and tested, not about what a diner or staff member does, so no story carries them. Build and Test checks them directly, and both are Met in the Target Verification Matrix of `build-and-test-summary.md` (T-NFR4, T-NFR5). This is raised at the approval gate.

## Requirements

| ID | Status | Through | Owning stage / Unit |
|---|---|---|---|
| FR1.1 to FR1.6 (Staff PIN) | Covered | AC1.1.x to AC1.5.x | U5 |
| FR2.1 to FR2.3 (Notifications) | Covered | AC7.1.x, AC7.2.x | U6, U7 |
| FR3.1 to FR3.4 (Past visits and sales) | Covered | AC11.1.x, AC11.2.x | U9 |
| FR4.1 to FR4.4 (Dish facts) | Covered | AC2.1.x | U5 |
| FR5.1 to FR5.6 (Make it yours) | Covered | AC3.1.x to AC3.3.x, AC2.1.x | U5 |
| FR6.1 to FR6.4 (Allergy shield) | Covered | AC4.1.x to AC4.3.x | U5, U6 |
| FR7.1 to FR7.5 (Chef's Special) | Covered | AC5.1.x to AC5.4.x | U6 (server part U5) |
| FR8.1 to FR8.8 (Smart order recovery) | Covered | AC6.1.x to AC6.5.x | U8 (line changes U5) |
| FR9.1 to FR9.4 (Call the waiter) | Covered | AC8.1.x, AC8.2.x | U5, U7 |
| FR10.1 to FR10.3 (Ticket timers) | Covered | AC9.1.x | U7 |
| FR11.1 to FR11.4 (Rate your meal) | Covered | AC10.1.x, AC10.2.x | U9 |
| FR12.1 to FR12.4 (Design system) | Covered | AC2.2.x, AC3.3.x, AC9.1.x | U5, U7 |
| FR13.1, FR13.2 (Protecting v1) | Covered | AC2.1.x, AC3.2.x, AC3.3.x | U5 |
| NFR1 Live updates | Covered | 22 acceptance criteria (AC5.2.x, AC5.4.x, AC6.1.x, AC6.3.x, AC7.1.x, AC8.1.x) | U5 to U8 |
| NFR2 Security | Covered | AC1.1.x, AC1.3.x | U5 |
| NFR3 Accessibility | Covered | 22 acceptance criteria (AC1.2.x, AC2.2.x, AC4.2.x, AC9.1.x), plus the keyboard journey | U5 to U9 |
| NFR4 Tests | **Not traced to a story**; Met here (T-NFR4) | `npm test && npm run test:e2e` and the three browsers, this run | build-and-test |
| NFR5 Ports and database file | **Not traced to a story**; Met here (T-NFR5) | `server/config.ts`, `playwright.config.ts`, the parallel Bolts' own ports and files | build-and-test |
| NFR6 Money | Covered | AC3.1.x, AC11.1.x | U5, U9 |
| NFR7 Time | Covered | AC9.1.x, AC10.2.x, AC11.1.x | U7, U9 |
| NFR8 All or nothing | Covered | AC5.3.x, AC6.3.x | U6, U8 |
| NFR9 Runs locally | Covered | AC1.1.x | U5 |

## Acceptance criteria

Where checked: the server and client files are checked in Node (Vitest) and in real browser engines (Playwright: Chromium, Google Chrome, WebKit); see `test-results.md`.

| ID | Status | Unit | Built in |
|---|---|---|---|
| AC1.1.1 to AC1.1.4 | Built | u5-foundation | `server/components/staff-access/pin.ts` |
| AC1.2.1 to AC1.2.6 | Built | u5-foundation | `client/src/screens/staff/PinScreen.tsx` |
| AC1.3.1 to AC1.3.4 | Built | u5-foundation | `server/staff.ts` |
| AC1.4.1 to AC1.4.4 | Built | u5-foundation | `server/components/staff-access/service.ts` |
| AC1.5.1, AC1.5.2 | Built | u5-foundation | `client/src/shell/StaffShell.tsx` |
| AC2.1.1 to AC2.1.6 | Built | u5-foundation | `server/app.ts` |
| AC2.2.1 to AC2.2.7 | Built | u5-foundation | `client/src/styles/diner-tokens.css` |
| AC3.1.1 to AC3.1.5 | Built | u5-foundation | `client/src/screens/diner/parts/OptionsSheet.tsx` |
| AC3.2.1 to AC3.2.4 | Built | u5-foundation | `client/src/cart/cartStore.ts` |
| AC3.3.1 to AC3.3.4 | Built | u5-foundation | `client/src/orders/lineView.ts` |
| AC4.1.1 to AC4.1.3 | Built | u5-foundation | `client/src/allergies/allergyStore.ts` |
| AC4.2.1, AC4.2.2 | Built | u6-diner-extras | `client/src/allergies/allergyMatch.ts` |
| AC4.2.3, AC4.2.4 | Built | u6-diner-extras | `client/src/slots/menu-card/10-u6-allergy-mark.tsx` |
| AC4.3.1, AC4.3.4 | Built | u6-diner-extras | `client/src/allergies/allergyMatch.ts` |
| AC4.3.2, AC4.3.3 | Built | u6-diner-extras | `client/src/screens/diner/CartScreen.tsx` |
| AC5.1.1, AC5.1.2 | Built | u6-diner-extras | `client/src/screens/staff/specials/SpecialsScreen.tsx` |
| AC5.1.3, AC5.1.4 | Built | u6-diner-extras | `client/src/specials/launchDraft.ts` |
| AC5.2.1 | Built | u6-diner-extras | `client/src/specials/useRunningSpecial.ts` |
| AC5.2.2 | Built | u6-diner-extras | `client/src/slots/menu-top/10-u6-special-card.tsx` |
| AC5.2.3 | Built | u6-diner-extras | `client/src/specials/specialView.ts` |
| AC5.2.4 | Built | u6-diner-extras | `client/src/screens/diner/parts/useMenu.tsx` |
| AC5.3.1, AC5.3.3 | Built | u6-diner-extras | `client/src/specials/useRunningSpecial.ts` |
| AC5.3.2, AC5.3.5 | Built | u6-diner-extras | `client/src/specials/cartLineState.ts` |
| AC5.3.4 | Built | u6-diner-extras | `server/components/specials/service.ts` |
| AC5.4.1 | Built | u6-diner-extras | `client/src/specials/useRunningSpecial.ts` |
| AC5.4.2 | Built | u6-diner-extras | `client/src/specials/specialView.ts` |
| AC5.4.3 | Built | u6-diner-extras | `client/src/screens/diner/parts/cartView.ts` |
| AC6.1.1, AC6.1.2 | Built | u8-order-recovery | `server/components/recovery/service.ts` |
| AC6.1.3 | Built | u8-order-recovery | `client/src/slots/ticket-line/10-u8-recovery-marks.tsx` |
| AC6.1.4 | Built | u8-order-recovery | `test/u8-order-recovery/recovery-api.test.ts` |
| AC6.2.1 | Built | u8-order-recovery | `server/components/recovery/alternatives.ts` |
| AC6.2.2, AC6.2.4 | Built | u8-order-recovery | `client/src/recovery/tableOffers.ts` |
| AC6.2.3, AC6.2.5 | Built | u8-order-recovery | `client/src/slots/app-overlay/20-u8-recovery-sheet.tsx` |
| AC6.3.1 | Built | u8-order-recovery | `server/components/recovery/service.ts` |
| AC6.3.2 | Built | u8-order-recovery | `client/src/recovery/lineWords.ts` |
| AC6.3.3 | Built | u8-order-recovery | `test/u8-order-recovery/recovery-api.test.ts` |
| AC6.3.4 | Built | u8-order-recovery | `server/components/recovery/alternatives.ts` |
| AC6.3.5 | Built | u8-order-recovery | `client/src/recovery/tableOffers.ts` |
| AC6.4.1, AC6.4.3 | Built | u8-order-recovery | `server/components/recovery/service.ts` |
| AC6.4.2 | Built | u8-order-recovery | `test/u8-order-recovery/recovery-api.test.ts` |
| AC6.5.1, AC6.5.2 | Built | u8-order-recovery | `server/components/recovery/settle.ts` |
| AC6.5.3 | Built | u8-order-recovery | `server/components/recovery/repository.ts` |
| AC6.5.4 | Built | u8-order-recovery | `client/src/recovery/tableOffers.ts` |
| AC6.5.5 | Built | u8-order-recovery | `test/u8-order-recovery/offer-state.test.ts` |
| AC7.1.1 to AC7.1.3 | Built | u6-diner-extras | `client/src/slots/app-overlay/10-u6-ready-banner.tsx` |
| AC7.2.1, AC7.2.3 | Built | u7-kitchen-extras | `e2e/u7-kitchen-extras/new-order.spec.ts` |
| AC7.2.2 | Built | u7-kitchen-extras | `e2e/u7-kitchen-extras/chime.spec.ts` |
| AC8.1.1 to AC8.1.3 | Built | u5-foundation | `server/components/calls/service.ts` |
| AC8.2.1 to AC8.2.4 | Built | u7-kitchen-extras | `e2e/u7-kitchen-extras/calls.spec.ts` |
| AC9.1.1 to AC9.1.3 | Built | u7-kitchen-extras | `e2e/u7-kitchen-extras/timers.spec.ts` |
| AC9.1.4 | Built | u7-kitchen-extras | `test/u7-kitchen-extras/wait-view.test.ts` |
| AC9.1.5 | Built | u7-kitchen-extras | `e2e/u7-kitchen-extras/mockup-match.spec.ts` |
| AC10.1.1 | Built | u9-ratings-and-sales | `client/src/slots/after-close/10-u9-rating-smileys.tsx` |
| AC10.1.2 | Built | u9-ratings-and-sales | `client/src/ratings/ratingCard.ts` |
| AC10.1.3 | Built | u9-ratings-and-sales | `e2e/u9-ratings-and-sales/rate.spec.ts` |
| AC10.1.4 | Built | u9-ratings-and-sales | `server/components/ratings/service.ts` |
| AC10.1.5 | Built | u9-ratings-and-sales | `test/u9-ratings-and-sales/ratings-api.test.ts` |
| AC10.2.1 | Built | u9-ratings-and-sales | `client/src/screens/staff/ratings/RatingsScreen.tsx` |
| AC10.2.2 | Built | u9-ratings-and-sales | `server/components/ratings/ranking.ts` |
| AC10.2.3 | Built | u9-ratings-and-sales | `test/u9-ratings-and-sales/ranking.test.ts` |
| AC10.2.4 | Built | u9-ratings-and-sales | `server/components/ratings/repository.ts` |
| AC11.1.1 | Built | u9-ratings-and-sales | `server/components/sales-report/service.ts` |
| AC11.1.2 | Built | u9-ratings-and-sales | `server/components/sales-report/figures.ts` |
| AC11.1.3 | Built | u9-ratings-and-sales | `client/src/sales/salesView.ts` |
| AC11.1.4 | Built | u9-ratings-and-sales | `server/components/tables/closedVisits.ts` |
| AC11.2.1 | Built | u9-ratings-and-sales | `client/src/screens/staff/sales/SalesScreen.tsx` |
| AC11.2.2 | Built | u9-ratings-and-sales | `e2e/u9-ratings-and-sales/sales-day.spec.ts` |

Some acceptance criteria name a test file as where they are built (for example AC6.1.4, AC7.2.1, AC9.1.1). These are behaviours that live in several files at once (a live update, a timing rule), and the Unit's traceability names the test that proves them end to end.

## Uncovered elements

- NFR4 Tests: not traced to a story; checked directly by this stage (T-NFR4).
- NFR5 Ports and database file: not traced to a story; checked directly by this stage (T-NFR5).

No functional requirement or acceptance criterion is uncovered.
