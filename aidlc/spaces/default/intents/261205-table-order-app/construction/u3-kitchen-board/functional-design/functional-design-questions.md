# Functional Design: Questions, U3 `u3-kitchen-board`

This Unit gets one question, from the team's question script. Everything else is settled upstream:
- the board query, the status moves and their first-wins race (contract C3, ADR-006);
- the sold-out switches and their live event (contracts C1 and C4);
- the board's look and its states (`kitchen-board.html`, `interaction-spec.md`).

The remaining choices take the safe default and are listed under Assumptions & Open Questions in `rules.md`.

## Q1. [Product Owner] Which orders does the board highlight as "★ New"?

FR6.2 keeps a new order highlighted "until a member of staff moves the order to Preparing". The board mockup, though, highlights #15 and not #14, which is also Pending.

In this project's board mockup, the highlighted order is #16, while #17 and #18 are also Pending and not highlighted. The question applies the same way.

A. Every Pending order, until it moves to Preparing or is cancelled. It reads the same on every staff screen and after a refresh, as FR6.2 says. The board mockup is updated so #14 is highlighted too. (Recommended)
B. Only orders that arrived while this board was open. That matches the mockup as drawn, but a refresh or a second staff screen loses the highlight.
C. Pending orders placed in the last 5 minutes.
D. Not yet defined.
X. Other (please specify)

[Answer]: A
