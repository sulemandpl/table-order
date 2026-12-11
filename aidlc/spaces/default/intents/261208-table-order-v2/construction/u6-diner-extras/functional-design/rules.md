# Business Rules: U6 `u6-diner-extras`

The rules U6's screens follow. Numbering carries on from U5's (BR1 to BR11), so a rule id names one rule across v2: BR12 allergy marks and the warning, BR13 the special on the Menu and in the Cart, BR14 the ready banner, BR15 the Specials screen, BR16 rules for every U6 part. The server rules for specials (launch, portions, ending) are U5's BR6 and are not repeated here.

## Sources

- Requirements FR2.1, FR2.3, FR6.2 to FR6.4, FR7.1 to FR7.5, NFR1, NFR3, NFR8 (`inception/requirements-analysis/requirements.md`).
- The acceptance criteria of US4.2, US4.3, US5.1 to US5.4 and US7.1 (`inception/user-stories/stories.md`), mapped to U6 in `inception/units-generation/unit-of-work-story-map.md`.
- The Unit (`inception/units-generation/unit-of-work.md`), the component catalogue (`inception/domain-design/components.md`) and the contracts C9, C11, C13, C15 (`inception/contract-design/contract-summary.md`).
- The interaction spec and mockups (`inception/refined-mockups/`).
- The team's answers in `functional-design-questions.md`: [Q1] to [Q7].

```yaml
rules:
  # ---------------- BR12 Allergy marks and the warning ----------------
  - id: BR12.1
    statement: A dish is marked when it contains at least one of the phone's allergens, and only then.
    category: calculation
    applies_to: AllergyMarkView, every Menu card and the special card
    trigger: the Menu shows a dish; the phone's allergies or the menu change
    logic: >
      matches = the dish's allergens that are also in the phone's allergies (U5's unsafeAllergens).
      IF matches is empty THEN show nothing, so with no allergies set the Menu is exactly v1's.
      ELSE show the mark (BR12.2).
    violation: a dish wrongly marked or unmarked fails the Unit's mark tests
    source: FR6.2, FR6.4

  - id: BR12.2
    statement: The mark names every match in words, beside a shield icon, never by colour alone.
    category: policy
    applies_to: AllergyMarkView
    trigger: a mark is shown
    logic: >
      text = "Contains " + the matches' names in lower case, sorted alphabetically, joined by ", "
      (for example "Contains eggs, milk"). The 🛡 icon is hidden from screen readers, which read the text.
      The red outline and colours only add to the words. The mark wraps onto a second line when it has to.
    violation: a test reads the mark's text with styles ignored
    source: FR6.2, NFR3 [Q3]

  - id: BR12.3
    statement: The mark shows on every Menu card, special dishes included, and on the special card; the options sheet shows none of its own.
    category: policy
    applies_to: menu-card mount point, SpecialCardView
    trigger: the Menu is shown
    logic: >
      The mark fills U5's menu-card mount point for each card, and the special card shows the same mark for
      its dish. The options sheet has no mount point and its dish's card already shows the mark.
    violation: none at run time
    source: FR6.2, FR7.2 [Q3]

  - id: BR12.4
    statement: At "Place order", a cart holding an unsafe dish shows the warning before anything is sent; adding a dish never does.
    category: validation
    applies_to: cart-add-notice mount point (check(lines, context))
    trigger: check is called by U5's Cart or Menu
    logic: >
      IF context.action is 'add' THEN answer null.
      IF context.action is 'place' THEN take the lines whose dish is on the Menu and not sold out, find each
      line's matches (BR12.1), and keep each unsafe dish once, in cart order. IF none THEN answer null, and
      the order is placed with no warning. ELSE answer the notice: title "This order has something you're
      allergic to", one item per unsafe dish ("<name> contains <names>", names as in BR12.2), confirm
      "Order anyway", cancel "Go back".
    violation: none; the notice is the outcome
    source: FR6.3, FR6.4 [Q4]

  - id: BR12.5
    statement: "Go back" sends nothing and keeps the cart; "Order anyway" places the order as usual.
    category: policy
    applies_to: the warning dialog (U5's CartAddDialog showing U6's notice)
    trigger: the diner answers the warning
    logic: >
      Go back (also Escape): close the dialog, send nothing, keep every cart line, return focus to
      "Place order". Order anyway: place the order exactly as with no warning, same submission key.
    violation: none
    source: FR6.3

  - id: BR12.6
    statement: Marks follow the phone's allergies at once.
    category: policy
    applies_to: AllergyMarkView
    trigger: the diner saves "My allergies"
    logic: IF the allergies change THEN every mark on screen is worked out again (BR12.1) with no reload.
    violation: none
    source: FR6.1, FR6.2

  # ---------------- BR13 The special on the Menu and in the Cart ----------------
  - id: BR13.1
    statement: The special card shows while a special runs, on every open Menu, without a reload.
    category: policy
    applies_to: menu-top mount point, SpecialCardView
    trigger: the Menu loads; special.launched; the Menu's reload after a reconnect
    logic: >
      One owner decides whether the special shows: U5's Menu screen, through U6's hook
      useRunningSpecial(menu) (client/src/specials/useRunningSpecial.ts), called once with the menu the
      screen already holds. The hook answers the running special (dish, runId, endsAt, left, remaining
      seconds) or null: a dish whose special is set, with left above 0 and endsAt after the phone's clock.
      The Menu passes that answer and its add action to the menu-top mount point as
      { tableId, special, onAdd }, and uses the same answer for the "★ Special" pill (BR13.6), so card and
      pill always agree. The card renders only from these props and never reads the menu itself.
      The card shows at the top of the Menu's content: under the sticky category pills, above the first
      category. U5's Menu already reads the menu again on special.launched and special.ended.
    violation: none
    source: FR7.2, NFR1

  - id: BR13.2
    statement: The card counts down in minutes and seconds every second and shows the portions left.
    category: calculation
    applies_to: SpecialCardView
    trigger: every second while the card shows
    logic: >
      remainingSeconds = whole seconds from the phone's clock to endsAt, never below 0.
      countdownText = "m:ss" under an hour, "h:mm:ss" from an hour. The screen-reader label is
      "<m> minutes left" (minutes rounded up) and is not announced each second.
      leftText = "🍽 <left> left". The card also shows the dish's picture, name, description, price and mark.
    violation: none
    source: FR7.2 [Q5]

  - id: BR13.3
    statement: The portions left follow every live change of the same run.
    category: policy
    applies_to: SpecialCardView, RunningSpecialView
    trigger: special.portions_changed { runId, left }
    logic: IF runId is the shown run's THEN set left; IF left is 0 THEN hide (BR13.4). An event for another run is ignored.
    violation: none
    source: FR7.3, NFR1

  - id: BR13.4
    statement: The card and the pill go when the special ends, whichever way it ends.
    category: policy
    applies_to: SpecialCardView
    trigger: remainingSeconds reaches 0; left reaches 0; special.ended for the shown run
    logic: >
      useRunningSpecial answers null on the first of the three to happen, without waiting for the server,
      so the card and the "★ Special" pill go together. Announce the end politely once. IF focus was inside
      the card THEN the Menu moves it to the first category pill. The Menu's own reload then drops the special dish from its category (U5).
    violation: none
    source: FR7.4 [Q5]

  - id: BR13.5
    statement: The card's "+ Add" goes through the same path as any dish's "+ Add".
    category: policy
    applies_to: SpecialCardView, the add action U5's Menu passes to menu-top
    trigger: the diner taps "+ Add" on the card
    logic: >
      Call the Menu's add action with the special dish: a dish with options opens the options sheet; then the
      cart-add-notice gate and the 12-line limit apply, as for any dish. The cart line keeps the dish's
      options and its allergy mark shows on the card.
    violation: as for any dish (line limit notice)
    source: FR7.2 [Q2]

  - id: BR13.6
    statement: While the card shows, a "★ Special" pill leads the sticky category pills and scrolls to the card.
    category: policy
    applies_to: U5's category pill bar
    trigger: the card shows or hides
    logic: >
      IF the card shows THEN the pill bar starts with "★ Special"; tapping it scrolls smoothly to the card
      (at once under reduced motion) and fills the pill while the card is on screen. IF the card hides THEN
      the pill goes too.
    violation: none
    source: FR7.2 [Q2]

  - id: BR13.7
    statement: After a lost connection the card catches up with the Menu.
    category: policy
    applies_to: SpecialCardView
    trigger: the stream reconnects
    logic: U5's Menu reads the menu again on reconnect (stream.reload); the card shows or hides from that answer.
    violation: none
    source: FR7.2, NFR1

  - id: BR13.8
    statement: An order refused for the special shows the server's message and places nothing.
    category: policy
    applies_to: the Cart's Place order (U5)
    trigger: NOT_ENOUGH_PORTIONS or SPECIAL_NOT_RUNNING
    logic: >
      NOT_ENOUGH_PORTIONS: the Cart shows the server's message, which names the dish (for example "Only 2
      Truffle Tagliatelle are left."). SPECIAL_NOT_RUNNING: the server's message does not name the dish, so
      the Cart names it from details.itemId and its own lines: "<name> is no longer available." (the
      server's message if no line matches). Either way it keeps the cart as it was, as for any failed call (the contracts' shared "Failures" convention). Who gets the last portion is the
      server's (U5 BR6), so two diners ordering it at once see one placed and one refused.
    violation: none
    source: FR7.3

  - id: BR13.9
    statement: A cart line of a special that has ended says "No longer available" and is left out of the total.
    category: calculation
    applies_to: the Cart line (U5's file, changed by U6)
    trigger: the line's dish is no longer on the Menu, once the menu has loaded
    logic: >
      Only a menu that loaded counts: while the menu is loading, or after a failed read, the line keeps
      U5's display and nothing reads "No longer available".
      Ordinary dishes never leave the Menu (a sold-out one stays, marked sold out); only a special dish
      leaves it, when its special ends. So IF a cart line's dish is missing from the Menu THEN show
      "No longer available" in place of "Sold out", leave it out of the total and require it to be removed
      before ordering, as v1 does for a sold-out dish. IF the dish is on the Menu and sold out THEN keep
      "Sold out".
    violation: none
    source: FR7.4 [Q2]

  # ---------------- BR14 The ready banner ----------------
  - id: BR14.1
    statement: When one of the table's orders turns Completed, every phone at the table shows "Order #<n> is ready" on whichever diner tab is open.
    category: policy
    applies_to: app-overlay mount point, ReadyBanner
    trigger: order.status_changed with status COMPLETED for this table
    logic: >
      IF the event's tableId is this phone's table THEN push a banner for the order number on top of the
      stack, on Menu, Cart or My orders. The overlay remembers every order number it has announced for
      as long as the page is open; IF the number was already announced (shown, dismissed or expired) THEN
      add nothing, so a stream catch-up that repeats the event never raises a second banner. The banner is a polite status message; focus is not moved.
    violation: none
    source: FR2.1, NFR1 [Q6]

  - id: BR14.2
    statement: A banner goes after 8 seconds or when dismissed, and never covers the bottom tab bar.
    category: policy
    applies_to: ReadyBannerStack
    trigger: 8 seconds pass; the diner taps Dismiss (44 px, keyboard reachable)
    logic: >
      Remove that banner only; the others stay. The stack sits under the header, above the tab's content,
      and leaves the bottom tab bar, the cart summary and "Place order" uncovered.
    violation: none
    source: FR2.1 [Q6]

  - id: BR14.3
    statement: A new banner vibrates the phone once where it can, and never plays a sound.
    category: policy
    applies_to: ReadyBanner
    trigger: a banner is added
    logic: IF the browser can vibrate THEN vibrate once for 200 ms; ELSE do nothing. No sound in any case.
    violation: none
    source: FR2.1 [Q6]

  - id: BR14.4
    statement: Only completions heard while the page is open raise a banner.
    category: policy
    applies_to: ReadyBanner
    trigger: the page opens; the stream catches up after a reconnect
    logic: >
      Opening or reloading the page shows no banner for orders completed before. A completion delivered by
      the stream's catch-up after a reconnect does raise one, once (BR14.1).
    violation: none
    source: FR2.1 [Q6]

  - id: BR14.5
    statement: The banner adds to v1's screens and changes nothing they show.
    category: policy
    applies_to: My orders and every diner tab
    trigger: always
    logic: v1's status chips, progress and announcements stay as they are; My orders still shows the order Completed after the banner goes.
    violation: v1's My orders tests must still pass
    source: FR2.3

  # ---------------- BR15 The Specials screen ----------------
  - id: BR15.1
    statement: The Specials screen is a staff tab behind the sign-in.
    category: authorization
    applies_to: client/src/screens/staff/tabs (C15)
    trigger: the staff tab bar is built
    logic: >
      U6 adds one tab file: label "★ Specials", path /staff/specials, order 2 (right after Kitchen board, order 1; U9 uses 3 and 4). Like every
      staff page it shows the PIN screen until signed in; its calls answer SIGN_IN_REQUIRED without a sign-in
      and send the staff shell to the PIN screen (U5).
    violation: SIGN_IN_REQUIRED
    source: FR7.1 [Q7]

  - id: BR15.2
    statement: The screen lists the special dishes with their facts, the first one picked, 30 minutes and 10 portions filled in.
    category: policy
    applies_to: SpecialLaunchDraft
    trigger: the screen opens with no special running
    logic: >
      Read GET /api/specials. Show each dish as a card (one-choice group) with picture, name, description,
      category, price, preparation time and allergens. Pick the first; minutes = 30, portions = 10.
      The button reads "★ Launch <name>" for the picked dish.
    violation: a failed read shows its message and "Try again"
    source: FR7.1 [Q7]

  - id: BR15.3
    statement: Time must be 5 to 120 minutes and portions 1 to 99, checked before anything is sent.
    category: validation
    applies_to: SpecialLaunchDraft
    trigger: Launch is pressed; a field changes after an error showed
    logic: >
      IF minutes is not a whole number from 5 to 120 THEN show "The time must be 5 to 120 minutes." under
      the field. IF portions is not a whole number from 1 to 99 THEN show "The portions must be 1 to 99."
      under the field. IF any error shows THEN send nothing and move focus to the first field in error.
      The server checks again; a VALIDATION_FAILED answer shows its range under the field it names.
    violation: nothing is launched
    source: FR7.1 [Q7]

  - id: BR15.4
    statement: Launch sends once; a launch refused because another special runs names the running one.
    category: policy
    applies_to: SpecialLaunchDraft
    trigger: Launch with no field error
    logic: >
      Disable the button while sending, so a double tap sends one launch. Send POST /api/specials/run.
      201: show the running view (BR15.5). 409 SPECIAL_ALREADY_RUNNING: show "<running name> is already
      running" with "Only one special runs at a time. <picked name> was not launched." and the running view
      of the running special. Any other failure: show its message and keep the draft as it was.
    violation: none
    source: FR7.1, FR7.5, NFR8

  - id: BR15.5
    statement: While a special runs, the screen shows its time left, portions left and how many were ordered, live.
    category: calculation
    applies_to: RunningSpecialView
    trigger: the screen opens with a special running; a launch succeeds; special.* events on the staff stream
    logic: >
      Show "★ Running now · on every Menu", the dish, "Time left" (as BR13.2, ticking every second),
      "<left>" over "Portions left of <portions>", and "<portions - left>" over "Ordered".
      special.portions_changed updates left (BR13.3); special.ended for the run, or time left reaching 0,
      returns the screen to choosing (BR15.2). special.launched from another browser shows that run.
      A reconnect reads GET /api/specials again.
    violation: none
    source: FR7.1, FR7.2, NFR1

  - id: BR15.6
    statement: Staff can end the running special early, after one confirmation.
    category: policy
    applies_to: RunningSpecialView
    trigger: "End special now"
    logic: >
      Ask "End <name> now? It leaves every Menu at once." with "End it" and "Keep running" (Keep running
      first in focus; Escape is Keep running). End it: disable it while sending, send DELETE
      /api/specials/run. 200 or 409 SPECIAL_NOT_RUNNING: the special has ended; go back to choosing. Any
      other failure: show its message and keep the running view. Every Menu drops it through
      special.ended (BR13.4) and Cart lines holding it follow BR13.9.
    violation: none
    source: FR7.4 [Q1]

  - id: BR15.7
    statement: Failed calls on the Specials screen leave it as it was.
    category: policy
    applies_to: Specials screen
    trigger: any failed request other than those named in BR15.3 to BR15.6
    logic: Show the error's message in a notice and change nothing; the screen never retries on its own (the contracts' shared "Failures" convention).
    violation: none
    source: NFR8

  # ---------------- BR16 Every U6 part ----------------
  - id: BR16.1
    statement: U6 changes only its own files, plus the three changes to U5's Menu and Cart line the team chose.
    category: constraint
    applies_to: the whole Unit
    trigger: always
    logic: >
      U6's diner parts are files in U5's mount-point folders (menu-top, menu-card, cart-add-notice,
      app-overlay) and its staff screen one file in the staff tabs folder. The only edits to U5 files are:
      the Menu calls useRunningSpecial and passes { special, onAdd } to menu-top and shows the "★ Special"
      pill (BR13.1, BR13.5, BR13.6), and the Cart says "No longer available" for an ended special's line and
      names the dish when the server answers SPECIAL_NOT_RUNNING (BR13.8, BR13.9). No v1 file, route or test changes.
      All three are listed in U6's code-summary.md.
    violation: a review finding
    source: FR2.3, FR6.4 [Q2]

  - id: BR16.2
    statement: Every U6 control is keyboard-reachable with a 44 px touch area, nothing relies on colour alone, and motion stops under reduced motion.
    category: policy
    applies_to: marks, warning, special card and pill, banners, Specials screen
    trigger: always
    logic: >
      The special card is a region labelled "Chef's special"; banners are status messages; the dialogs are
      alertdialogs with focus on the safe choice; the countdown, mark and banner carry words. Under reduced
      motion the banner and card appear without sliding or fading and the pill scroll jumps.
    violation: the Build and Test keyboard and accessibility checks
    source: NFR3

  - id: BR16.3
    statement: Every live change U6 shows reaches the screen within 2 seconds of the event.
    category: policy
    applies_to: special card, banners, Specials screen
    trigger: special.*, order.status_changed
    logic: Each part acts on the event as soon as U5's live client delivers it, with no polling or batching.
    violation: the Unit's live browser tests time it
    source: NFR1
```

## Rules Summary

| Rule | Says | Source |
|---|---|---|
| BR12.1 | Mark a dish only when it holds one of the phone's allergens | FR6.2, FR6.4 |
| BR12.2 | "🛡 Contains eggs, milk": words, lower case, alphabetical | FR6.2, NFR3 |
| BR12.3 | Marks on Menu cards and the special card, not the options sheet | FR6.2, FR7.2 |
| BR12.4 | Warning only at "Place order", each unsafe dish once | FR6.3, FR6.4 |
| BR12.5 | "Go back" sends nothing; "Order anyway" places | FR6.3 |
| BR12.6 | Marks follow saved allergies at once | FR6.1, FR6.2 |
| BR13.1 | Special card on every open Menu while it runs | FR7.2, NFR1 |
| BR13.2 | Countdown m:ss every second; "🍽 n left" | FR7.2 |
| BR13.3 | Portions left from the same run's events | FR7.3, NFR1 |
| BR13.4 | Card and pill go at 0:00, 0 left or the end event | FR7.4 |
| BR13.5 | Card "+ Add" uses the Menu's add path | FR7.2 |
| BR13.6 | "★ Special" pill leads the pills and scrolls to the card | FR7.2 |
| BR13.7 | Reconnect catches up through the Menu's reload | FR7.2, NFR1 |
| BR13.8 | A refused special order shows the server's message | FR7.3 |
| BR13.9 | Ended special in the Cart: "No longer available", not in total | FR7.4 |
| BR14.1 | "Order #n is ready" on every phone at the table, any tab | FR2.1, NFR1 |
| BR14.2 | 8 seconds or Dismiss; tab bar never covered | FR2.1 |
| BR14.3 | One 200 ms vibration where possible; no sound | FR2.1 |
| BR14.4 | Only completions heard while open raise a banner | FR2.1 |
| BR14.5 | v1's screens unchanged | FR2.3 |
| BR15.1 | "★ Specials" staff tab behind the sign-in | FR7.1 |
| BR15.2 | Dish cards; first picked; 30 min and 10 portions | FR7.1 |
| BR15.3 | 5 to 120 minutes and 1 to 99 portions, checked first | FR7.1 |
| BR15.4 | One launch per press; "already running" names it | FR7.1, FR7.5, NFR8 |
| BR15.5 | Time left, portions left of N, ordered, live | FR7.1, FR7.2, NFR1 |
| BR15.6 | "End special now" after one confirmation | FR7.4 |
| BR15.7 | Failed calls change nothing | NFR8 |
| BR16.1 | Own files plus three chosen U5 changes | FR2.3, FR6.4 |
| BR16.2 | Keyboard, 44 px, words not colour, reduced motion | NFR3 |
| BR16.3 | Live changes on screen within 2 seconds | NFR1 |

## Assumptions & Open Questions

None.
