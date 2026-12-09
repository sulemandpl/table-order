# Interaction Specification: Table Order v2

How each new or changed screen behaves: what the person does, what the app answers, and which words the built app must show. The look is in `mockups/`, the design values in `design-system-mapping.md`, and accessibility in `accessibility-checklist.md`. v1's behaviour stays as v1's interaction spec describes it, except where this file says otherwise.

## Sources

- Initial description: "Build Table Order v2 from ideas/table-order-v2/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Options in a bottom sheet [Q2]; the 🛎 floating button at the bottom right, holding call, bill and allergies [Q3] [Q6]; staff header tabs in v1's colours [Q4]; special as a top card plus a "★ Special" pill [Q7]; recovery as a foldable bottom sheet [Q8]; ready banner under the header [Q9]; allergy warning dialog with "Go back" first [Q10]; smileys in the closed card [Q11]; PIN card with number pad [Q12]; per-line Unavailable / Delayed, timers, mute, call chips [Q13]; Sales chart plus day table [Q14].
- Stories and acceptance criteria from `inception/user-stories/stories.md`; requirements from `inception/requirements-analysis/requirements.md`.

## Navigation

| From | Action | To |
|---|---|---|
| Any diner tab | Tap Menu, Cart or My orders in the bottom tab bar | That tab (v1) |
| Any diner tab | Tap 🛎 | Service sheet over the current tab |
| Service sheet | Tap "My allergies" | My allergies sheet |
| Menu | "+ Add" on a dish with options, or tap the dish card | Options sheet |
| Menu | Tap "★ Special" pill | Scrolls to the special card |
| Any diner tab | A recovery offer arrives for this table | Recovery sheet over the current tab |
| Recovery sheet | Tap ⌄ or swipe down | Fold bar above the tab bar |
| Fold bar | Tap | Recovery sheet again |
| Cart | "Place order" with an unsafe dish | Allergy warning dialog |
| Any `/staff` page, not signed in | Opens | Staff sign-in in place of the page, same address |
| Staff sign-in | Correct PIN | The page that was asked for |
| Any staff page | Tap a staff tab: Kitchen board, ★ Specials, Sales, Ratings | `/staff`, `/staff/specials`, `/staff/sales`, `/staff/ratings` |
| Any staff page | "Sign out" | Staff sign-in |
| Sales | Tap a day | `/staff/sales/<YYYY-MM-DD>` |
| A day's visits | "← All days" | `/staff/sales` |

## User Flows

### Order a dish with options (US3.1, US3.2)
1. The diner taps "+ Add" on Margherita Pizza. The options sheet rises; focus moves to the sheet's heading.
2. Each group with "Choose 1" starts on its first choice; "Choose any" starts empty. The button reads "Add <n> to cart" with "$<price × quantity>" at its right, and updates on every change.
3. "Add …" closes the sheet, returns focus to the dish's "+ Add", and the Cart badge grows. Escape, the ✕ or a tap on the scrim closes without adding.
4. The same dish with different choices becomes a separate Cart line; the same choices add to the existing line.
5. A 13th line is refused with the "An order holds at most 12 lines" notice; nothing is lost.

### Allergies (US4.1 to US4.3)
1. 🛎 → "My allergies" shows the 14 allergens. "Save" stores them on this phone only and closes the sheet; "Clear all" unticks every box.
2. The Menu, the options sheet and the special card mark every dish containing a chosen allergen: "🛡 Contains <allergen>", naming every chosen allergen the dish contains, in alphabetical order, for example "Contains eggs, milk" (AC4.2.2, Menu state `two-allergens`). The mark wraps onto a second line when it has to.
3. "Place order" with an unsafe line opens the warning dialog, focus on "Go back". "Go back" closes it and nothing is sent; "Order anyway" places the order as usual. Escape is "Go back".
4. With no allergies set, nothing is marked and no dialog shows (as v1).

### Chef's special (US5.1 to US5.4)
1. Staff pick one of three special cards, enter time (5 to 120 min) and portions (1 to 99), and press "★ Launch <name>". An out-of-range value shows its message under the field and nothing launches.
2. Within 2 seconds every open Menu shows the special card at the top and the "★ Special" pill. The countdown ticks each second; "🍽 <n> left" drops as orders are placed.
3. Ordering more than the portions left is refused at "Place order" with "Only <n> <name> are left"; nothing is placed.
4. At 0 portions or 0:00 the card and pill go away on every Menu; a Cart line for it turns grey, "No longer available", is left out of the total, and must be removed before ordering.
5. Launching while another special runs is refused with "<name> is already running".

### Dish unavailable or delayed (US6.1 to US6.5)
1. Staff press "Unavailable" or "Delayed" on a ticket line. "Unavailable" also marks the dish Sold out on every Menu. The board shows a toast naming the tables asked.
2. Every phone at each affected table gets the recovery sheet with a 5:00 countdown. Alternatives are dishes in the same category, ready as quick or quicker and costing the same or less, without this phone's allergens; for "Delayed" the first choice is "Keep waiting".
3. "Swap →" replaces the line at once (the line shows "⇄ Changed" for diner, kitchen and bill). "Remove this dish" takes it off the order and the bill. The first answer from any phone wins; the others see "Someone at your table already chose".
4. If nobody answers in time: an unavailable dish is removed; a delayed dish stays.
5. The sheet can be folded into the bar and reopened; it stays until answered or settled.

### Ready alert and new-order chime (US7.1, US7.2)
- When an order turns Completed, that table's phones show the green banner under the header on whichever tab is open: Menu, Cart or My orders (AC7.1.1, AC7.1.3). The Menu state `ready` stands for all three, because the banner sits in the same place under the header on each. It stays 8 seconds or until dismissed. It is announced politely to screen readers. Once it hides, My orders still shows the order as Completed, as in v1, so nothing is lost.
- A new order highlights its ticket ("★ New") for 10 seconds and plays the chime once, unless "Chime muted" is on. The mute choice is kept on that device.

### Calls (US8.1, US8.2)
- 🛎 → "Call the waiter" or "Ask for the bill" sends one call; pressing again while open does nothing and shows "✓ Waiting".
- The board shows a pulsing ring on the table and one chip per call type, each with "Done". "Done" clears it on the board and on the phones.

### Wait time (US9.1)
- Every open ticket shows minutes since it was placed, updated every 30 seconds (AC9.1.1). At 10 minutes the chip becomes "⏳ Waiting long · <n> min"; at 20, "⏰ Late · <n> min". Completed and Cancelled tickets show no timer.

### Rating (US10.1, US10.2)
- After "Close table", My orders shows the closed card with one row per billed dish. A tap picks a smiley; another tap changes it. "Thanks! <n> of <m> dishes rated." appears after the first tap. Ratings can be given until the table's next order.
- Ratings lists today's best and worst 3 by score (happy share − unhappy share), dishes with fewer than 2 ratings left out; under two ranked dishes shows "Not enough ratings yet".

### Staff sign-in (US1.2 to US1.5)
- Keys or the keyboard fill the dots; "Sign in" turns on at 4 digits; Enter signs in. A wrong PIN shakes the dots and shows the tries left. After 5 wrong PINs the device waits 30 seconds, counting down. An expired sign-in shows "Please sign in again".

### Sales (US11.1, US11.2)
- The days page loads the last 30 local days, newest first. A day with no Completed order shows "n/a" for the average time. Tapping a day in the table opens its visits; the chart's bars are for reading only and are not links, so the table is the one way to open a day; a day without visits shows the empty state.

## Live Updates

| Event | Who sees it | Within |
|---|---|---|
| Special launched, portions changed, special ended | Every open Menu and Cart; Specials page | 2 s |
| Dish marked unavailable or delayed | That table's phones (sheet); every Menu (Sold out) | 2 s |
| Recovery answered or settled | That table's phones, the board, the bill | 2 s |
| Order Completed | That table's phones (ready banner) | 2 s |
| New order | The board (highlight and chime) | 2 s |
| Call made or done | The board; the calling phones | 2 s |
| Reconnect | Any screen catches up with everything missed, as in v1 | on reconnect |

## Components

### OptionsSheet

| Field | Value |
|---|---|
| Component | OptionsSheet |
| Description | Bottom sheet for choosing a dish's options and quantity |
| Category | input |

#### States

| State | Description | Trigger |
|---|---|---|
| default | Required groups preset to their first choice | "+ Add" on a dish with options |
| focus | Focus on the heading, then each choice in order | sheet opens / Tab |
| disabled | Quantity − at 1 | quantity is 1 |
| error | Not used: required groups always have a choice | n/a |

#### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| dish | object | yes | — | Name, description, price, image, allergens |
| groups | object[] | yes | — | Each with name, "one" or "any", choices with price change |
| allergies | string[] | no | [] | This phone's allergies, for the mark |
| onAdd | function | yes | — | Gets the choices and quantity |

#### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Full width, rises from the bottom, at most 88% of the height, scrolls inside |
| tablet (768–1024px) | Same, at most 560 px wide, centred |
| desktop (>1024px) | Same as tablet |

#### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `dialog` with `aria-modal="true"`; groups are `radiogroup` or `group` with a legend |
| Keyboard interaction | Tab through choices, Space to pick, Escape closes |
| Label / aria-label | `aria-labelledby` the dish name |
| Contrast ratio | WCAG AA (4.5:1 text, 3:1 UI components) |
| Screen reader | Each choice reads its name and price change |
| Focus management | Focus to heading on open, trapped inside, back to "+ Add" on close |

#### Usage Example

```
<OptionsSheet dish={pizza} groups={pizza.optionGroups} allergies={["milk"]} onAdd={addLine} />
```

### ServiceFab and ServiceSheet

| Field | Value |
|---|---|
| Component | ServiceFab, ServiceSheet |
| Description | 🛎 button and its sheet: call the waiter, ask for the bill, my allergies |
| Category | navigation |

#### States

| State | Description | Trigger |
|---|---|---|
| default | Three actions | tap 🛎 |
| called | The pressed call reads "✓ Waiting" and is inert | call sent |
| loading | The pressed action shows a spinner | request in flight |
| error | "Couldn't reach the restaurant. Try again." | request failed |

#### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| tableId | number | yes | — | The table |
| openCalls | string[] | no | [] | "waiter", "bill" already open |
| allergies | string[] | no | [] | Shown under "My allergies" |

#### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | 56 px button at the bottom right, 16 px above the View cart / Place order bar |
| tablet (768–1024px) | Same, inside the 560 px column |
| desktop (>1024px) | Same as tablet |

#### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | Button with `aria-haspopup="dialog"`; sheet is a `dialog` |
| Keyboard interaction | Enter opens, Tab through actions, Escape closes |
| Label / aria-label | "Service: call the waiter, ask for the bill, my allergies" |
| Contrast ratio | WCAG AA |
| Screen reader | "Staff are on the way" announced politely |
| Focus management | Back to 🛎 on close |

#### Usage Example

```
<ServiceFab tableId={5} openCalls={["waiter"]} allergies={["milk","peanuts"]} />
```

### AllergyMark and AllergyWarningDialog

| Field | Value |
|---|---|
| Component | AllergyMark, AllergyWarningDialog |
| Description | Mark on unsafe dishes; dialog before an unsafe order is placed |
| Category | feedback |

#### States

| State | Description | Trigger |
|---|---|---|
| default | "🛡 Contains <allergen>" with a red outline on the card | dish has a chosen allergen |
| empty | Nothing shown | no allergies set or dish is safe |
| focus | "Go back" focused | dialog opens |

#### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| matches | string[] | yes | — | Chosen allergens the dish contains |
| lines | object[] | yes (dialog) | — | Unsafe lines with their allergens |

#### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Mark wraps under the description; dialog centred, 24 px margins |
| tablet (768–1024px) | Same |
| desktop (>1024px) | Same |

#### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | Mark is text; dialog is `alertdialog` |
| Keyboard interaction | Escape = "Go back" |
| Label / aria-label | Dialog labelled by its heading |
| Contrast ratio | Red text on its soft background ≥ 4.5:1; the outline is not the only signal |
| Screen reader | Mark reads "Contains milk" |
| Focus management | Focus on "Go back"; back to "Place order" on close |

#### Usage Example

```
<AllergyMark matches={["milk"]} />
<AllergyWarningDialog lines={[{name:"Iced Coffee", allergens:["milk"]}]} onBack={close} onConfirm={place} />
```

### SpecialCard and SpecialPill

| Field | Value |
|---|---|
| Component | SpecialCard, SpecialPill |
| Description | The running special at the top of the Menu, with countdown and portions |
| Category | display |

#### States

| State | Description | Trigger |
|---|---|---|
| default | Countdown, "<n> left", "+ Add" | special running |
| empty | Card and pill removed | special ends |
| loading | Hidden until the Menu loads | page load |

#### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| special | object | yes | — | Dish, ends at, portions left |
| allergies | string[] | no | [] | For its allergy mark |

#### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Full-width card above Starters |
| tablet (768–1024px) | Same, in the 560 px column |
| desktop (>1024px) | Same |

#### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `region` labelled "Chef's special" |
| Keyboard interaction | "+ Add" reachable after the pills |
| Label / aria-label | Countdown has `aria-label` "<m> minutes left"; not announced each second |
| Contrast ratio | Gold is decoration only; text uses gold-ink (≥ 4.5:1) |
| Screen reader | Arrival and end announced politely once |
| Focus management | If focus was inside when it ends, focus moves to the first pill |

#### Usage Example

```
<SpecialCard special={running} allergies={allergies} onAdd={openOptions} />
```

### RecoverySheet and FoldBar

| Field | Value |
|---|---|
| Component | RecoverySheet, FoldBar |
| Description | Asks the table what to do with an unavailable or delayed dish |
| Category | input |

#### States

| State | Description | Trigger |
|---|---|---|
| default | Dish, reason, countdown, alternatives, remove (or keep waiting) | staff mark a line |
| folded | Amber bar above the tab bar with the countdown | ⌄ or swipe down |
| empty | "No other <category> is as quick and costs the same or less." | no alternative fits |
| loading | Pressed button shows a spinner | answer in flight |
| error | "Someone at your table already chose" notice; sheet closes | another phone answered first |

#### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| offer | object | yes | — | Order, line, reason, ends at, alternatives |
| allergies | string[] | no | [] | Used to filter alternatives |

#### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | As the options sheet |
| tablet (768–1024px) | Same |
| desktop (>1024px) | Same |

#### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `dialog`, not modal-trapping while folded |
| Keyboard interaction | Tab through choices; Escape folds it |
| Label / aria-label | Labelled by its heading |
| Contrast ratio | WCAG AA |
| Screen reader | Arrival announced assertively once; countdown read on focus only |
| Focus management | Focus to heading on open; to the fold bar on fold |

#### Usage Example

```
<RecoverySheet offer={offer} allergies={allergies} onSwap={swap} onRemove={remove} onKeep={keep} />
```

### ReadyBanner

| Field | Value |
|---|---|
| Component | ReadyBanner |
| Description | Green banner under the header when an order is Completed |
| Category | feedback |

#### States

| State | Description | Trigger |
|---|---|---|
| default | "Order #<n> is ready" | order Completed |
| empty | Hidden | after 8 s or dismissed |

#### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| orderNumber | number | yes | — | The order |

#### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Full width under the header |
| tablet (768–1024px) | Same |
| desktop (>1024px) | Same |

#### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `status` |
| Keyboard interaction | Dismiss button, 44 px |
| Label / aria-label | Dismiss: "Dismiss" |
| Contrast ratio | WCAG AA |
| Screen reader | Announced politely |
| Focus management | Focus not moved |

#### Usage Example

```
<ReadyBanner orderNumber={16} />
```

### SmileyRating

| Field | Value |
|---|---|
| Component | SmileyRating |
| Description | Three smileys per billed dish in the closed card |
| Category | input |

#### States

| State | Description | Trigger |
|---|---|---|
| default | No smiley chosen | card shows |
| focus | Ring on the focused smiley | Tab / arrows |
| disabled | Inert after the table's next order | new order |

#### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| dishes | object[] | yes | — | Billed dishes |
| ratings | object | no | {} | Chosen smiley per dish |

#### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Name left, three 56 × 52 px buttons right |
| tablet (768–1024px) | Same |
| desktop (>1024px) | Same |

#### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `radiogroup` per dish |
| Keyboard interaction | Arrows move, Space picks |
| Label / aria-label | Group labelled by dish name; each smiley has its word |
| Contrast ratio | WCAG AA |
| Screen reader | "Chicken Burger, Unhappy, selected" |
| Focus management | Unchanged |

#### Usage Example

```
<SmileyRating dishes={billed} ratings={mine} onRate={rate} />
```

### PinPad

| Field | Value |
|---|---|
| Component | PinPad |
| Description | Staff sign-in card with dots and number pad |
| Category | input |

#### States

| State | Description | Trigger |
|---|---|---|
| default | Empty dots, Sign in off | page load |
| error | Shake once, tries left | wrong PIN |
| disabled | Keys off, countdown | 5 wrong PINs |
| loading | Sign in spinner | checking |

#### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| returnTo | string | no | /staff | Page to show after sign-in |
| expired | boolean | no | false | Shows "Please sign in again" |

#### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Card fills the width with 16 px margins |
| tablet (768–1024px) | Centred card, 380 px |
| desktop (>1024px) | Same |

#### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | A hidden `input type="password" inputmode="numeric"` holds the PIN; keys are buttons |
| Keyboard interaction | Digits, Backspace, Enter |
| Label / aria-label | "Staff PIN" |
| Contrast ratio | WCAG AA |
| Screen reader | Message line is `role="alert"`; dots are hidden |
| Focus management | Focus in the PIN input on load |

#### Usage Example

```
<PinPad returnTo="/staff/sales" />
```

### StaffNav, TicketLine marks, WaitChip, CallChip, ChimeSwitch

| Field | Value |
|---|---|
| Component | StaffNav, LineMarks, WaitChip, CallChip, ChimeSwitch |
| Description | Additions to v1's staff screens |
| Category | navigation / input / feedback |

#### States

| State | Description | Trigger |
|---|---|---|
| default | Tabs; Unavailable / Delayed per line; "<n> min" | load |
| hover | v1 hover styles | mouseover |
| focus | v1 focus ring | Tab |
| disabled | Marks hidden on Completed / Cancelled tickets | status |
| error | Toast "Couldn't mark the dish. Try again." | request failed |

#### Props / Inputs

| Prop | Type | Required | Default | Description |
|---|---|---|---|---|
| current | string | yes (nav) | — | Current staff page |
| placedAt | string | yes (chip) | — | Order time |
| calls | string[] | no | [] | Open calls of the table |
| muted | boolean | no | false | Chime muted on this device |

#### Responsive Behaviour

| Breakpoint | Behaviour |
|---|---|
| mobile (<768px) | Not designed: staff screens target 1024 px and up (v1) |
| tablet (768–1024px) | Tab row wraps under the title |
| desktop (>1024px) | As the mockups |

#### Accessibility

| Requirement | Implementation |
|---|---|
| ARIA role | `nav` with `aria-current="page"`; ChimeSwitch is `switch` |
| Keyboard interaction | Tab and Enter |
| Label / aria-label | Marks: "Mark Mushroom Risotto unavailable" |
| Contrast ratio | WCAG AA; amber and red chips carry words, not only colour |
| Screen reader | New order and calls announced politely |
| Focus management | Unchanged |

#### Usage Example

```
<StaffNav current="sales" /> <WaitChip placedAt={order.placedAt} />
```

## Text the App Must Match

The mockup-match specs check these words exactly (state id in brackets).

| Screen | Words |
|---|---|
| Menu | "Menu", "Starters", "Mains", "Desserts", "Drinks", "+ Add", "View cart", "Contains milk" [menu]; "Contains eggs, milk" [two-allergens]; "Chef's special", "★ Special", "left" [special]; "Spice level", "Choose 1", "Extras", "Choose any", "Add 2 to cart", "$27.00" [options]; "How can we help?", "Call the waiter", "Ask for the bill", "My allergies" [service]; "Staff are on the way" [called]; "Save", "Clear all" [allergies]; "Order #16 is ready" [ready]; "A dish in order #16 is off", "Swap it for", "Remove this dish", "If nobody chooses in time, the dish is removed and you won't pay for it." [recovery]; "Keep waiting", "If nobody chooses in time, the dish stays on your order." [recovery-delayed]; "Sold out" [no-allergies] |
| Cart | "Your cart", "Place order", "Total" [cart]; "This order has something you're allergic to", "Go back", "Order anyway" [allergy-warning]; "No longer available" [special-ended]; "Only 2 Truffle Tagliatelle are left" [special-refused]; "An order holds at most 12 lines" [line-limit]; "Your cart is empty" [empty]; "Order placed" [placed] |
| My orders | "My orders", "Changed", "Removed: unavailable", "Cancel order" [orders]; "Someone at your table already chose" [chosen-elsewhere]; "This table was closed", "How was your meal?", "Happy", "Neutral", "Unhappy", "Start a new order" [closed-rate]; "Thanks! 3 of 4 dishes rated." [rated]; "No orders yet" [empty] |
| Staff sign-in | "Staff sign-in", "Enter the staff PIN to open the kitchen board.", "Sign in" [pin]; "That PIN isn't right." [wrong]; "Too many wrong PINs." [locked]; "Please sign in again" [expired] |
| Kitchen board | "Kitchen board", "★ Specials", "Sales", "Ratings", "Sign out", "Unavailable", "Delayed", "Waiting long", "Late", "Waiter", "Bill", "Done", "Changed", "Chime on" [board]; "marked unavailable" [marked]; "Chime muted" [muted] |
| Table bill | "Changed", "Removed: unavailable · not charged", "Cancelled orders and removed dishes are left off the bill.", "Close table" [open] |
| Specials | "Launch a chef's special", "How long it runs", "How many portions", "5 to 120 minutes", "1 to 99" [choose]; "The time must be 5 to 120 minutes." [range]; "Running now", "Time left", "Portions left" [running]; "is already running" [busy] |
| Sales | "Past visits and sales", "Takings by day", "Day by day", "Visits", "Takings", "Best sellers", "n/a" [days]; "All days", "Opened", "Closed", "Total" [day]; "There were no visits that day" [no-visits] |
| Ratings | "Today's ratings", "Best today", "Worst today", "Every rated dish today" [ratings]; "Not enough ratings yet" [not-enough] |

## Assumptions & Open Questions

- The ready banner stays 8 seconds and the new-order highlight 10 seconds; NFR timings elsewhere are unchanged.
- The allergy mark names the matching allergens in alphabetical order.
- The Sales chart's bars are not links. Each day opens from its row in the table, which keeps one clear, keyboard-friendly way in.
- An answer sent from a recovery sheet after the 5 minutes ran out is refused with the same "already chose" notice and the settled result.
- Escape folds the recovery sheet rather than closing it, because the offer must stay until answered.
