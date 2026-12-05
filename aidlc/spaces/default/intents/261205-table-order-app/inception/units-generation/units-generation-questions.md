# Units Generation: Questions

This stage asks 1 question, its limit: whether to approve the decomposition plan below.

The project rules already settle these points, so they are not asked:
- Units are split by feature around a walking skeleton.
- U1 carries everything the other Units share.
- Every other Unit depends only on U1.
- One app is started by one command.

## Decomposition Plan

| Unit ID | Directory | Kind | What it builds | Size |
|---|---|---|---|---|
| U1 | `u1-walking-skeleton` | service | The whole server side except Billing (listed below), plus the diner and staff screen shells | L |
| U2 | `u2-diner-screens` | ui | The diner's Menu, Cart and My orders screens, matching the mockups | M |
| U3 | `u3-kitchen-board` | ui | The kitchen board and the Menu availability panel | M |
| U4 | `u4-bill-and-close` | service | Billing on the server, plus the Table bill screen and Close table | M |

**U1, the walking skeleton.** It holds everything the other Units share:
- **Server side:** Platform, Menu, Tables, Ordering (the whole order API) and LiveUpdates, with storage, seed data and the event stream.
- **Screen shells:** the diner and staff shells, with routes, the bottom tab bar, the cart store and the live-event client.
- **Closed-table reset:** "This table was closed" handling lives in the shell, so Bolt 4 needs nothing from Bolts 2 or 3.

**How the Units connect.**
- **Deployment:** one app, started by one command. U2, U3 and U4 each depend only on U1.
- **Build order:** U4 also lists U2 and U3 as build-order edges chosen by the team, so it is built after them. Its code still uses only U1.
- **Shared contracts:** the order API and the live events, pinned down in Contract Design.

## Q1. [Architect] Do you approve this decomposition plan?

A. Approve Plan
B. Revise Plan
X. Other (please specify)

[Answer]: A
