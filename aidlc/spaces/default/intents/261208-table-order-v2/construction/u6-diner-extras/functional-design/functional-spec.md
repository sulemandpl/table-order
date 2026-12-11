# Functional Specification: U6 `u6-diner-extras`

How U6's parts behave, step by step, and the states they move through. The data shapes are in `entities.md` and the decisions in `rules.md`; the two views near the end are derived from them.

U6 implements US4.2, US4.3, US5.1, US5.2, US5.3, US5.4 and US7.1 from `inception/user-stories/stories.md`, as mapped in `inception/units-generation/unit-of-work-story-map.md`.

## Sources

- The Unit: `inception/units-generation/unit-of-work.md` (U6) and `unit-of-work-story-map.md`.
- The stories and their acceptance criteria: `inception/user-stories/stories.md`.
- Requirements FR2.1, FR2.3, FR6.2 to FR6.4, FR7.1 to FR7.5, NFR1, NFR3, NFR8: `inception/requirements-analysis/requirements.md`.
- Components DinerApp, StaffApp and Specials: `inception/domain-design/components.md`.
- Contracts C9 (menu fields), C11 (Specials API), C13 (live events) and C15 (mount points, staff tabs, allergy store): `inception/contract-design/contract-summary.md`.
- The interaction spec, mockups and the words they must show: `inception/refined-mockups/`.
- The team's answers in `functional-design-questions.md`: [Q1] to [Q7].

## Scope of this Unit

| Part | Where it lives | Stories |
|---|---|---|
| Allergy mark | `menu-card` mount point; also drawn by the special card | US4.2 |
| Unsafe-dish warning | `cart-add-notice` mount point (its `check`) | US4.3 |
| Special card and "★ Special" pill | `menu-top` mount point, fed by U6's `useRunningSpecial` hook that U5's Menu calls once; one additive change to U5's Menu screen [Q2] | US5.2 to US5.4 |
| "No longer available" Cart line | one additive change to U5's Cart line [Q2] | US5.4 |
| Ready banner | `app-overlay` mount point | US7.1 |
| Specials screen | one file in the staff tabs folder | US5.1, and the staff side of US5.3, US5.4 |

Server behaviour the stories rely on is U5's and already built: the menu's `special` field (C9), the Specials routes (C11), taking portions in the place-order transaction and refusing too many or too late, the 1-second end check, and the `special.*` events (C13, U5 BR6). U6 adds no route, table or event.

## Workflows

### W1. Allergy marks on the Menu (US4.2)

1. The Menu renders each dish card; U5's `menu-card` mount point passes `{ tableId, item }` to U6's mark.
2. The mark reads the phone's allergies through `useAllergies()` and works out the matches (BR12.1).
3. No matches: it renders nothing, so the card is exactly U5's (AC4.2.3).
4. Matches: it renders "🛡 Contains <names>" with the names in lower case and alphabetical order (BR12.2), for example "Contains eggs, milk" (AC4.2.1, AC4.2.2). The words carry the meaning without colour (AC4.2.4).
5. When the diner saves "My allergies" (U5's sheet), every mark is worked out again at once (BR12.6).

### W2. The warning at "Place order" (US4.3)

1. The diner taps "Place order". U5's Cart calls every `cart-add-notice` check with the cart lines and `{ tableId, action: 'place' }`.
2. U6's check keeps the lines whose dish is on the Menu and not sold out, and finds each one's matches (BR12.4).
3. No unsafe dish: it answers nothing and the Cart places the order at once (AC4.3.4).
4. Unsafe dishes: it answers the notice: "This order has something you're allergic to", one line per unsafe dish ("Iced Coffee contains milk"), "Go back" and "Order anyway" (AC4.3.1). U5's dialog shows it with focus on "Go back".
5. "Go back" or Escape: the dialog closes, nothing is sent, the cart is unchanged, focus returns to "Place order" (AC4.3.2).
6. "Order anyway": the Cart places the order as it would with no warning (AC4.3.3).
7. When a dish is added from the Menu or the options sheet (`action: 'add'`), the check answers nothing (BR12.4) [Q4].

### W3. A special appears and is ordered (US5.2)

1. Staff launch a special (W6). U5 publishes `special.launched`; U5's Menu reads the menu again.
2. The menu now holds the special dish with `special: { runId, endsAt, left }`. The Menu's `useRunningSpecial(menu)` answers it, and the Menu passes `{ tableId, special, onAdd }` to `menu-top`. U6's card shows it under the sticky category pills, above the first category, and the "★ Special" pill leads the pill bar (BR13.1, BR13.6), within 2 seconds of the launch and without a reload (AC5.2.1).
3. The card shows picture, name, description, price, its allergy mark (W1), the countdown and "🍽 <n> left" (BR13.2).
4. Every second the countdown drops; each minute it shows a minute less (AC5.2.3).
5. The diner taps "+ Add" on the card. The card calls the Menu's add action: a dish with options opens the options sheet; then the gate and the 12-line limit apply as for any dish (BR13.5). The cart line carries the options; its price is the dish's with options (AC5.2.2).
6. Tapping "★ Special" scrolls to the card (BR13.6).
7. A phone that lost its connection while the special was launched gets it on reconnect, through the Menu's reload (BR13.7, AC5.2.4).

### W4. Portions go down, and orders are refused when too few are left (US5.3)

1. A diner places an order holding the special. U5 takes the portions in the same transaction and publishes `special.portions_changed { runId, left }`.
2. Every open Menu's card updates "🍽 <left> left" within 2 seconds (BR13.3, AC5.3.1); the Specials screen updates "Portions left" and "Ordered" (BR15.5).
3. An order for more than are left, or for a special whose time ran out, is refused by the server with `NOT_ENOUGH_PORTIONS` or `SPECIAL_NOT_RUNNING`. The Cart names the special either way: the server's "Only 2 Truffle Tagliatelle are left.", or "Truffle Tagliatelle is no longer available." built from `details.itemId`; it places nothing (BR13.8, AC5.3.2, AC5.3.5).
4. An order that takes the last portions is placed; the server ends the special, `left` reaches 0 and the card leaves every Menu (W5) (AC5.3.3).
5. Two diners ordering the last portion at once: the server's transaction lets exactly one through; the other sees the refusal of step 3 (AC5.3.4).

### W5. The special ends (US5.4)

1. The special ends on the first of: the phone's countdown reaching 0:00, `left` reaching 0, or `special.ended` for the shown run (BR13.4).
2. The card and the "★ Special" pill go at once, within 2 seconds of the end (AC5.4.1, AC5.4.2). The end is announced politely once; focus inside the card moves to the first category pill.
3. U5's Menu reads the menu again; the special dish leaves its category.
4. Once the Menu has loaded again, a cart line holding it has a dish missing from the Menu: it reads "No longer available", is left out of the total and must be removed before ordering (BR13.9, AC5.4.3).

### W6. Launch a special (US5.1)

1. Staff open the "★ Specials" tab (`/staff/specials`), signed in (BR15.1).
2. The screen reads `GET /api/specials`. With nothing running it shows the special dishes as cards with picture, category, price, preparation time and allergens; the first is picked, with 30 minutes and 10 portions (BR15.2, AC5.1.1).
3. Staff pick a dish and set the time and portions; the button reads "★ Launch <name>".
4. Launch: a value out of range shows "The time must be 5 to 120 minutes." or "The portions must be 1 to 99." under its field, focus moves there and nothing is sent (BR15.3, AC5.1.3).
5. Values in range: the button is disabled and `POST /api/specials/run` is sent once (BR15.4).
6. 201: the screen shows the running view: "★ Running now · on every Menu", the dish, "Time left" counting down from 30:00, "10" over "Portions left of 10", "0" over "Ordered" (BR15.5, AC5.1.2).
7. 409 `SPECIAL_ALREADY_RUNNING` (another browser launched one first): "<running name> is already running", "Only one special runs at a time. <picked name> was not launched.", and the running special's view (AC5.1.4).
8. Any other failure: its message shows and the draft stays as it was (BR15.7).

### W7. Follow and end the running special (US5.1, US5.3, US5.4) [Q1]

1. While it runs, the screen follows `special.portions_changed` and `special.ended` on the staff stream and ticks "Time left" each second (BR15.5).
2. Staff press "End special now". A dialog asks "End <name> now? It leaves every Menu at once." with "Keep running" (focused; also Escape) and "End it" (BR15.6).
3. "End it": the button is disabled and `DELETE /api/specials/run` is sent. 200, or 409 `SPECIAL_NOT_RUNNING` because it had just ended anyway, returns the screen to choosing (W6 step 2).
4. U5 publishes `special.ended` with reason `staff`; every Menu follows W5.
5. When the time or portions run out by themselves, the screen goes back to choosing in the same way.

### W8. The ready banner (US7.1)

1. Staff mark an order Completed on the kitchen board. U5 publishes `order.status_changed` with status `COMPLETED` for the order's table.
2. On every phone of that table, U6's banner in `app-overlay` hears it through U5's live client and pushes "Order #<n> is ready" on top of the stack, whichever of Menu, Cart or My orders is open, within 2 seconds (BR14.1, AC7.1.1).
3. The phone vibrates once for 200 ms where it can; no sound plays (BR14.3).
4. The banner sits under the header, never over the bottom tab bar (BR14.2, AC7.1.2).
5. After 8 seconds, or when the diner taps Dismiss, that banner goes; others stay (BR14.2).
6. On My orders, the order's status and progress change as in v1, and the banner shows too (BR14.5, AC7.1.3).
7. Opening or reloading the page shows no banner for earlier completions; a completion caught up after a reconnect shows one, once (BR14.4).

## State Machines

### Special card on one phone

```mermaid
stateDiagram-v2
    [*] --> Hidden
    Hidden --> Showing: menu holds a running special
    Showing --> Showing: each second / portions changed
    Showing --> Hidden: countdown 0:00
    Showing --> Hidden: left reaches 0
    Showing --> Hidden: special.ended for this run
    Hidden --> Showing: a new special launches
```
<!-- Text fallback: the card starts Hidden; it becomes Showing when the menu holds a running special; while Showing it updates every second and on each portions change; it returns to Hidden when the countdown reaches 0:00, the portions left reach 0, or special.ended arrives for its run; a later launch shows it again. -->

| From | Event | To |
|---|---|---|
| Hidden | the menu holds a dish with `special` set, left > 0, endsAt ahead | Showing |
| Showing | a second passes; `special.portions_changed` for the run with left > 0 | Showing |
| Showing | countdown reaches 0:00; left reaches 0; `special.ended` for the run | Hidden |

### Specials screen

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Choosing: no special running
    Loading --> Running: a special is running
    Loading --> LoadFailed: read failed
    LoadFailed --> Loading: Try again
    Choosing --> Choosing: out of range
    Choosing --> Launching: Launch with valid values
    Launching --> Running: launched
    Launching --> Running: already running elsewhere
    Launching --> Choosing: other failure
    Running --> Ending: End it confirmed
    Ending --> Choosing: ended
    Ending --> Running: other failure
    Running --> Choosing: time or portions ran out
```
<!-- Text fallback: the screen loads, then shows Choosing when nothing runs, Running when a special runs, or LoadFailed with Try again. From Choosing an out-of-range value stays in Choosing; a valid Launch goes to Launching, which leads to Running when launched or when another special already runs (with the "already running" notice), or back to Choosing on any other failure. From Running, a confirmed End goes to Ending, then Choosing when ended or back to Running on failure; Running also returns to Choosing when the time or portions run out. -->

### Ready banner

| From | Event | To |
|---|---|---|
| (none) | `order.status_changed` to COMPLETED for this table, no banner for that number | Shown |
| Shown | 8 seconds pass; Dismiss | Gone |

## Entity Relationships (derived from `entities.md`)

```mermaid
erDiagram
    MenuItem ||--o{ AllergyMarkView : "is marked by"
    AllergyProfile ||--o{ AllergyMarkView : "decides"
    Cart ||--o| UnsafeDishWarning : "may raise at Place order"
    UnsafeDishWarning ||--|{ UnsafeDish : "names"
    SpecialRun ||--o| SpecialCardView : "shown as"
    MenuItem ||--o{ SpecialCardView : "is the dish of"
    Order ||--o{ ReadyBanner : "announced by"
    ReadyBannerStack ||--o{ ReadyBanner : "holds"
    MenuItem ||--o{ SpecialLaunchDraft : "picked in"
    SpecialRun ||--o| RunningSpecialView : "shown as"
```
<!-- Text fallback: a MenuItem may have many AllergyMarkViews, each decided by the phone's AllergyProfile; a Cart may raise one UnsafeDishWarning at Place order, which names one or more UnsafeDishes; a SpecialRun is shown as at most one SpecialCardView on a phone and one RunningSpecialView on the Specials screen, each showing one MenuItem; an Order may be announced by ReadyBanners held in the phone's ReadyBannerStack; a SpecialLaunchDraft picks one MenuItem. -->

## Rules Summary (derived from `rules.md`)

- **Allergies (BR12):** mark only matches, in words, lower case and alphabetical; on Menu cards and the special card; warn only at "Place order", naming each unsafe dish once; "Go back" sends nothing.
- **Special on the Menu (BR13):** card and "★ Special" pill while it runs; m:ss countdown; portions from the run's events; gone at 0:00, 0 left or the end event; "+ Add" through the Menu's path; refusals show the server's message; an ended special's Cart line reads "No longer available".
- **Ready banner (BR14):** every phone at the table, any tab; 8 seconds or Dismiss; one 200 ms vibration, no sound; only completions heard while open.
- **Specials screen (BR15):** staff tab; first dish, 30 minutes, 10 portions; ranges checked first; one launch per press; "already running" names it; live numbers; "End special now" with one confirmation.
- **Every part (BR16):** own files plus three chosen U5 changes; keyboard, 44 px, words not colour, reduced motion; on screen within 2 seconds.

## Error and Edge Cases

| Case | What happens | Rule |
|---|---|---|
| No allergies set | No marks, no warning; Menu and Cart as in v1 | BR12.1, BR12.4 |
| A dish with several of the phone's allergens | One mark naming all, alphabetical | BR12.2 |
| The same unsafe dish on two cart lines | Named once in the warning | BR12.4 |
| An unsafe dish that is sold out or gone from the Menu | Not counted in the warning (it is not sent) | BR12.4 |
| A broken check | U5's gate logs it and lets the order through | U5 BR11.1 |
| The phone's clock is ahead of the server's | The card hides up to that much early; the server's end check stays authoritative | BR13.4 |
| `special.portions_changed` for an older run | Ignored | BR13.3 |
| A special ends while its card's "+ Add" sheet is open | The card goes; adding it then reaches the Cart as "No longer available" or is refused at Place order | BR13.4, BR13.8, BR13.9 |
| The same completion heard twice (catch-up repeats the event, even after the first banner went) | Shown once for the page's life | BR14.1 |
| The menu is still loading, or its read failed | Cart lines keep U5's display; nothing reads "No longer available" | BR13.9 |
| Several orders completed together | Banners stack, newest on top, each closable | BR14.2 |
| A phone that cannot vibrate | Banner only | BR14.3 |
| Double tap on Launch or End it | One request | BR15.4, BR15.6 |
| End it after the special already ended | Treated as ended | BR15.6 |
| Signed out while on the Specials screen | U5's staff shell shows the PIN screen | BR15.1 |

## Testing Notes for Code Generation

- **Unit tests:** the mark's matches and text (none, one, several, alphabetical); the warning check for 'add' and 'place', duplicates and sold-out lines; countdown text and minutes label at 0:00, 0:59, 59:59, 1:00:00; the banner stack (dedupe, 8-second expiry with a controllable clock, dismiss); the Specials draft's range checks and button label.
- **Integration tests:** the Specials screen against U5's real routes: launch, out-of-range from the server, `SPECIAL_ALREADY_RUNNING`, end, `SPECIAL_NOT_RUNNING` on end.
- **Browser tests (`e2e/u6-diner-extras/`):** set Milk on "My allergies" and see the marks; the warning's Go back and Order anyway; launch on `/staff/specials` and see the card on `/table/5` within 2 seconds; portions dropping across two tables; refusal for too many; time running out with the Cart line "No longer available" (a short special or a controllable clock); "End special now"; the ready banner on the Menu after the board completes an order, with the tab bar visible and Dismiss.
- **Mockup match (`e2e/u6-diner-extras/mockup-match.spec.ts`):** Menu states `menu`, `two-allergens`, `special`, `ready`; Cart states `allergy-warning`, `special-ended`, `special-refused`; Specials states `choose`, `range`, `running`, `busy`. Left out and listed: the "End special now" button (not in the mockup [Q1]); parts owned by U5, U7, U8 and U9.
- **v1 and U5 tests** stay green; the Cart test that expects "Sold out" for an ordinary sold-out dish still passes, because only a dish missing from the Menu reads "No longer available" (BR13.9).

## Assumptions & Open Questions

None.
