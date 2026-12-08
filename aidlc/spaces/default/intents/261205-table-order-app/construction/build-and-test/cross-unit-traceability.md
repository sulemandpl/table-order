# Cross-Unit Traceability: Table Order

Written from `aidlc engine sensor-traceability --stage build-and-test`, run on 2026-12-06 over every Unit's `code-generation/traceability.json`, with the code it lists in each Unit's `code-summary.md` and `code-generation-plan.md`.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Each Unit's `code-generation-plan.md`, `unit-test-instructions.md`, `code-summary.md` and `traceability.json` under `construction/<unit>/code-generation/`.
- `inception/requirements-analysis/requirements.md`, `inception/user-stories/stories.md`.

## Verdict

**FAIL on the requirement-to-story trace, for 5 IDs: NFR5, NFR6, NFR7, NFR8 and NFR9.** No story's acceptance criteria carry these cross-cutting requirements, so the trace finds no built criterion under them.

Each one is verified directly by this stage's tests, and each is **Met** in the Target Verification Matrix (`build-and-test-summary.md`). This is a gap in the trace, not in the app. It is raised at the approval gate.

Every functional requirement (FR1.1 to FR11.3), NFR1 to NFR4, and all 58 acceptance criteria are covered.

## Uncovered IDs

| ID | Requirement | Why the trace misses it | Direct evidence in this stage |
|---|---|---|---|
| NFR5 | Input safety | not in any story's criteria | server refusal tests (`tables`, `menu`, `ordering`, U4 `api`); U3 `plain-text-and-motion.spec.ts` |
| NFR6 | Accessibility (keyboard) | not in any story's criteria | `e2e/u4-bill-and-close/keyboard-journey.spec.ts` |
| NFR7 | Design match | not in any story's criteria | the four `mockup-match.spec.ts` files (34 cases) |
| NFR8 | Verification command | not in any story's criteria | `npm test && npm run test:e2e` exit 0 |
| NFR9 | Response time | not in any story's criteria | U1 `shell.spec.ts` "each page shows within 1 second (NFR9)" |

## Requirements to acceptance criteria

| Requirement | Covered | Through |
|---|---|---|
| FR1.1, FR1.2, FR1.4 | Yes | AC1.1.1 to AC1.1.4 |
| FR1.3 | Yes | AC1.2.1 to AC1.2.3 |
| FR2.1, FR2.2, FR2.3, FR2.5, FR2.6 | Yes | AC1.3.1 to AC1.3.6 |
| FR2.4 | Yes | AC1.4.1 to AC1.4.3 |
| FR2.7 | Yes | AC1.3.1 to AC1.3.6, AC1.4.1 to AC1.4.3 |
| FR3.1, FR3.2, FR3.4, FR3.5 | Yes | AC1.5.1 to AC1.5.4 |
| FR3.3 | Yes | AC1.6.1 to AC1.6.3 |
| FR4.1 to FR4.3 | Yes | AC2.1.1 to AC2.1.4 |
| FR5.1 to FR5.3 | Yes | AC2.2.1 to AC2.2.4 |
| FR6.1 to FR6.3 | Yes | AC3.1.1 to AC3.1.5 |
| FR7.1 to FR7.3 | Yes | AC3.2.1 to AC3.2.3 |
| FR8.1 | Yes | AC3.3.1 to AC3.3.4 |
| FR8.2 | Yes | AC1.2.1 to AC1.2.3, AC3.3.1 to AC3.3.4 |
| FR9.1 to FR9.3 | Yes | AC4.1.1 to AC4.1.4 |
| FR10.1, FR10.2, FR10.3, FR10.5, FR10.7 | Yes | AC4.2.1 to AC4.2.5 |
| FR10.4, FR10.6 | Yes | AC4.3.1 to AC4.3.3 |
| FR11.1, FR11.2 | Yes | AC5.1.1 to AC5.1.3 |
| FR11.3 | Yes | AC5.1.1 to AC5.1.3, AC3.3.1 to AC3.3.4 |
| NFR1 | Yes | AC2.1.x, AC3.1.x, AC4.3.x |
| NFR2 | Yes | AC2.1.x, AC3.1.x |
| NFR3 | Yes | AC1.1.x, AC3.1.x |
| NFR4 | Yes | AC5.1.1 to AC5.1.3 |
| NFR5 to NFR9 | **No** (see above) | — |

## Acceptance criteria to Units and files

| Criteria | Owning Unit(s) | Built in |
|---|---|---|
| AC1.1.1 | U1, U2 | `server/components/menu/index.ts`; `client/src/screens/diner/MenuScreen.tsx` |
| AC1.1.2 | U2 | `client/src/screens/diner/parts/menuParts.tsx` |
| AC1.1.3 | U1 | `client/src/shell/DinerShell.tsx` |
| AC1.1.4 | U2 | `client/src/screens/diner/MenuScreen.css` |
| AC1.2.1, AC1.2.3 | U1, U2 | `server/components/menu/repository.ts`, `index.ts`; `parts/menuView.ts` |
| AC1.2.2 | U1, U2 | `server/components/menu/index.ts`; `parts/useMenu.tsx` |
| AC1.3.1 to AC1.3.6 | U1, U2 | `client/src/cart/cartStore.ts`; `MenuScreen.tsx`, `CartScreen.tsx`, `parts/cartView.ts`, `parts/cartParts.tsx` |
| AC1.4.1 to AC1.4.3 | U1, U2 | `client/src/cart/cartStore.ts`; `CartScreen.tsx`, `parts/cartView.ts` |
| AC1.5.1 to AC1.5.4 | U1, U2 | `server/components/ordering/service.ts`, `cartStore.ts`; `parts/placeOrder.ts`, `CartScreen.tsx` |
| AC1.6.1 to AC1.6.3 | U1, U2 | `server/components/ordering/service.ts`; `parts/placeOrder.ts`, `CartScreen.tsx` |
| AC2.1.1 to AC2.1.4 | U1, U2 | `ordering/service.ts`, `live-updates/hub.ts`; `MyOrdersScreen.tsx`, `parts/ordersView.ts` |
| AC2.2.1 to AC2.2.3 | U1, U2 | `ordering/service.ts`; `parts/orderParts.tsx`, `MyOrdersScreen.tsx`, `parts/ordersView.ts` |
| AC2.2.4 | U4 | N/A in U1 and U2: delivered by U4 (the bill leaves cancelled orders off) |
| AC3.1.1 to AC3.1.5 | U1, U3 | `ordering/service.ts`, `live-updates/hub.ts`; `board/boardState.ts`, `KitchenBoardScreen.tsx`, `.css` |
| AC3.2.1 to AC3.2.3 | U1, U3 | `ordering/service.ts`; `board/moves.ts` |
| AC3.3.1 to AC3.3.4 | U1, U3 | `menu/index.ts`, `live-updates/index.ts`, `server/db.ts`; `board/availability.ts`, `board/AvailabilityPanel.tsx` |
| AC4.1.1 to AC4.1.4 | U4 | `billing/service.ts`; `bill/OrderCard.tsx`, `bill/billView.ts` |
| AC4.2.1 to AC4.2.5 | U4 | `billing/service.ts`; `bill/TotalCard.tsx`, `bill/billView.ts`, `bill/ConfirmDialog.tsx`, `bill/closeTable.ts` |
| AC4.3.1 to AC4.3.3 | U1, U4 | `client/src/shell/DinerShell.tsx`, `tables/index.ts`; `billing/service.ts` |
| AC5.1.1 to AC5.1.3 | U1 | `scripts/start.mjs`, `menu/seed.ts`, `server/db.ts` |
