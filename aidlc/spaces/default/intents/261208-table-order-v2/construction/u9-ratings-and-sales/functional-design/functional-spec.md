# Functional Specification: U9 `u9-ratings-and-sales`

How ratings and sales behave, step by step, and the states the screens move through. Data shapes are in `entities.md` and decisions in `rules.md`; the two views near the end are derived from them.

U9 implements US10.1, US10.2, US11.1 and US11.2 from `inception/user-stories/stories.md`, as mapped in `inception/units-generation/unit-of-work-story-map.md`.

## Sources

- The Unit: `inception/units-generation/unit-of-work.md` (U9) and `unit-of-work-story-map.md`.
- Stories and acceptance criteria: `inception/user-stories/stories.md`.
- Requirements FR3.1 to FR3.4, FR11.1 to FR11.4, NFR1, NFR3, NFR6, NFR7: `inception/requirements-analysis/requirements.md`.
- Components Ratings, SalesReport, Tables, Billing, DinerApp and StaffApp: `inception/domain-design/components.md`.
- Contracts C13, C14, C15, C17 and C18: `inception/contract-design/contract-summary.md`.
- The interaction spec (Rating, Sales, SmileyRating) and mockups (My orders `closed-rate` and `rated`, Sales `days`, `day` and `no-visits`, Ratings `ratings` and `not-enough`): `inception/refined-mockups/`.
- The team's answers in `functional-design-questions.md`: [Q1] to [Q6].

## Scope of this Unit

| Part | Where it lives | Stories |
|---|---|---|
| Ratings server part: `dish_ratings`, Ratings API, `ratings.saved` | `server/components/ratings/` (new) | US10.1, US10.2 |
| SalesReport server part: Sales API | `server/components/sales-report/` (new) | US11.1, US11.2 |
| Closed visits and latest-visit read | `server/components/tables/closedVisits.ts` (new) and one line in Tables' service list (C14) | all |
| Closed visit's bill | `server/components/billing/visitBill.ts` (new) and one line in Billing's service list (C14) | all |
| Rating smileys | `after-close` mount point | US10.1 |
| Sales and Ratings screens | two files in the staff tabs folder, with their screens | US10.2, US11.1, US11.2 |
| Day page route | one change to U5's staff tab routes in `client/src/App.tsx` [Q1] | US11.2 |

## Workflows

### W1. Rate the meal (US10.1)

1. Staff close table 5. U5's My orders shows "This table was closed" and renders the `after-close` mount point with `{ tableId, closedVisitId }`.
2. U9's card reads `GET /api/tables/5/visits/<visitId>/ratings?phoneId=<id>`. Before its first rating a phone has no id yet, so the first read uses a fresh one, which is then kept (BR27.5).
3. The server checks the visit is closed and is table 5's latest (BR27.1). It lists one row per dish on the bill, leaving out removed lines and cancelled orders (BR27.2, AC10.1.1, AC10.1.4).
4. The card shows each dish with "😊 Happy", "😐 Neutral" and "☹️ Unhappy" (AC10.1.1).
5. A tap marks the smiley at once and sends `PUT .../ratings/<itemId> { phoneId, rating }`. "Thanks! 1 of 2 dishes rated." appears. Tapping another smiley replaces it (BR27.3, BR27.4, AC10.1.2).
6. A reload reads the list again with the same phone id and shows the earlier choices (AC10.1.3).
7. When a new visit opens at the table, the read or the next tap answers `RATING_NOT_ALLOWED` and the smileys go (AC10.1.3).
8. A rating for a dish not on the visit is refused with `RATING_NOT_ALLOWED` (AC10.1.5).

### W2. Today's ratings (US10.2)

1. Morgan opens "Ratings" (`/staff/ratings`), signed in (BR30.1).
2. The screen reads `GET /api/ratings/today`. Each dish rated today shows its happy, neutral and unhappy counts (BR28.1, AC10.2.1).
3. Dishes with 2 or more ratings are ranked by score, then by number of ratings, then by name. The first 3 are "👍 Best today", and the 3 lowest are "👎 Worst today" (BR28.2, AC10.2.2).
4. With fewer than 2 ranked dishes, it shows "Not enough ratings yet" (AC10.2.3).
5. Ratings last saved yesterday are not counted (AC10.2.4).
6. A new rating anywhere updates the screen within 2 seconds, through `ratings.saved` (BR30.4).

### W3. The last 30 days (US11.1)

1. Morgan opens "Sales" (`/staff/sales`).
2. The screen reads `GET /api/sales/days`. The server works out all 30 local days, newest first, in one read (BR29.3, AC11.1.1).
3. Each row shows:
   - the visits closed that day;
   - the takings from their bills;
   - the 3 best sellers by quantity;
   - the average time from order to Completed (BR29.1, BR29.2, AC11.1.2).
4. A day with no Completed order shows "n/a"; a day with no visits shows 0 and $0.00. A day whose orders were all cancelled shows $0.00, "— (every order was cancelled)" and "n/a" (AC11.1.3).
5. A table still open is not counted (AC11.1.4).
6. Above the table, "Takings by day" draws the 30 days as bars, with today highlighted (BR30.3).

### W4. A day's visits (US11.2)

1. Morgan clicks "Tue 8 Dec" in the table, which opens `/staff/sales/2026-12-08` (BR30.2).
2. The screen reads `GET /api/sales/days/2026-12-08` and lists each closed visit: table, opened time, closed time and total (BR29.4, AC11.2.1).
3. A day with none shows "There were no visits that day" (AC11.2.2).
4. "← All days" goes back to `/staff/sales`.

## State Machines

### Rating card on one phone

```mermaid
stateDiagram-v2
    [*] --> Loading
    Loading --> Offered: list read
    Loading --> Gone: not allowed
    Offered --> Saving: tap a smiley
    Saving --> Offered: saved
    Saving --> Offered: failed, earlier choice back
    Saving --> Gone: not allowed
    Offered --> Gone: next read or tap after a new visit opens
```
<!-- Text fallback: the card loads the list; it is Offered when the list reads, or Gone when rating is not allowed. A tap moves it to Saving, which returns to Offered when saved or when the save fails (the earlier choice comes back), or goes to Gone when rating is no longer allowed. A new visit at the table makes it Gone at the next read or tap, which then answers not allowed; there is no event for it. -->

### Sales screen

| From | Event | To |
|---|---|---|
| Loading | days read | Days |
| Loading | failed | Error ("Try again") |
| Days | click a day | Day (address `/staff/sales/<date>`) |
| Day | "← All days" | Days |
| Day | date refused | Error with "← All days" |

## Entity Relationships (derived from `entities.md`)

```mermaid
erDiagram
    Visit ||--o{ DishRating : "rated through"
    Visit ||--|| VisitBill : "has"
    VisitBill ||--o{ DishToRate : "listed as"
    DishRating }o--|| DishScore : "counted in"
    Visit }o--|| SalesDay : "counted in"
    Visit ||--|| SalesVisit : "shown as"
```
<!-- Text fallback: a closed Visit has one VisitBill, whose dishes are listed as DishToRate rows, and zero or more DishRatings; today's DishRatings are counted into DishScores; each closed Visit is counted in the SalesDay of the day it closed and shown as one SalesVisit. -->

## Rules Summary (derived from `rules.md`)

- **Rating (BR27):** only the table's latest closed visit, from that table; one row per billed dish, with removed dishes and cancelled orders left out; a valid phone id and smiley; a later tap replaces the rating; a random phone id.
- **Today (BR28):** ratings last saved today count; only dishes with 2 or more ratings are ranked, by score, then count, then name.
- **Sales (BR29):** a day holds the visits closed that day; takings, best sellers and the average come from them; 30 days, newest first; a day page opens only for one of those days.
- **Screens (BR30):** staff tabs behind the sign-in; a day at `/staff/sales/<date>`; the chart above the table; Ratings updates live.
- **Every part (BR31):** U9's own files, the C14 additions and one route line; keyboard, 44 px, words not colour.

## Error and Edge Cases

| Case | What happens | Rule |
|---|---|---|
| Rating an open visit, an older visit or another table's visit | 409 RATING_NOT_ALLOWED | BR27.1 |
| Bad phone id or smiley | 400 VALIDATION_FAILED | BR27.3 |
| The same dish on two lines, or with different options | One row, one rating | BR27.2 |
| A visit whose orders were all cancelled | The rating list is empty; the card shows no smileys | BR27.2 |
| The phone refuses to keep its id | The id works for this page only | BR27.5 |
| A rating changed today that was first given yesterday | Counted today | BR28.1 |
| Exactly 2 ranked dishes | Both lists show both dishes | BR28.2 |
| A 13th phone id rates the same visit | 409 RATING_NOT_ALLOWED | BR27.3 |
| A day with a daylight-saving change | 23 or 25 hours, from local midnight to local midnight | BR29.1, BR31.3 |
| An order Completed with placedAt after statusChangedAt (clock change) | That order counts as 0 minutes | BR29.2, NFR7 |
| `/staff/sales/2025-01-01` or `/staff/sales/nonsense` | The 400's message with "← All days" | BR29.4, BR30.2 |
| Signed out | The staff shell shows the PIN screen | BR30.1 |

## Testing Notes for Code Generation

- **Unit tests:**
  - score and ranking, including ties and the 2-rating floor;
  - the rating list's grouping and what it leaves out;
  - the day figures: takings, best-seller ties, average rounding, n/a, zero and all-cancelled;
  - local-day edges at midnight;
  - date validation.
- **Integration tests** (real server, seeded visits on known days, controllable clock):
  - rating allowed and refused (open, older visit, other table, dish not on the visit);
  - a rating replaced;
  - today against yesterday;
  - the 30 days;
  - a day's visits;
  - an open visit is not counted;
  - the staff routes refuse without a sign-in.
- **Browser tests (`e2e/u9-ratings-and-sales/`):**
  - rate after closing, change a rating, reload, and a new visit hides the smileys;
  - the Ratings screen updates when a phone rates;
  - Sales shows today's row after a table closes;
  - a day opens at its address and goes back.
- **Mockup match (`e2e/u9-ratings-and-sales/mockup-match.spec.ts`):**
  - states covered: My orders `closed-rate` and `rated`; Sales `days`, `day` and `no-visits`; Ratings `ratings` and `not-enough`;
  - left out and listed: the staff tabs of U6 (★ Specials) and the chart's exact bar heights (the figures are checked in the table).
- **v1 and U5 tests** stay green. The route change leaves `/staff`, `/staff/tables/<id>` and every exact tab path as they were.

## Assumptions & Open Questions

None.
