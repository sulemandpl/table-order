# Functional Design: Questions, U1 `u1-walking-skeleton`

This Unit gets no questions; the team's question script lists none for it.

Every point is already settled upstream:
- the races, which are first-wins and settled with the write lock (ADR-002, ADR-006);
- the limits: 1 to 20 per line, and 10 tables (FR1.4, FR2.2);
- live catch-up (ADR-003);
- the seed (FR11.2, FR11.3);
- the settings: `PORT`, `E2E_PORT` and `DB_FILE` (project rules);
- the test hook for the closed-table reset (Units Generation, review fix R-03).

The remaining technical choices take the safe default and are listed under Assumptions & Open Questions in `rules.md`.
