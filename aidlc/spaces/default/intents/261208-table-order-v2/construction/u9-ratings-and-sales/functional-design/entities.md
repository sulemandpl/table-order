# Entities: U9 `u9-ratings-and-sales`

U9 adds one stored entity, the DishRating, owned by its new server part Ratings. SalesReport stores nothing: it works its figures out from closed visits and their bills each time it is asked [Q6]. Everything else U9 reads goes through U5's services and the two read answers U9 adds to Tables and Billing (C14).

## Sources

- The Unit and its stories US10.1, US10.2, US11.1 and US11.2: `inception/units-generation/unit-of-work.md`, `inception/units-generation/unit-of-work-story-map.md`, `inception/user-stories/stories.md`.
- Requirements FR3.1 to FR3.4, FR11.1 to FR11.4, NFR6, NFR7: `inception/requirements-analysis/requirements.md`.
- Components Ratings, SalesReport, Tables, Billing, DinerApp and StaffApp: `inception/domain-design/components.md`.
- Contracts C13 (`ratings.saved`), C14 (Tables and Billing additions), C15 (`after-close`, staff tabs), C17 (Ratings API) and C18 (Sales API): `inception/contract-design/contract-summary.md`.
- The team's answers in `functional-design-questions.md`: [Q1] to [Q6].

```yaml
reads:
  - { name: Visit, owner: v1 Tables, used_for: "table, opened and closed times; whether a closed visit is still the table's latest (C14 listClosedVisits, isLatestVisit, added by U9)" }
  - { name: VisitBill, owner: v1 Billing, used_for: "the lines and total of a closed visit, with the table bill's rules (C14 getVisitBill, added by U9)" }
  - { name: Order, owner: U5 Ordering, used_for: "placedAt, status and statusChangedAt of each order of a visit, for the average time (C14 listVisitOrders)" }

entities:
  - name: DishRating
    owner: Ratings (U9)
    description: One phone's smiley for one dish of one closed visit.
    attributes:
      - { name: visitId, type: text, required: true }
      - { name: tableId, type: integer, required: true }
      - { name: itemId, type: text, required: true }
      - { name: phoneId, type: text, required: true, description: "random id kept on the phone, 8 to 64 characters" }
      - { name: rating, type: enum, required: true, values: [happy, neutral, unhappy] }
      - { name: savedAt, type: timestamp, required: true, description: "when the rating was last saved" }
      - { name: savedDate, type: text, required: true, description: "the local day of savedAt, YYYY-MM-DD (NFR7)" }
    relationships:
      - { to: Visit, cardinality: "many to one", direction: "rates a dish of one closed visit" }
    constraints:
      - "Unique on (visitId, itemId, phoneId): a later tap replaces the rating and its savedAt and savedDate."

  - name: DishToRate
    owner: Ratings (U9)
    description: One row of the rating list for a closed visit.
    attributes:
      - { name: itemId, type: text, required: true }
      - { name: name, type: text, required: true, description: "the dish's current menu name" }
      - { name: rating, type: enum, required: false, values: [happy, neutral, unhappy], description: "this phone's rating, or null" }
    relationships:
      - { to: VisitBill, cardinality: "one per distinct dish", direction: "derived from the bill's active and changed lines of orders that were not cancelled" }

  - name: DishScore
    owner: Ratings (U9)
    description: Today's counts for one rated dish.
    attributes:
      - { name: itemId, type: text, required: true }
      - { name: name, type: text, required: true }
      - { name: happy, type: integer, required: true, min: 0 }
      - { name: neutral, type: integer, required: true, min: 0 }
      - { name: unhappy, type: integer, required: true, min: 0 }
      - { name: total, type: integer, required: true, description: "happy + neutral + unhappy" }
      - { name: score, type: number, required: true, description: "happy / total - unhappy / total, from -1 to 1" }
      - { name: ranked, type: boolean, required: true, description: "total >= 2" }
    relationships: []

  - name: SalesDay
    owner: SalesReport (U9)
    description: One local day's row.
    attributes:
      - { name: date, type: text, required: true, description: "YYYY-MM-DD, local" }
      - { name: visits, type: integer, required: true, min: 0, description: "visits closed that day" }
      - { name: takingsCents, type: integer, required: true, min: 0, description: "sum of those visits' bill totals" }
      - { name: topDishes, type: list, required: true, description: "up to 3 of { itemId, name, quantity }" }
      - { name: avgMinutesToCompleted, type: integer, required: false, description: "null when no Completed order" }
      - { name: allCancelled, type: boolean, required: true, description: "visits > 0 and every order cancelled" }
    relationships:
      - { to: Visit, cardinality: "zero to many", direction: "summarises" }

  - name: SalesVisit
    owner: SalesReport (U9)
    description: One closed visit of a day.
    attributes:
      - { name: visitId, type: text, required: true }
      - { name: tableId, type: integer, required: true }
      - { name: openedAt, type: timestamp, required: true }
      - { name: closedAt, type: timestamp, required: true }
      - { name: totalCents, type: integer, required: true, min: 0 }
    relationships:
      - { to: Visit, cardinality: "one to one", direction: "describes" }
```

## Summary

| Entity | Lives | Holds |
|---|---|---|
| DishRating | Server, table `dish_ratings` | One phone's smiley for one dish of a closed visit |
| DishToRate | Worked out per request | The rating list's rows |
| DishScore | Worked out per request | Today's counts and score |
| SalesDay | Worked out per request | One day's figures |
| SalesVisit | Worked out per request | One closed visit of a day |

## Where the data is kept

One new table, `dish_ratings`, created by Ratings' data step `ratings:1` (C14): a new table only, run once, never wiping data. Its primary key is `(visit_id, item_id, phone_id)`, and it has an index on `saved_date` for today's counts. The phone id is kept on the phone under `table-order:phone-id`. Sales stores nothing [Q6].

## Assumptions & Open Questions

None.
