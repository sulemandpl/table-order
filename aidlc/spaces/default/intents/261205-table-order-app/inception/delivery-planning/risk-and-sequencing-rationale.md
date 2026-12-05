# Risk and Sequencing Rationale

Why the Bolts run in this order. A Bolt is one build pass over one Unit of Work, ending in something that runs and is tested.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The verification command was approved. [Q1]
- The dependency graph comes from `unit-of-work-dependency.md`, and the contracts from `contract-summary.md`.
- The team's project rules set the order and the timeboxes.

## Heuristic

- **Walking skeleton first (Cockburn).** A walking skeleton is the smallest working slice through every integration point. Bolt 1 builds it, so the riskiest shared parts are proven before anything depends on them: storage, the order rules, the live stream and the shells.
- **No scoring model.** WSJF (Weighted Shortest Job First) ranks work by value and urgency against size. It isn't used here, because the team's rules fix the order and every feature is Must Have.

## Order and Why

| Order | Bolt | Why here |
|---|---|---|
| 1 | Bolt 1, U1 | Every other Unit depends on it in code. It carries the most risk: the live stream with catch-up, the write-locked transactions and the dot-folder serving |
| 2 | Bolts 2 and 3, together | Both depend only on U1, and the contracts keep their files apart, so building them at the same time saves about 30 minutes of the 5-hour session |
| 3 | Bolt 4, U4 | Its code depends only on U1, but the team's build-order edges place it last. It is the smallest Bolt, and the close race is easier to test when the diner and staff screens are in place for the manual tests |

**Check against the dependency graph:** the order is a valid topological order of the edge block. U1 comes before U2, U3 and U4, and U2 and U3 come before U4. There is no deviation.

## Risks

| Risk | Effect | What we do |
|---|---|---|
| The 5-hour session runs out | Later Bolts are cut short | Timeboxes (45, 30, 30 and 25 min). Bolts 2 and 3 run in parallel. The questions stay within the team's limits |
| The parallel Bolts collide on a port or a database | Tests fail at random | Each Bolt has its own `E2E_PORT` (4100, 5100) and its own `DB_FILE` |
| The parallel Bolts edit the same files | Merge conflicts | Each screen and server component has its own file (C5, C6). Shared files belong to U1 and are not edited later |
| The server fails in a worktree under `.aidlc/worktrees/` | Every page route fails | Screens are served with `res.sendFile('index.html', { root: distDir })` (project rules), and U1's tests check it |
| Live updates miss the 2-second target | NFR1 and NFR2 fail | U1 proves the stream and catch-up first. Browser tests measure it in every Unit |
| A flaky timed test | False failures | The test code is fixed. A limit is never lowered |
| The parallel build fails | Bolts 2 and 3 stall | The team says "build them one at a time instead". The approved plans are kept |

## Assumptions & Open Questions

- A saving of about 30 minutes assumes that Bolts 2 and 3 take about the same time.
