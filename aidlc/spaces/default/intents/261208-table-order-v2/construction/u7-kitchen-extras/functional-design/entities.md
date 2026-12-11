# Entities: U7 `u7-kitchen-extras`

U7 stores nothing new on the server. It reads U5's orders and calls and keeps a few view states in the kitchen board's browser, plus one value saved on that browser (the mute). The orders, calls and events are U5's (C3, C12, C13); this file names only what U7 works out and shows.

## Sources

- The Unit and its stories US7.2, US8.2 and US9.1: `inception/units-generation/unit-of-work.md`, `inception/units-generation/unit-of-work-story-map.md`, `inception/user-stories/stories.md`.
- Requirements FR2.2, FR2.3, FR9.2 to FR9.4, FR10.1 to FR10.3, FR12.3, NFR1, NFR3, NFR7: `inception/requirements-analysis/requirements.md`.
- Components StaffApp and Calls: `inception/domain-design/components.md`.
- Contracts C12 (Calls API), C13 (live events) and C15 (board mount points): `inception/contract-design/contract-summary.md`.
- The team's answers in `functional-design-questions.md`: [Q1] to [Q7].

```yaml
reads:
  - { name: Order, owner: U5 Orders, used_for: "placedAt and status for the wait time; number and tableId for the new-order alert" }
  - { name: TableCall, owner: U5 Calls, used_for: "the open calls of each table (C12)" }

entities:
  - name: WaitView
    owner: StaffApp (U7)
    description: How long one open ticket has waited, and how it looks.
    attributes:
      - { name: orderNumber, type: integer, required: true }
      - { name: minutes, type: integer, required: true, min: 0, description: "whole minutes from placedAt to the board's clock, rounded down, never below 0 (NFR7)" }
      - { name: level, type: enum, required: true, values: [none, long, late], description: "none under 10 minutes and for Completed or Cancelled tickets; long from 10; late from 20" }
      - { name: text, type: text, required: true, description: "level none: v1's \"just now\" or \"<n> min ago\"; long: \"⏳ Waiting long · <n> min\"; late: \"⏰ Late · <n> min\"" }
    relationships:
      - { to: Order, cardinality: "one to one", direction: "describes one open order" }

  - name: ArrivalHighlight
    owner: StaffApp (U7)
    description: The 10-second outline on a ticket that arrived while the board was open.
    attributes:
      - { name: orderNumber, type: integer, required: true }
      - { name: tableId, type: integer, required: true }
      - { name: until, type: timestamp, required: true, description: "arrival on the board's clock plus 10 seconds" }
    relationships:
      - { to: Order, cardinality: "zero or one per order", direction: "highlights one order" }

  - name: ChimeSetting
    owner: StaffApp (U7)
    description: Whether the new-order chime plays, and whether the browser lets it.
    attributes:
      - { name: muted, type: boolean, required: true, default: false, description: "saved on the browser under table-order:chime-muted" }
      - { name: unlocked, type: boolean, required: true, description: "true once someone has clicked or typed on the page (signing in counts)" }
    relationships: []

  - name: BoardCalls
    owner: StaffApp (U7)
    description: The open calls of every table, as the board shows them.
    attributes:
      - { name: calls, type: list, required: true, description: "TableCall with doneAt null; at most one waiter and one bill per table" }
      - { name: sending, type: list, required: true, description: "callIds whose Done is being sent" }
    relationships:
      - { to: TableCall, cardinality: "zero to many", direction: "reads" }

  - name: CallChipView
    owner: StaffApp (U7)
    description: One open call as a chip on its table's card.
    attributes:
      - { name: callId, type: text, required: true }
      - { name: type, type: enum, required: true, values: [waiter, bill] }
      - { name: label, type: text, required: true, description: "\"🛎 Waiter\" or \"🧾 Bill\"" }
      - { name: doneLabel, type: text, required: true, description: "accessible name \"Done: waiter call at Table <n>\" or \"Done: bill request at Table <n>\"" }
      - { name: sending, type: boolean, required: true }
    relationships:
      - { to: BoardCalls, cardinality: "many to one", direction: "part of" }
```

## Summary

| Entity | Lives | Holds |
|---|---|---|
| WaitView | Board, per open ticket | Minutes waited, level, words |
| ArrivalHighlight | Board, for 10 seconds | Which ticket to outline |
| ChimeSetting | Board browser (mute saved) | Muted, sound allowed |
| BoardCalls | Board | Every open call, which Done is sending |
| CallChipView | Board, per open call | Label and Done button |

## Where the data is kept

Nothing new on the server or in the database. The mute is the only saved value, kept in the browser's local storage under `table-order:chime-muted` ("1" when muted). Everything else is worked out from U5's orders and calls each time the board shows them.

## Assumptions & Open Questions

None.
