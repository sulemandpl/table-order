# User Stories Assessment: Table Order v2

## Decision

Execute.

## Rationale

v2 adds ten user-facing features on top of v1, used by four kinds of people (diners, kitchen cooks, floor staff and the manager), and several of them only make sense as a flow between two of those people: staff mark a dish unavailable and a diner picks an alternative; a diner calls the waiter and staff answer; staff launch a special and every open Menu shows it. Stories written from each person's side, with Given/When/Then criteria and manual test cases, are what the Units are split by and what each Unit is signed off against. Source: `inception/requirements-analysis/requirements.md`.

## Factors Considered

- **Project type:** enhancement of an existing app (brownfield). The v1 code notes (`aidlc/spaces/default/codekb/table-order/business-overview.md`, `component-inventory.md`) show which screens each story changes.
- **User-facing scope:** every feature changes or adds a screen: the three diner screens, the kitchen board, the table bill, and new staff screens for specials, sales and ratings.
- **Complexity signals:** Smart Order Recovery and Make it yours change v1's rules that a placed order never changes and that a dish appears only once per order. Both need careful acceptance criteria.
- **Project rules:** every story needs manual test cases that the team runs at the sign-off of the Unit that finishes it.

## Where Stories Add the Most Value

- **Smart Order Recovery:** the hand-over between the cook's tap and the diner's choice, including what happens when nobody answers.
- **Make it yours:** the same dish more than once with different options, carried through Cart, ticket, My orders and bill.
- **Staff PIN:** every staff screen and action, with the diner side left open as in v1.
- **Chef's special:** a live countdown and stock that several diners compete for.
