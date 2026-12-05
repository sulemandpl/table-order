# Functional Design: Questions, U2 `u2-diner-screens`

This Unit gets no questions; the team's question script lists none for it.

Every point is already settled upstream:
- every screen state and its words (refined mockups `menu.html`, `cart.html`, `my-orders.html`, and "Text the App Must Match" in `interaction-spec.md`);
- cart storage, per device and per table (ADR-004, the cart store in contract C6);
- the refusals: sold out on placing, a lost cancel race, a closed table, a failed send (FR3.3, FR3.5, FR5.2, FR10.7, contract C3);
- the live updates, the catch-up and the closed-table reset (contract C4, the diner shell in C6);
- the card layout, the sticky category pills and the bottom tab bar (project rules, Screen design).

The remaining choices take the safe default and are listed under Assumptions & Open Questions in `rules.md`.
