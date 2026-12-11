# Functional Specification: U7 `u7-kitchen-extras`

How the kitchen board's extras behave, step by step, and the states they move through. Data shapes are in `entities.md` and decisions in `rules.md`; the two views near the end are derived from them.

U7 implements US7.2, US8.2 and US9.1 from `inception/user-stories/stories.md`, as mapped in `inception/units-generation/unit-of-work-story-map.md`. The board's side of US8.1 (the pulse and the "Waiter" label) is built here too and checked at U7's sign-off.

## Sources

- The Unit: `inception/units-generation/unit-of-work.md` (U7) and `unit-of-work-story-map.md`.
- Stories and acceptance criteria: `inception/user-stories/stories.md`.
- Requirements FR2.2, FR2.3, FR9.1 to FR9.4, FR10.1 to FR10.3, FR12.3, NFR1, NFR3, NFR7, NFR8: `inception/requirements-analysis/requirements.md`.
- Components StaffApp and Calls: `inception/domain-design/components.md`.
- Contracts C12 (Calls API), C13 (live events) and C15 (board mount points): `inception/contract-design/contract-summary.md`.
- The kitchen board mockup (states `board`, `marked`, `muted`) and the interaction spec: `inception/refined-mockups/`.
- The team's answers in `functional-design-questions.md`: [Q1] to [Q7].

## Scope of this Unit

| Part | Where it lives | Stories |
|---|---|---|
| Board-level store (calls, arrivals, chime) | `client/src/kitchen/boardExtras.ts`, started once by the board-top filler | all |
| Mute switch, sound hint, live region | `board-top` mount point | US7.2 |
| Wait chip and ticket colour | additive change to U5's `OrderTicket` [Q1] | US9.1 |
| Arrival outline | additive change to U5's `OrderTicket` [Q1, Q2] | US7.2 |
| Call chips with Done | `board-table` mount point | US8.2 |
| Calling ring | additive change to U5's `TableCard` [Q1] | US8.2 |

The `ticket-header` mount point stays empty: the team put the chip in the ticket's top row [Q1]. Server behaviour is U5's: the Calls API, ending calls at close, and the `order.placed`, `call.opened` and `call.done` events (C12, C13). U7 adds no route, table or event.

## Workflows

### W1. Ticket timers (US9.1)

1. The board ticks its clock every 30 seconds (v1) and passes it to each ticket.
2. For each open ticket, U7 works out the minutes since the order was placed (BR17.1).
3. Under 10 minutes: the ticket is exactly v1's, with "just now" or "<n> min ago" (AC9.1.1, AC9.1.4).
4. From 10 minutes: the time is replaced by "⏳ Waiting long · <n> min" and the ticket turns amber (AC9.1.2).
5. From 20 minutes: "⏰ Late · <n> min" and red (AC9.1.3).
6. A Completed or Cancelled ticket shows no timer and no colour (AC9.1.4).
7. Everything else on the board looks as in v1 (BR20.2, AC9.1.5).

### W2. A new order arrives (US7.2)

1. The board-top filler starts the store when the board opens. Orders already there never reach the store as events, so they get no outline and no chime.
2. A diner places an order; U5 publishes `order.placed` on the staff stream; the board shows the ticket (v1).
3. The store hears `order.placed` for a number it has not seen: it adds a 10-second highlight and plays the chime unless muted or sound is not allowed yet (BR18.1, BR18.3, AC7.2.1). The board's own v1 announcer says "New order #<n> at Table <t>" once (BR18.6).
4. The ticket shows the pulsing outline for 10 seconds, then goes back to v1's "★ New" look (BR18.2). Under reduced motion the outline is still (AC7.2.3).

### W3. Mute and sound (US7.2)

1. The header shows the switch "🔔 Chime on" (BR18.5).
2. The cook turns it to "🔕 Chime muted". The choice is saved on the browser.
3. A new order: outline, no chime (AC7.2.2).
4. The cook reloads the board: it still reads "🔕 Chime muted" (AC7.2.2).
5. With the chime on after a reload, the header shows "Click anywhere to turn the chime on" until the first click or key press (BR18.4). A board reached by signing in chimes at once.

### W4. Calls on the board (US8.1 board side, US8.2)

1. When the board opens, the store reads `GET /api/calls` (BR19.1).
2. A diner taps "Call the waiter"; U5 publishes `call.opened`. Within 2 seconds the table's card shows "🛎 Waiter" with "Done" and a pulsing ring, and the call is announced (BR19.2, BR18.6, BR20.4).
3. The diner also asks for the bill: "🧾 Bill" with its own Done appears after "🛎 Waiter".
4. Staff tap Done on the waiter call: the button is disabled, the request is sent once; on success the chip goes and the diner's "Staff are on the way" goes (U5) (BR19.3, AC8.2.1).
5. The bill chip stays and the card keeps pulsing (AC8.2.2).
6. If Done fails, the chip stays, Done comes back, and a toast says "Couldn't mark the call done. Try again." (BR19.3).
7. The table is closed from the bill: U5 publishes `call.done` with reason `closed` for each open call; the chips go and the card stops pulsing (BR19.4, AC8.2.3).
8. Under reduced motion the ring is still (AC8.2.4).
9. When the stream asks for a reload, the store reads the open calls again; a failed read is tried again after 5 seconds. Call events heard during a read are applied after it (BR19.1).

## State Machines

### Ticket look

```mermaid
stateDiagram-v2
    [*] --> Plain
    Plain --> Arrived: arrives while board is open
    Arrived --> Plain: 10 seconds pass
    Plain --> WaitingLong: 10 minutes old
    WaitingLong --> Late: 20 minutes old
    Plain --> Done: Completed or Cancelled
    WaitingLong --> Done: Completed or Cancelled
    Late --> Done: Completed or Cancelled
```
<!-- Text fallback: a ticket starts Plain (v1's look). One that arrives while the board is open is Arrived for 10 seconds, then Plain. At 10 minutes it becomes WaitingLong (amber, "Waiting long"), at 20 minutes Late (red, "Late"). Completed or Cancelled from any of these is Done, with no timer. -->

### One call chip

| From | Event | To |
|---|---|---|
| (none) | load or `call.opened` | Open |
| Open | Done pressed | Sending |
| Sending | 200 or 404 or `call.done` | Gone |
| Sending | other failure | Open, with toast |
| Open | `call.done` (staff elsewhere, or table closed) | Gone |

### Chime

| From | Event | To |
|---|---|---|
| Not allowed (after reload) | first click or key press | Allowed |
| Allowed (after sign-in) | new arrival, not muted | plays once |
| any | muted | silent; hint hidden |

## Entity Relationships (derived from `entities.md`)

```mermaid
erDiagram
    Order ||--|| WaitView : "described by"
    Order ||--o| ArrivalHighlight : "outlined by"
    TableCall }o--|| BoardCalls : "kept in"
    BoardCalls ||--o{ CallChipView : "shown as"
```
<!-- Text fallback: each open Order has one WaitView and at most one ArrivalHighlight; BoardCalls keeps the open TableCalls and shows each as a CallChipView; ChimeSetting stands alone. -->

## Rules Summary (derived from `rules.md`)

- **Timers (BR17):** whole minutes on the board's 30-second clock; amber "Waiting long" from 10, red "Late" from 20; none on Completed or Cancelled; not announced.
- **New order (BR18):** 10-second outline and one chime only for arrivals while open; still outline under reduced motion; sound after the first click, sign-in counts; mute switch remembered on the browser; one polite announcement.
- **Calls (BR19):** load once, follow events, reload on reconnect; one chip per call, waiter first, each with Done; ring while any call is open; failed Done keeps the chip with a toast; table close clears them.
- **Every part (BR20):** own files plus the chosen ticket and card changes; board otherwise as in v1; keyboard, 44 px, words not colour; within 2 seconds.

## Error and Edge Cases

| Case | What happens | Rule |
|---|---|---|
| Phone clock behind `placedAt` | Wait counts as 0 | BR17.1 |
| Order Completed at 25 minutes | Red goes; no timer | BR17.2 |
| Several orders in the same second | Each outlined; one chime | BR18.1, BR18.3 |
| Orders already on the board at load | No outline, no chime | BR18.1 |
| Orders placed while the connection was lost (delivered by catch-up) | Outlined and chimed once each | BR18.1 |
| The server cannot catch up and sends a reload | No outline or chime for the reloaded orders | BR18.1 |
| A new order | Announced once, by v1's announcer | BR18.6 |
| Browser refuses sound | Outline only | BR18.3 |
| Browser refuses to save the mute | Works for this page only | BR18.5 |
| Done pressed twice | One request | BR19.3 |
| Done on a call another browser already finished | 404 or `call.done`; chip goes | BR19.3 |
| `GET /api/calls` fails | Shown calls kept; read again on reconnect | BR19.1 |
| Signed out | U5's staff shell shows the PIN screen | BR19.1 |

## Testing Notes for Code Generation

- **Unit tests:** wait minutes and level at 0, 9, 10, 19, 20 and 25 minutes, with negative ages and Completed/Cancelled; arrival detection (load, new, repeat, catch-up); one chime per burst and none when muted; mute saved and read back, with storage refused; call store (load, opened, replaced, done staff and closed, reconnect reload).
- **Integration tests:** Done against U5's real route: 200, repeat 200, 404.
- **US8.1, board side:** BR19.2's chip and ring cover the board's part of AC8.1.1 and AC8.1.3; the story's own tests are U5's, and U7's browser tests check the board side again.
- **Browser tests (`e2e/u7-kitchen-extras/`):** in Chromium and WebKit, the sound hint after a reload and its going after a click (the tone itself is not checked); tickets 9, 11 and 21 minutes old with the clock set; a new order outlined then plain after 10 seconds; mute survives a reload; reduced motion (no animation on outline or ring); call from `/table/5`, chip and ring within 2 seconds, Done on one call leaves the other; closing the table clears the chips.
- **Mockup match (`e2e/u7-kitchen-extras/mockup-match.spec.ts`):** kitchen board states `board` and `muted`. Left out and listed: the `marked` state (dish marked unavailable, owned by U8); the chime itself (sound); the "Click anywhere to turn the chime on" hint (not in the mockup).
- **v1 and U5 tests** stay green; any v1 board test the ticket or card change touches is listed under "v1 tests changed" (FR12.3).

## Assumptions & Open Questions

None.
