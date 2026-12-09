# Risk and Sequencing Rationale: Table Order v2

Why the Bolts are built in this order. A Bolt is one build pass over one Unit of the work, ending in something that runs and that the team signs off.

## Sources

- The team's answers in `delivery-planning-questions.md`: build order [Q1]; Bolt 5's first worry [Q2]; walking skeleton first, no scoring model [Q3].
- `inception/units-generation/unit-of-work-dependency.md` (U6 to U9 each need only U5); `unit-of-work.md` (U5 is XL).

## Heuristic used

**Walking skeleton first** (Cockburn: build the smallest working slice of the whole system end to end before anything else), then **parallel delivery** of everything it unblocks. No scoring model such as WSJF (Weighted Shortest Job First: ranking work by value plus urgency plus risk reduction, divided by size, from Reinertsen and SAFe) is used [Q3]: after Bolt 5 the four remaining Bolts are independent and built at the same time, so a ranking would not change anything.

## Why Bolt 5 goes first

- Every other v2 Unit needs it: the data upgrade, the new order lines, staff sign-in, the Specials and Calls server parts, the event names, the slots and the diner design system.
- It carries the riskiest change of the whole run, which can't be undone once the app is in use: the upgrade of a live v1 database. Getting it wrong would change past bills.
- It is the largest Unit (XL), so its problems should surface while there is the most time left.

## Inside Bolt 5: the v1 data upgrade first

The team named the v1 data upgrade as its biggest worry [Q2]. Bolt 5's code plan starts with it: the step pass, the dish facts and the copy of v1's lines, tested first against a copy of a v1 database (same bills, v1's line table untouched, running twice changes nothing). Staff sign-in comes next, because it changes v1's staff routes and tests; the new look comes last, because it is the most visible but the least risky to the data.

## Why Bolts 6 to 9 run in parallel

- None of them needs another (the dependency graph has no edge between them), and Units Generation moved the allergy sheet and the 🛎 sheet into U5 so their manual test cases need only U5.
- Each fills its own slots and adds its own files, so their merges should not collide (C15's slot registry).
- Building them together is the shortest route to a finished v2 [Q1].

## Risks and how the plan handles them

| Risk | Where | How it is handled |
|---|---|---|
| The v1 data copy changes a past bill | Bolt 5 | Built and tested first against a copy of a v1 database; the step only adds and runs once |
| Staff sign-in breaks v1's tests | Bolt 5 | Shared `signIn` test helper (C15); every changed v1 test listed under "v1 tests changed" |
| U5 is too big for one pass | Bolt 5 | Ordered code plan, riskiest part first; the checkpoint routine catches problems before Bolts 6 to 9 start |
| Parallel Bolts collide on merge | Bolts 6–9 | Slots and new files only; each Bolt has its own port and database file; the checkpoint runs again on the merged app |
| A parallel build fails | Bolts 6–9 | "Build them one at a time instead", keeping the approved plans |
| The parallel-build setting is off | Bolts 6–9 | The team stopped it when it came up; until they ask for it, Bolts 6 to 9 are built one after another (6, 7, 8, 9), which the graph also allows |

## Deviation from the dependency order

None. Every Bolt runs after the Units it needs.

## Assumptions & Open Questions

None.
