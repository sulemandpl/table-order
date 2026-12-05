# Functional Design: Questions, U4 `u4-bill-and-close`

This Unit gets no questions; the team's question script lists none for it. The bill and close rules follow from Requirements Q1, Q2 and Q5 and the refined mockups:
- the bill is listed per order with one table total, and cancelled orders are left off (FR9);
- a table closes only when every order is Completed or Cancelled and it has at least one order (FR10.2, FR10.3);
- the close and an order arriving at the same moment are settled with the write lock, and the order is never archived unseen (FR10.7, ADR-002);
- the diner reset already lives in U1 and reacts to the `table.closed` event (FR10.6).

Bolt 4's design is done now and built after Bolts 2 and 3 have merged and been signed off, as the project rules say.

The remaining choices take the safe default and are listed under Assumptions & Open Questions in `rules.md`.
