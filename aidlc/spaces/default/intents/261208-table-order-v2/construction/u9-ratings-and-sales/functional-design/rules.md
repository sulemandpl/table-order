# Business Rules: U9 `u9-ratings-and-sales`

The rules for ratings and sales. Numbering carries on after U8 (BR21 to BR26):
- BR27 rating a dish;
- BR28 today's ratings;
- BR29 the Sales figures;
- BR30 the staff screens;
- BR31 rules for every U9 part.

## Sources

- Requirements FR3.1 to FR3.4, FR11.1 to FR11.4, NFR1, NFR3, NFR6, NFR7 (`inception/requirements-analysis/requirements.md`).
- The acceptance criteria of US10.1, US10.2, US11.1 and US11.2 (`inception/user-stories/stories.md`), mapped to U9 in `inception/units-generation/unit-of-work-story-map.md`.
- The Unit (`inception/units-generation/unit-of-work.md`), the components (`inception/domain-design/components.md`) and the contracts C13, C14, C15, C17 and C18 (`inception/contract-design/contract-summary.md`).
- The interaction spec and mockups (`inception/refined-mockups/`).
- The team's answers in `functional-design-questions.md`: [Q1] to [Q6].

```yaml
rules:
  # ---------------- BR27 Rating a dish ----------------
  - id: BR27.1
    statement: A closed visit can be rated only while it is still the table's latest visit, only from that table.
    category: authorization
    applies_to: GET and PUT under /api/tables/{tableId}/visits/{visitId}/ratings
    trigger: every rating request
    logic: >
      IF the visit does not belong to tableId, or is still open, or tables.isLatestVisit(tableId, visitId)
      is false THEN 409 RATING_NOT_ALLOWED. A bad tableId follows v1's TABLE_NOT_FOUND.
    violation: RATING_NOT_ALLOWED
    source: FR11.1, FR11.4

  - id: BR27.2
    statement: The rating list holds one row per dish on the visit's bill, leaving out removed lines and cancelled orders.
    category: calculation
    applies_to: DishToRate
    trigger: GET .../ratings?phoneId=
    logic: >
      From billing.getVisitBill: the active and changed lines of orders that were not cancelled, grouped by
      itemId in bill order. Each row has the dish's current menu name, read with Menu's getItemFacts
      (which carries the name), or the line's itemName if the dish has left the menu, and this phone's
      rating or null.
      A swapped-in dish is listed; the dish it replaced and any dish removed by recovery or by the diner
      are not.
    violation: none
    source: FR11.1 [Q2]

  - id: BR27.3
    statement: A rating is accepted only for a dish on the list, with a valid phone id and smiley; a later one replaces it.
    category: validation
    applies_to: PUT .../ratings/{itemId}
    trigger: a tap on a smiley
    logic: >
      BR27.1 first. IF phoneId is not a string of 8 to 64 characters from [A-Za-z0-9_-], or rating is not
      happy, neutral or unhappy THEN 400 VALIDATION_FAILED. IF itemId is not on the list of BR27.2 THEN
      409 RATING_NOT_ALLOWED. Save or replace the row for (visitId, itemId, phoneId) with savedAt now and
      savedDate its local day. A visit takes ratings from at most 12 different phone ids; a 13th new id
      is refused with RATING_NOT_ALLOWED, so one person cannot sway the lists with many ids (a known limit:
      there are no accounts, and anyone at the table may rate). Publish ratings.saved { itemId, date } on
      the staff stream. Answer 200.
    violation: VALIDATION_FAILED, RATING_NOT_ALLOWED
    source: FR11.1, FR11.4, A5

  - id: BR27.4
    statement: The closed card shows the smileys, saves a tap at once, and hides them once a new visit opens.
    category: policy
    applies_to: after-close mount point
    trigger: the card shows; a tap
    logic: >
      Read the list with this phone's id. Each dish has "😊 Happy", "😐 Neutral", "☹️ Unhappy" as buttons
      with aria-pressed and 44 px. A tap shows the choice at once and sends the PUT. A failed save puts the
      earlier choice back and shows the error's message. After the first saved tap, "Thanks! <n> of <m>
      dishes rated." shows. A RATING_NOT_ALLOWED answer hides the smileys. Reloading before a new visit
      opens reads the list again, with this phone's ratings.
    violation: none
    source: FR11.1, NFR3 [Q3]

  - id: BR27.5
    statement: The phone id is random, made once and kept on the phone.
    category: policy
    applies_to: table-order:phone-id
    trigger: the first rating on this phone
    logic: >
      IF no id is kept THEN make one from the browser's crypto random values (22 URL-safe characters) and
      keep it. IF the browser refuses to keep it THEN use it for this page only. The id never identifies a
      person and is never shown.
    violation: none
    source: C17 [Q3]

  # ---------------- BR28 Today's ratings ----------------
  - id: BR28.1
    statement: Today counts only ratings last saved on today's local day.
    category: calculation
    applies_to: GET /api/ratings/today
    trigger: the Ratings screen asks
    logic: >
      today = the server's local date (NFR7), from the shared helper of BR31.3. For each itemId with ratings whose savedDate is today: count
      happy, neutral, unhappy; total; score = happy / total - unhappy / total. A rating saved yesterday
      and not changed today is not counted.
    violation: none
    source: FR11.2, NFR7 [Q4]

  - id: BR28.2
    statement: Best and worst rank only dishes with 2 or more ratings today, by score, then more ratings, then name.
    category: calculation
    applies_to: best, worst, enoughRatings
    trigger: BR28.1
    logic: >
      ranked = dishes with total >= 2. best = ranked by score high to low, then total high to low, then
      name; first 3. worst = ranked by score low to high, then total high to low, then name; first 3.
      enoughRatings = at least 2 ranked dishes; ELSE best and worst are empty and the screen shows
      "Not enough ratings yet". With fewer than 6 ranked dishes a dish can be in both lists.
    violation: none
    source: FR11.3

  # ---------------- BR29 The Sales figures ----------------
  - id: BR29.1
    statement: A day holds the visits closed on that local day; open visits never count.
    category: calculation
    applies_to: SalesDay, SalesVisit
    trigger: GET /api/sales/days; GET /api/sales/days/{date}
    logic: >
      Use tables.listClosedVisits(from, to) for the local day's start and end from the helper of BR31.3
      (NFR7), so a day with a clock change is 23 or 25 hours long. A visit still open
      is not returned and so is never counted.
    violation: none
    source: FR3.1, FR3.4 [Q5]

  - id: BR29.2
    statement: Takings, best sellers and the average come from those visits' bills and orders.
    category: calculation
    applies_to: SalesDay
    trigger: BR29.1
    logic: >
      takingsCents = the sum of billing.getVisitBill(visit).totalCents (whole cents, NFR6).
      topDishes = the active and changed bill lines of orders that were not cancelled, summed by itemId:
      quantity and takings; ordered by quantity, then takings, then name; first 3.
      avgMinutesToCompleted = the mean of (statusChangedAt - placedAt) over the visits' COMPLETED orders,
      in minutes rounded to the nearest whole minute; null when there is none, shown as "n/a".
      allCancelled = visits > 0 and every order of those visits is cancelled; U9 owns C18 and adds this
      field to each day of its days answer, additively. The row then shows $0.00,
      "— (every order was cancelled)" and "n/a". A day with no visits shows 0, $0.00, "—" and "n/a".
    violation: none
    source: FR3.1, FR3.3, NFR6 [Q5]

  - id: BR29.3
    statement: The day list is the last 30 local days, newest first, today included.
    category: calculation
    applies_to: GET /api/sales/days
    trigger: the Sales screen opens
    logic: >
      Dates from today back to today minus 29, each with BR29.1 and BR29.2, all 30 listed even when empty.
      Worked out in one read transaction, with no stored totals.
    violation: none
    source: FR3.1 [Q5, Q6]

  - id: BR29.4
    statement: A day page accepts only a date in the last 30 days.
    category: validation
    applies_to: GET /api/sales/days/{date}
    trigger: a day is opened
    logic: >
      IF date is not a real YYYY-MM-DD date within the 30 days of BR29.3 THEN 400 VALIDATION_FAILED.
      ELSE the day's visits by closedAt, each with table, openedAt, closedAt and totalCents. None: the
      screen shows "There were no visits that day".
    violation: VALIDATION_FAILED
    source: FR3.2

  # ---------------- BR30 The staff screens ----------------
  - id: BR30.1
    statement: Sales and Ratings are staff tabs behind the sign-in, after ★ Specials.
    category: authorization
    applies_to: client/src/screens/staff/tabs, staff routes
    trigger: the staff tab bar is built
    logic: >
      U9 adds "Sales" (/staff/sales, order 3) and "Ratings" (/staff/ratings, order 4). Kitchen board is
      order 1 (U5) and U6's ★ Specials order 2, as its design states. Their API routes are
      staff routes; without a sign-in they answer SIGN_IN_REQUIRED and the staff shell shows the PIN screen.
    violation: SIGN_IN_REQUIRED
    source: FR3.1, FR11.2

  - id: BR30.2
    statement: A day's visits open at /staff/sales/<YYYY-MM-DD> through one small change to the staff routes.
    category: constraint
    applies_to: client/src/App.tsx (U5)
    trigger: the address is opened
    logic: >
      Each tab route other than the Kitchen board also matches the paths under it ("<path>/*"). The Sales
      screen reads the date from the address; with none it shows the day list. "← All days" goes to
      /staff/sales. An invalid date shows the 400's message with "← All days".
    violation: none
    source: FR3.2 [Q1]

  - id: BR30.3
    statement: The Sales screen shows the takings chart above the table of days; each day opens from its row.
    category: policy
    applies_to: Sales screen
    trigger: the day list loads
    logic: >
      "Takings by day": a bar chart of the 30 days with today highlighted, labelled as an image whose
      figures are in the table; its bars are not links. "Day by day": a table of Day, Visits, Takings,
      Best sellers and Avg. order to Completed; the Day cell links to the day. A failed read shows the
      message and "Try again".
    violation: none
    source: FR3.1, NFR3

  - id: BR30.4
    statement: The Ratings screen shows best, worst and every rated dish today, and updates live.
    category: policy
    applies_to: Ratings screen
    trigger: it opens; ratings.saved; the stream reconnects
    logic: >
      "👍 Best today" and "👎 Worst today" with each dish's score as a percentage, then "Every rated dish
      today" with its counts. With too few ranked dishes, "Not enough ratings yet". It reads GET
      /api/ratings/today on open, on ratings.saved for today's date, and on stream.reload.
    violation: none
    source: FR11.2, FR11.3, NFR1 [Q4]

  # ---------------- BR31 Every U9 part ----------------
  - id: BR31.1
    statement: U9 changes only its own files, the C14 additions, and the one route line the team chose.
    category: constraint
    applies_to: the whole Unit
    trigger: always
    logic: >
      New: server/components/ratings/, server/components/sales-report/, server/components/tables/closedVisits.ts,
      server/components/billing/visitBill.ts, U9's after-close filler and the two staff tab files with their
      screens. Edited: one line each in the service lists of server/components/tables/index.ts and
      server/components/billing/index.ts (C14), and the staff tab route in client/src/App.tsx [Q1].
      Read-only over v1 and U5 data apart from dish_ratings. code-summary.md lists the exact changed
      lines; none of these files is planned to be edited by U6, U7 or U8, which is checked again at merge.
    violation: a review finding
    source: C14 [Q1]

  - id: BR31.3
    statement: Local days and "now" come from one helper with a clock tests can set.
    category: constraint
    applies_to: Ratings, SalesReport
    trigger: any date or time U9 works out
    logic: >
      server/components/sales-report/localDay.ts gives localDate(iso) (YYYY-MM-DD in the server's time
      zone) and dayRange(date) (local midnight to the next local midnight, built from the calendar date so
      daylight-saving days are 23 or 25 hours), and now(), which reads a clock that tests replace through
      setClockForTests. setClockForTests works only when NODE_ENV is test. Ratings uses the same helper.
    violation: none
    source: NFR7

  - id: BR31.2
    statement: Every U9 control is keyboard-reachable with a 44 px touch area and words, not colour alone.
    category: policy
    applies_to: smileys, Sales, Ratings
    trigger: always
    logic: Smileys carry text labels; the chart is described and its figures are in the table; the tables use header cells.
    violation: the Build and Test keyboard and accessibility checks
    source: NFR3
```

## Rules Summary

| Rule | Says | Source |
|---|---|---|
| BR27.1 | Rate only the table's latest closed visit, from that table | FR11.1, FR11.4 |
| BR27.2 | One row per billed dish, removed and cancelled left out | FR11.1 |
| BR27.3 | Valid phone id and smiley, dish on the list; later replaces | FR11.1, FR11.4 |
| BR27.4 | Smileys in the closed card; tap saves; hide on new visit | FR11.1, NFR3 |
| BR27.5 | Random phone id kept on the phone | C17 |
| BR28.1 | Today = ratings last saved today, local | FR11.2, NFR7 |
| BR28.2 | Rank dishes with 2+ ratings; score, then count, then name | FR11.3 |
| BR29.1 | A day = visits closed that local day | FR3.1, FR3.4 |
| BR29.2 | Takings, best sellers and average from those visits | FR3.1, FR3.3, NFR6 |
| BR29.3 | Last 30 days, newest first, all listed | FR3.1 |
| BR29.4 | Day page only for a date in those 30 days | FR3.2 |
| BR30.1 | Sales and Ratings tabs behind the sign-in | FR3.1, FR11.2 |
| BR30.2 | /staff/sales/<date> through one route change | FR3.2 |
| BR30.3 | Chart above the table; days open from rows | FR3.1, NFR3 |
| BR30.4 | Best, worst, every dish; live | FR11.2, FR11.3, NFR1 |
| BR31.1 | Own files, C14 additions, one route line | C14 |
| BR31.2 | Keyboard, 44 px, words not colour | NFR3 |
| BR31.3 | One local-day helper with a test clock | NFR7 |

## Assumptions & Open Questions

None.
