# Functional Design: Questions for U7 `u7-kitchen-extras`

U7 adds the kitchen board's extras on top of U5: ticket timers that turn amber and red, the new-order highlight and chime with its mute switch, and the call chips with Done. Its stories are US7.2, US8.2 and US9.1; the board's side of US8.1 (the pulse and the "Waiter" label) is also checked at U7's sign-off, as the team decided at U5's Functional Design (Q1). U7 adds no server part: the Calls API, the live events and the board's mount points are U5's (C12, C13, C15).

Already settled, and not asked again: the 10 and 20 minute limits, the 30-second update and the words "Waiting long" and "Late" (FR10, AC9.1.2, AC9.1.3); the 10-second highlight, the chime and a mute remembered on the browser (FR2.2); one chip per call type with its own Done, and calls ending when the table closes (FR9.2, FR9.3, C12); reduced motion (FR9.4, AC7.2.3); the kitchen board otherwise keeps v1's look (FR10.3, FR12.3); the mount points U7 fills (`ticket-header`, `board-table`, `board-top`, C15).

This stage may ask up to 2 questions for this Unit, and only for a gap the earlier answers leave open. It found two.

## Q1. [Architect] The approved board mockup changes parts of the ticket and table card that U5's mount points cannot reach. How does U7 build them?

U5's mount points put U7's parts in a row of their own: `ticket-header` under each ticket's top row, `board-table` under each table card's heading. The approved mockup goes further:
- the wait chip ("⏳ Waiting long · 11 min", "⏰ Late · 21 min") sits in the ticket's top row in place of v1's "11 min ago", and the whole ticket turns amber or red;
- a calling table's whole card has a pulsing ring.
The ticket and the card are v1 files that U5 already changed. FR12.3 allows the board to change for timers and call pulses, with every changed v1 test listed under "v1 tests changed".

A. U7 makes small, additive changes to the ticket and the table card: from 10 minutes, the top row shows U7's wait chip in place of v1's "… min ago" and the ticket takes an amber or red style; under 10 minutes and on Completed or Cancelled tickets, the ticket is exactly v1's. A calling table's card takes the pulse ring (a still ring under reduced motion). The changes are listed in `code-summary.md`, and any v1 board test they touch under "v1 tests changed". None of the Units built alongside U7 (U6, U8, U9) edits these two files: U8 uses only the `ticket-line` mount point. (Recommended)
B. U7 changes no v1 or U5 file. The wait chip shows in its own row under the top row, coloured with its words, and v1's "… min ago" stays. The ticket itself keeps v1's colours. The calling table shows its pulsing chips under the card's heading, with no ring around the card. The mockup-match check leaves out the ticket colour, the chip position and the card ring, and lists them.
X. Other (please specify)

[Answer]: A

## Q2. [Product] v1's "★ New" lasts while an order is Pending. FR2.2 asks for a 10-second highlight. How do the two fit?

v1's board shows "★ New" with a soft background on every Pending ticket until it moves to Preparing, which can be many minutes. FR2.2 asks for a highlight lasting 10 seconds when the order arrives, with a short chime, and FR2.3 says nothing v1 shows may change because of the alerts.

A. Keep v1's "★ New" exactly as it is. U7 adds its own 10-second highlight on top, only for an order that arrives while the board is open: a bright outline around the ticket that pulses for 10 seconds (a still outline under reduced motion), plus the chime unless muted. Orders already on the board when it loads get no highlight and no chime. (Recommended)
B. Make v1's "★ New" and its background last only 10 seconds after the order arrives, then show the ticket plain while it stays Pending. This changes v1's board, and its "New" tests are listed under "v1 tests changed".
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

The design also takes these choices. Accept them as a list, or turn them into questions.

- **Wait time** (FR10.1, FR10.2): minutes since the order was placed, rounded down and never below 0, worked out again every 30 seconds by U7's own clock. Under 10 minutes the ticket keeps v1's "just now" or "<n> min ago". From 10 minutes it shows "⏳ Waiting long · <n> min" in amber; from 20, "⏰ Late · <n> min" in red. Completed and Cancelled tickets show no timer.
- **Chime** (FR2.2): a short two-note tone made by the browser itself (no sound file), played once per new order unless muted. Browsers play sound only after someone has clicked or typed on the page; signing in on the PIN screen counts, so a board opened by signing in chimes. A board reopened by a reload stays silent until the first click anywhere on it, and shows "Click anywhere to turn the chime on" under the switch until then.
- **Mute switch** (FR2.2, AC7.2.2): "🔔 Chime on" or "🔕 Chime muted" in the board header, a switch reachable by keyboard. The choice is kept on that browser (`table-order:chime-muted`) and survives a reload.
- **Call chips** (FR9.2, AC8.1.1, AC8.1.3, AC8.2.1 to AC8.2.4): the board loads every open call once (`GET /api/calls`) and then follows `call.opened` and `call.done`. A calling table shows one chip per open call, "🛎 Waiter" then "🧾 Bill", each with "Done". Done is sent once and disabled while sending; repeating it is safe. If it fails, the chip stays and a toast says "Couldn't mark the call done. Try again." A table that is closed loses its chips through the `call.done` events the close sends. After a lost connection, the board reads the open calls again.
- **Screen readers** (NFR3): a new order and a new call are announced politely once ("New order #18 at Table 5", "Table 7 is calling the waiter"); timers are not announced as they change.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B

## Follow-up questions (from the assumptions)

## Q3. [Product] How should the wait time show on a ticket?

A. Minutes since the order was placed, rounded down and never below 0, worked out again every 30 seconds. Under 10 minutes the ticket keeps v1's "just now" or "<n> min ago". From 10 minutes it shows "⏳ Waiting long · <n> min" in amber, and from 20 minutes "⏰ Late · <n> min" in red. Completed and Cancelled tickets show no timer. (Recommended)
B. Show a running "mm:ss" clock on every open ticket, updated every second, with the same amber and red limits.
X. Other (please specify)

[Answer]: A

## Q4. [Architect] How should the chime work, given that browsers only play sound after someone has clicked or typed on the page?

A. A short two-note tone made by the browser itself, with no sound file, played once per new order unless muted. Signing in on the PIN screen counts as a click, so a board opened by signing in chimes straight away. A board reopened by a reload stays silent until the first click anywhere on it, and shows "Click anywhere to turn the chime on" under the switch until then. (Recommended)
B. Use a bundled sound file, and show a "Turn on sound" button the cook must press each time the board opens.
X. Other (please specify)

[Answer]: A

## Q5. [Product] Where does the mute switch go, and how long is it remembered?

A. A switch in the board header reading "🔔 Chime on" or "🔕 Chime muted", reachable by keyboard. The choice is kept on that browser (`table-order:chime-muted`) and survives a reload. (Recommended)
B. The same switch, but the choice is kept on the server for every staff browser.
X. Other (please specify)

[Answer]: A

## Q6. [Architect] How do the call chips load, and what happens when Done fails?

A. The board loads every open call once (`GET /api/calls`) and then follows `call.opened` and `call.done`. A calling table shows one chip per open call, "🛎 Waiter" then "🧾 Bill", each with its own "Done". Done is sent once and disabled while sending, and pressing it again is safe. If it fails, the chip stays and a toast says "Couldn't mark the call done. Try again." Closing a table removes its chips through the `call.done` events the close sends. After a lost connection, the board reads the open calls again. (Recommended)
B. The same, but Done hides the chip at once and brings it back if the request fails.
X. Other (please specify)

[Answer]: A

## Q7. [Product] What should screen readers announce?

A. Announce a new order and a new call once each, politely ("New order #18 at Table 5", "Table 7 is calling the waiter"). Timers are not announced as they change. (Recommended)
B. Also announce each ticket that turns "Waiting long" or "Late".
X. Other (please specify)

[Answer]: A
