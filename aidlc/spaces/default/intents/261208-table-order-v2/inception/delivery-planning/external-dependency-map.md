# External Dependency Map: Table Order v2

Things outside the build that a Bolt (one build pass over one Unit of the work) has to wait for.

## Sources

- The team's answer in `delivery-planning-questions.md`: nothing outside the team can hold the build up [Q5].
- Requirements NFR9 (runs locally, no new external or paid service).

## Outside dependencies

| Item | Owner | Lead time | Blocks | If it slips |
|---|---|---|---|---|
| None | | | | |

No outside service, data or approval is needed. The app runs on one machine with `npm install && npm start`, and Playwright with Chromium and WebKit is already installed from v1 (Firefox is never installed or tested).

## Hand-offs inside the team

| Item | Owner | Blocks | If it slips |
|---|---|---|---|
| Bolt 5 signed off and committed | The workshop team | Bolts 6, 7, 8, 9 (they start from that commit) | Bolts 6 to 9 wait; nothing else is affected |
| Grouped code-plan approval for U6 to U9 | The workshop team | The parallel build | The build waits for the approval |
| `STAFF_PIN` set for the team's own app | The workshop team | Nothing: without it the app makes up a PIN and prints it once | Not applicable |

## Assumptions & Open Questions

None.
