# Entities: U8 `u8-order-recovery`

U8 adds one stored entity, the RecoveryOffer, owned by its new server part Recovery. It reads orders and menu facts only through U5's services (C14) and changes order lines only through Ordering's `swapLine` and `removeLine` (ADR-011). The screens hold a few view states.

## Sources

- The Unit and its stories US6.1 to US6.5: `inception/units-generation/unit-of-work.md`, `inception/units-generation/unit-of-work-story-map.md`, `inception/user-stories/stories.md`.
- Requirements FR8.1 to FR8.8, FR12.3, NFR1, NFR3, NFR8: `inception/requirements-analysis/requirements.md`.
- Components Recovery, Ordering, Menu, StaffApp and DinerApp: `inception/domain-design/components.md`.
- Contracts C13 (`recovery.*` events), C14 (server services), C15 (mount points) and C16 (Recovery API and the RecoveryOffer shape): `inception/contract-design/contract-summary.md`.
- The team's answers in `functional-design-questions.md`: [Q1] to [Q7].

```yaml
reads:
  - { name: Order, owner: U5 Ordering, used_for: "the open orders holding the marked dish, their lines, table, visit and status (C14 listOpenOrdersWithItem, onStatusChange)" }
  - { name: ItemFacts, owner: U5 Menu, used_for: "category, prep time, price, option groups, sold out and special flag of the marked dish and its candidates (C14 getItemFacts, priceWithChoices)" }
  - { name: AllergyProfile, owner: U5 DinerApp, used_for: "the phone's allergies, to hide unsafe alternatives (C15 useAllergies)" }

entities:
  - name: RecoveryOffer
    owner: Recovery (U8)
    description: One affected order line, the reason, the alternatives worked out at the mark, and how it settled.
    attributes:
      - { name: offerId, type: text, required: true, unique: true, description: "random id" }
      - { name: tableId, type: integer, required: true }
      - { name: visitId, type: text, required: true, description: "the order's visit; answers are accepted only from this table while this visit is open" }
      - { name: number, type: integer, required: true, description: "the order number" }
      - { name: lineId, type: text, required: true }
      - { name: itemId, type: text, required: true }
      - { name: itemName, type: text, required: true, description: "the line's dish name as ordered" }
      - { name: quantity, type: integer, required: true, min: 1 }
      - { name: kind, type: enum, required: true, values: [unavailable, delayed] }
      - { name: markedAt, type: timestamp, required: true }
      - { name: expiresAt, type: timestamp, required: true, description: "markedAt + 5 minutes" }
      - { name: alternatives, type: list, required: true, description: "up to 10 of { itemId, name, prepMinutes, unitPriceCents, allergens, carriedChoiceIds }, quickest, cheapest, name; stored as JSON" }
      - { name: status, type: enum, required: true, default: open, values: [open, swapped, removed, kept, closed] }
      - { name: settledBy, type: enum, required: false, values: [diner, timeout, order-finished] }
      - { name: settledAt, type: timestamp, required: false }
      - { name: chosenItemId, type: text, required: false, description: "the alternative swapped in" }
    relationships:
      - { to: Order, cardinality: "many to one", direction: "one offer per affected line of an order" }
    constraints:
      - "At most one open offer per lineId (a partial unique index on lineId where status is open)."
      - "status open has settledBy and settledAt empty; any other status has both set."

  - name: BoardOfferView
    owner: StaffApp (U8)
    description: What the kitchen board knows of the open offers, for the marks and the "Asked table" chips.
    attributes:
      - { name: offers, type: list, required: true, description: "open RecoveryOffers from GET /api/recovery/marks, kept in step by recovery.* events" }
      - { name: markedKinds, type: map, required: true, description: "itemId to the kinds with at least one open offer, which keep that mark button lit" }
      - { name: sending, type: list, required: true, description: "itemId and kind of a mark being sent" }
    relationships:
      - { to: RecoveryOffer, cardinality: "zero to many", direction: "reads" }

  - name: TableOffersView
    owner: DinerApp (U8)
    description: One phone's offers for its table's open visit.
    attributes:
      - { name: offers, type: list, required: true, description: "every RecoveryOffer of the open visit, open or settled" }
      - { name: queue, type: list, required: true, description: "open offers by expiresAt, soonest first; the sheet shows the first" }
      - { name: shownAlternatives, type: list, required: true, description: "per offer, the first 3 alternatives with none of this phone's allergens" }
      - { name: folded, type: boolean, required: true, default: false }
      - { name: sending, type: boolean, required: true, default: false }
    relationships:
      - { to: RecoveryOffer, cardinality: "zero to many", direction: "reads" }

  - name: LineWords
    owner: U8 (shared helper)
    description: The words an order line carries on the ticket, My orders and the bill.
    attributes:
      - { name: changed, type: text, required: false, description: "\"⇄ Changed\" when the line's state is changed" }
      - { name: removed, type: text, required: false, description: "\"Removed: unavailable\"; on the bill \"Removed: unavailable · not charged\"" }
    relationships: []
```

## Summary

| Entity | Lives | Holds |
|---|---|---|
| RecoveryOffer | Server, table `recovery_offers` | The affected line, reason, alternatives, status |
| BoardOfferView | Kitchen board | Open offers, lit marks |
| TableOffersView | Each phone at a table | The visit's offers, the sheet's queue |
| LineWords | Shared helper | "⇄ Changed", "Removed: unavailable" |

## Where the data is kept

One new table, `recovery_offers`, created by Recovery's data step `recovery:1` (C14): only new tables, run once, never wiping data. Its columns follow RecoveryOffer, with alternatives as JSON text, and indexes on `(status, expires_at)` for the settle check and on `(table_id, visit_id)` for the diner read. v1 data and seed data are untouched.

## Assumptions & Open Questions

None.
