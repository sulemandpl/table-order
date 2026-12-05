# Delivery Planning: Questions

This stage asks 1 question, its limit. A Bolt is one build pass over one Unit of Work that ends in something that runs.

The brief, the team's rules and earlier answers already settle these points, so they are not asked:
- The walking skeleton, the smallest working end-to-end slice of the app, comes first.
- There is no scoring model.
- Each Bolt is one Unit.
- The Bolt order and the ports are set: Bolt 1, then Bolts 2 and 3, then Bolt 4. The parallel Bolts use test ports 4100, 5100 and 6100.
- There are no outside dependencies.
- The biggest risk is the 5-hour session.
- Each Bolt's own details are in `bolt-plan.md`.

## Q1. [Delivery Lead] Use this command to verify each completed Unit? `npm test && npm run test:e2e`

A. Approve (Recommended)
B. Request Changes
X. Other (please specify)

[Answer]: A
