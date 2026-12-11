# Business Rules: U7 `u7-kitchen-extras`

The rules the kitchen board's extras follow. Numbering carries on after U6 (BR12 to BR16): BR17 ticket timers, BR18 the new-order highlight and chime, BR19 call chips, BR20 rules for every U7 part. The server rules for calls (one open call per type, Done, ending at close) are U5's and are not repeated here.

## Sources

- Requirements FR2.2, FR2.3, FR9.2 to FR9.4, FR10.1 to FR10.3, FR12.3, NFR1, NFR3, NFR7 (`inception/requirements-analysis/requirements.md`).
- The acceptance criteria of US7.2, US8.2 and US9.1 (`inception/user-stories/stories.md`), mapped to U7 in `inception/units-generation/unit-of-work-story-map.md`.
- The Unit (`inception/units-generation/unit-of-work.md`), the components (`inception/domain-design/components.md`) and the contracts C12, C13, C15 (`inception/contract-design/contract-summary.md`).
- The kitchen board mockup and the interaction spec (`inception/refined-mockups/`).
- The team's answers in `functional-design-questions.md`: [Q1] to [Q7].

```yaml
rules:
  # ---------------- BR17 Ticket timers ----------------
  - id: BR17.1
    statement: An open ticket's wait is the whole minutes since its order was placed, worked out on the board's 30-second clock.
    category: calculation
    applies_to: WaitView
    trigger: the board's clock ticks (every 30 seconds, as in v1); the board loads; an order changes
    logic: >
      minutes = floor((board clock - placedAt) / 60 seconds), never below 0 (NFR7). U7 uses the clock the
      board already passes to each ticket, so no second timer runs. An unreadable placedAt counts as 0.
    violation: none
    source: FR10.1, NFR7 [Q3]

  - id: BR17.2
    statement: From 10 minutes a ticket is amber with "Waiting long", from 20 minutes red with "Late"; below 10, and once Completed or Cancelled, it has no timer colour.
    category: calculation
    applies_to: WaitView, the ticket (U5's OrderTicket, changed by U7)
    trigger: BR17.1 gives new minutes
    logic: >
      IF status is COMPLETED or CANCELLED THEN level none and no time shown (as v1).
      ELSE IF minutes >= 20 THEN level late, text "⏰ Late · <n> min".
      ELSE IF minutes >= 10 THEN level long, text "⏳ Waiting long · <n> min".
      ELSE level none, text v1's "just now" or "<n> min ago".
      At long or late, the chip takes the place of v1's time in the ticket's top row and the ticket takes the
      amber or red style; at none the ticket is exactly v1's. The words carry the meaning without colour.
    violation: a ticket 9, 11 and 21 minutes old fails the timer tests unless it shows none, amber and red
    source: FR10.2, NFR3 [Q1, Q3]

  - id: BR17.3
    statement: Timers are never announced as they change.
    category: policy
    applies_to: WaitView
    trigger: a ticket changes level
    logic: The chip is plain text in the ticket, not a live region.
    violation: none
    source: NFR3 [Q7]

  # ---------------- BR18 New-order highlight and chime ----------------
  - id: BR18.1
    statement: An order that arrives while the board is open gets a 10-second outline and one chime; orders already there when the board loads get neither.
    category: policy
    applies_to: ArrivalHighlight
    trigger: order.placed on the staff stream
    logic: >
      The store counts arrivals from the live events it hears itself, with no baseline from the board's
      load: an order.placed event is only sent for an order placed after the stream opened, and the first
      connection replays nothing, so orders already there when the board loads never reach the store as
      events. IF the store hears order.placed for a number it has not seen THEN add an ArrivalHighlight
      until now + 10 seconds and play the chime (BR18.3). An event that arrives while the board is still
      loading counts the same way; the outline shows once the ticket is on screen, for what is left of the
      10 seconds. Orders placed while the connection was lost reach the store through the stream's
      catch-up after the reconnect; they were placed while the board was open, so each counts once.
      A stream.reload (the server could not catch up) adds no arrivals: orders in the reloaded board are
      treated as already there. The new-order announcement stays v1's (BR18.6).
      After 10 seconds the outline goes. v1's "★ New" chip and soft background stay as they are while the
      order is Pending.
    violation: none
    source: FR2.2, FR2.3 [Q2]

  - id: BR18.2
    statement: The outline pulses, except under reduced motion, where it is still.
    category: policy
    applies_to: the ticket (U5's OrderTicket, changed by U7)
    trigger: an ArrivalHighlight is shown
    logic: The ticket takes an "arrived" style: a bright outline with a pulse; under prefers-reduced-motion the same outline without animation.
    violation: none
    source: FR2.2, NFR3

  - id: BR18.3
    statement: The chime is a short two-note tone, played once per arrival unless muted or not yet allowed.
    category: policy
    applies_to: ChimeSetting
    trigger: BR18.1
    logic: >
      IF muted THEN play nothing. ELSE IF the browser does not yet allow sound THEN play nothing.
      ELSE play a two-note tone made by the browser (Web Audio), under one second, with no sound file.
      Several arrivals in the same second play one chime.
    violation: a browser that refuses to play is ignored; the outline still shows
    source: FR2.2 [Q4]

  - id: BR18.4
    statement: Sound is allowed after the first click or key press on the page; signing in counts.
    category: policy
    applies_to: ChimeSetting
    trigger: the board opens; a click or key press
    logic: >
      The store makes one Web Audio context when the board opens and asks it to resume. IF it is running
      THEN sound is allowed: this is the case on a board reached by signing in, because the PIN screen's
      key presses and click happened on the same page. ELSE (a reload, or a browser that blocks it) the
      context waits, and the first click or key press anywhere on the page resumes it. A board reopened by a reload starts
      not allowed and shows "Click anywhere to turn the chime on" under the switch until the first click or
      key press anywhere, then hides it. While muted the hint is not shown.
    violation: none
    source: FR2.2 [Q4]

  - id: BR18.5
    statement: The mute switch is in the board header and is remembered on that browser.
    category: policy
    applies_to: ChimeSetting, board-top mount point
    trigger: the switch is toggled
    logic: >
      A switch with the accessible name "Mute the new-order chime", reading "🔔 Chime on" or "🔕 Chime
      muted". Toggling saves table-order:chime-muted ("1" muted, removed when on) and applies at once.
      A reload reads it back. If the browser refuses to save, the switch still works for this page.
    violation: none
    source: FR2.2 [Q5]

  - id: BR18.6
    statement: A new order and a new call are each announced once, politely, with no order announced twice.
    category: policy
    applies_to: v1's board announcer for orders; one polite live region in the board header for calls
    trigger: a new order; a call that opens while the board is open
    logic: >
      New orders keep v1's announcement, "New order #<n> at Table <t>", from the board's own announcer
      (FR2.3); U7 announces no orders. U7's region announces only calls: "Table <t> is calling the waiter"
      or "Table <t> is asking for the bill". Focus never moves.
    violation: none
    source: NFR3 [Q7]

  # ---------------- BR19 Call chips ----------------
  - id: BR19.1
    statement: The board loads every open call once and keeps them in step from the live events.
    category: policy
    applies_to: BoardCalls
    trigger: the board opens; call.opened; call.done; the stream reconnects (stream.reload)
    logic: >
      Read GET /api/calls when the board opens and again on every stream.reload. Call events heard while a
      read is in flight are kept and applied, in order, after the read lands, so a call.done is never undone
      by an older read. call.opened adds or replaces the call of that table and type; call.done removes it,
      whether reason is staff or closed. A call with doneAt set is never shown. A failed read keeps what is
      shown, shows nothing new, and tries again after 5 seconds until it succeeds or the board closes.
    violation: SIGN_IN_REQUIRED sends the staff shell to the PIN screen (U5)
    source: FR9.2, FR9.3, NFR1 [Q6]

  - id: BR19.2
    statement: A calling table shows one chip per open call, waiter first, each with its own Done, and its card pulses.
    category: policy
    applies_to: CallChipView, board-table mount point, the table card (U5's TableCard, changed by U7)
    trigger: BoardCalls changes
    logic: >
      Under the card's heading, show "🛎 Waiter" then "🧾 Bill" for the open ones, each with a "Done" button
      named "Done: waiter call at Table <n>" or "Done: bill request at Table <n>" (44 px).
      IF the table has at least one open call THEN the card takes the pulsing ring; under reduced motion a
      still ring. IF it has none THEN the card is as before.
    violation: none
    source: FR9.1, FR9.2, FR9.4 [Q1]

  - id: BR19.3
    statement: Done ends one call, is sent once, and leaves the other call as it is.
    category: policy
    applies_to: CallChipView
    trigger: Done is pressed
    logic: >
      Disable that Done and send POST /api/calls/{callId}/done once. 200: remove the chip (the call.done
      event may arrive first; either removes it once). 404: the call is gone; remove the chip. Other
      failure: keep the chip, enable Done, and show the toast "Couldn't mark the call done. Try again."
      The other call of the table keeps its chip and the card keeps pulsing while any call is open.
    violation: none
    source: FR9.2, NFR8 [Q6]

  - id: BR19.4
    statement: Closing a table clears its calls on the board.
    category: policy
    applies_to: BoardCalls
    trigger: call.done with reason closed (sent by U5 for each call when the table closes)
    logic: Remove each call as in BR19.1; with no calls left the card stops pulsing.
    violation: none
    source: FR9.3

  # ---------------- BR20 Every U7 part ----------------
  - id: BR20.1
    statement: U7 changes only its own files, plus the additive changes to the ticket and table card the team chose.
    category: constraint
    applies_to: the whole Unit
    trigger: always
    logic: >
      U7's parts are: one board-level store (client/src/kitchen/boardExtras.ts) that the board-top filler
      starts once and stops when the board closes, so the board opens one extra subscription however many
      tables it shows; the board-top filler (mute switch, hint, live region); the board-table filler (call
      chips). The ticket-header mount point is left empty, because the chip sits in the top row [Q1].
      The only edits to U5 files are: OrderTicket shows U7's chip in place of the time at long or late and
      takes the long, late and arrived styles; TableCard takes the calling ring. Both read the store.
      None of U6, U8 or U9 is planned to edit these two files (U8 uses the ticket-line mount point); this is
      checked again when the parallel Bolts merge. U7's code-summary.md lists the exact changed lines of both
      files, and every v1 board test they touch under "v1 tests changed" (FR12.3).
    violation: a review finding
    source: FR2.3, FR10.3, FR12.3 [Q1]

  - id: BR20.2
    statement: Apart from timers, call chips and the arrival outline, the board looks as in v1.
    category: policy
    applies_to: the kitchen board
    trigger: always
    logic: >
      Under 10 minutes with no call and no arrival, a ticket and its card render exactly as before U7.
      v1's "★ New", status chips, moves, totals and "Open bill" are unchanged.
    violation: the v1 board mockup-match check
    source: FR10.3, FR12.3

  - id: BR20.3
    statement: Every U7 control is keyboard-reachable with a 44 px touch area, nothing relies on colour alone, and motion stops under reduced motion.
    category: policy
    applies_to: mute switch, Done buttons, ring, outline
    trigger: always
    logic: The switch and each Done are real buttons or inputs; the chip and call labels carry words; the ring and outline do not animate under reduced motion.
    violation: the Build and Test keyboard and accessibility checks
    source: NFR3

  - id: BR20.4
    statement: A call or a new order shows on the board within 2 seconds of the event.
    category: policy
    applies_to: board-level store
    trigger: call.opened, call.done, order.placed
    logic: The store applies each event as soon as U5's live client delivers it, with no polling.
    violation: the Unit's live browser tests time it
    source: NFR1
```

## Rules Summary

| Rule | Says | Source |
|---|---|---|
| BR17.1 | Whole minutes since placed, on the board's 30 s clock | FR10.1, NFR7 |
| BR17.2 | 10 min amber "Waiting long", 20 min red "Late"; none when done | FR10.2, NFR3 |
| BR17.3 | Timers not announced | NFR3 |
| BR18.1 | 10 s outline and chime only for arrivals while open | FR2.2, FR2.3 |
| BR18.2 | Outline pulses; still under reduced motion | FR2.2, NFR3 |
| BR18.3 | Two-note tone, once per arrival, unless muted | FR2.2 |
| BR18.4 | Sound allowed after first click; sign-in counts | FR2.2 |
| BR18.5 | Mute switch in the header, remembered on the browser | FR2.2 |
| BR18.6 | Orders keep v1's announcement; U7 announces calls | NFR3, FR2.3 |
| BR19.1 | Load open calls, follow events, read again on reload, retry a failed read | FR9.2, FR9.3, NFR1 |
| BR19.2 | One chip per call with Done; card pulses | FR9.1, FR9.2, FR9.4 |
| BR19.3 | Done sent once; failure keeps the chip with a toast | FR9.2, NFR8 |
| BR19.4 | Closing a table clears its calls | FR9.3 |
| BR20.1 | Own files plus the chosen ticket and card changes | FR2.3, FR10.3, FR12.3 |
| BR20.2 | Board otherwise as in v1 | FR10.3, FR12.3 |
| BR20.3 | Keyboard, 44 px, words not colour, reduced motion | NFR3 |
| BR20.4 | Events on the board within 2 seconds | NFR1 |

## Assumptions & Open Questions

None.
