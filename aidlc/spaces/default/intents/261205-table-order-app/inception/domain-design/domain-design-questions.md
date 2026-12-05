# Domain Design: Questions

This stage asks 1 question, at the approval gate; its limit is 2. No questions are asked before the design. The one real choice, how to split the app into components, is set out with its trade-offs in `components.md` (Rationale) and `decisions.md` (ADR-001). Everything else is decided with the recommended choice and listed under Assumptions & Open Questions in `components.md`.

## Q1. [Architect] Which component split do you approve?

A. Option A: eight components (Menu, Tables, Ordering, Billing, LiveUpdates, DinerApp, StaffApp, Platform). Each rule lives in one place, there are no dependency cycles, and after the walking skeleton the diner screens, the kitchen board and the bill can be built in parallel. (Recommended)
B. Option B: merge Tables and Billing into Ordering. Fewer calls, but one large component, and the bill and close can't be built in parallel with ordering.
C. Option C: one "Restaurant" server component plus Platform and the two screen components. The simplest wiring, but every rule in one place and no parallel build except the screens.
X. Other (please specify)

[Answer]: A
