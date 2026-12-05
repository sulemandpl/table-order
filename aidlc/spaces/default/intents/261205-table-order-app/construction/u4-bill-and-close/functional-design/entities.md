# Entities: U4 `u4-bill-and-close`

U4 stores nothing new. Closing a table stamps U1's **Visit** (`closedAt`). The **Bill** is a view worked out from the visit's orders each time it is asked for. It is never stored, so it always matches the orders. The YAML block is the source of truth.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- U4 in `unit-of-work.md`, the Billing component in `components.md`, and contract C7 (Billing API) in `contract-summary.md`.
- FR9 and FR10 in `requirements.md`; the acceptance criteria of US4.1, US4.2 and US4.3 in `stories.md`; the story map in `unit-of-work-story-map.md`.
- U1's Visit, Order and OrderLine (`construction/u1-walking-skeleton/functional-design/entities.md`), used as they are.

## Entities

```yaml
entities:
  - name: Bill
    description: The current visit's bill for one table, worked out on request and never stored (FR9)
    stored: false
    attributes:
      - { name: tableId, type: integer, required: true, min: 1, max: 10 }
      - { name: visitId, type: string, required: false, description: null when the table is free }
      - { name: orders, type: list of BillOrder, required: true, description: the visit's non-cancelled orders, oldest first }
      - { name: totalCents, type: integer, required: true, min: 0, description: sum of the orders' subtotals }
      - { name: openOrders, type: list of integer, required: true, description: numbers of orders still Pending or Preparing }
      - { name: orderCount, type: integer, required: true, min: 0, description: every order of the visit, cancelled ones included }
      - { name: canClose, type: boolean, required: true, description: orderCount > 0 and openOrders is empty }
    constraints:
      - totalCents equals the sum of every listed order's subtotalCents
      - a cancelled order is never listed and never counted in totalCents
    relationships:
      - { to: Visit, cardinality: "one bill per open visit", direction: Bill reads Visit }
      - { to: Order, cardinality: "0..n", direction: Bill lists Order }
  - name: BillOrder
    description: One order as the bill shows it; the Order of contract C3 as it is
    stored: false
    attributes:
      - { name: number, type: integer, required: true }
      - { name: status, type: enum, allowed: [PENDING, PREPARING, COMPLETED], required: true }
      - { name: lines, type: list of OrderLine, required: true, description: item name, unit price, quantity and line total, copied at ordering }
      - { name: subtotalCents, type: integer, required: true, min: 0 }
    relationships:
      - { to: Order, cardinality: "1..1", direction: BillOrder is a view of Order }
  - name: CloseResult
    description: The answer to a successful close
    stored: false
    attributes:
      - { name: tableId, type: integer, required: true }
      - { name: visitId, type: string, required: true }
      - { name: closedAt, type: datetime, required: true, description: stamped on the Visit by U1's closeVisit }
```

## Summary

| Entity | Stored | What it is |
|---|---|---|
| Bill | no | the open visit's non-cancelled orders, their total, the still-open orders, and whether the table can close |
| BillOrder | no | one order with its lines and subtotal, as contract C3 shapes it |
| CloseResult | no | the closed visit and when it closed; the stamp itself lives on U1's Visit |
