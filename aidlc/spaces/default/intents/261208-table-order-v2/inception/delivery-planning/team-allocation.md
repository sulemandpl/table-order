# Team Allocation: Table Order v2

A Bolt is one build pass over one Unit of the work, ending in something that runs and that the team signs off. A mob is the group that works a Bolt together.

## Sources

- The team's answer in `delivery-planning-questions.md`: the AI builds every Bolt and the team signs off [Q4].
- `bolt-plan.md`; Team Formation did not run for this workshop plan.

## Who does what

There is one team and one mob, so no cross-team board (a Program Board, the shared view several teams use to coordinate) is needed.

| Bolt | Unit | Built by | Reviewed and signed off by |
|---|---|---|---|
| 5 | U5 `u5-foundation` | aidlc-developer-agent (AI) | The workshop team |
| 6 | U6 `u6-diner-extras` | aidlc-developer-agent (AI), in its own worktree | The workshop team, at the shared sign-off of Bolts 6 to 9 |
| 7 | U7 `u7-kitchen-extras` | aidlc-developer-agent (AI), in its own worktree | The workshop team, at the shared sign-off |
| 8 | U8 `u8-order-recovery` | aidlc-developer-agent (AI), in its own worktree | The workshop team, at the shared sign-off |
| 9 | U9 `u9-ratings-and-sales` | aidlc-developer-agent (AI), in its own worktree | The workshop team, at the shared sign-off |

## The team's part in every Bolt

- Answer each Unit's Functional Design questions (at most 2 per Unit).
- Approve each code plan; for Bolts 6 to 9, one grouped approval.
- Commit once after Bolt 5's sign-off, before the parallel Bolts start.
- At each sign-off, take the guided tour, run the Unit's manual test cases in the browser, and reply "Approve" or "Request Changes" naming any failed test case IDs.

The AI runs every automated test itself; the team never runs tests by hand.

## Assumptions & Open Questions

None.
