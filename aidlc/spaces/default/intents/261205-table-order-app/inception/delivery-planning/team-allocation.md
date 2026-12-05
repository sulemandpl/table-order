# Team Allocation

Who builds each Bolt. A Bolt is one build pass over one Unit of Work, ending in something that runs and is tested. A mob is the group that builds a Bolt together.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The Bolts come from `bolt-plan.md`.
- Team Formation did not run in this scope, so there is one workshop team.

## Allocation

| Bolt | Unit | Built by | Signed off by | Where |
|---|---|---|---|---|
| 1 | U1 `u1-walking-skeleton` | AI developer (aidlc-developer-agent) | The workshop team | Main folder |
| 2 | U2 `u2-diner-screens` | AI developer (aidlc-developer-agent) | The workshop team, together with Bolt 3 | Own git worktree |
| 3 | U3 `u3-kitchen-board` | AI developer (aidlc-developer-agent) | The workshop team, together with Bolt 2 | Own git worktree |
| 4 | U4 `u4-bill-and-close` | AI developer (aidlc-developer-agent) | The workshop team | Main folder |

- **The AI:** writes the code and runs every test itself. The team never runs tests by hand (project rules).
- **The team:**
  - approves each code plan;
  - runs the manual test cases in the browser at each sign-off;
  - approves or asks for changes.

With one team there is no Program Board, the cross-team plan that larger efforts use.

## Assumptions & Open Questions

- The same workshop team signs off every Bolt.
