# Entities: U1 `u1-walking-skeleton`

This is the data model for the walking skeleton. U1 owns every entity in the app except the bill, which U4 computes and never stores. The YAML block below is the source of truth.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Entities and their owners: `components.md` (Entity Ownership). U1's scope: `unit-of-work.md`.
- Shapes and limits: `contract-summary.md` (C1 to C6) and `requirements.md` (FR1 to FR11, NFR4, NFR5).

## Entity Model

```yaml
entities:
  - name: Category
    owner: Menu
    description: One of the four menu categories, in seed order.
    attributes:
      - { name: id, type: slug, required: true, unique: true, example: starters }
      - { name: name, type: text, required: true, max: 40 }
      - { name: position, type: integer, required: true, unique: true, min: 1 }
    relationships:
      - { to: MenuItem, cardinality: one-to-many, direction: Category has MenuItems }

  - name: MenuItem
    owner: Menu
    description: A dish or drink on the menu, with its sold-out mark.
    attributes:
      - { name: id, type: slug, required: true, unique: true, example: margherita-pizza }
      - { name: categoryId, type: slug, required: true, references: Category.id }
      - { name: name, type: text, required: true, max: 60 }
      - { name: description, type: text, required: true, max: 200 }
      - { name: priceCents, type: integer, required: true, min: 1 }
      - { name: image, type: text, required: true, description: one emoji }
      - { name: soldOut, type: boolean, required: true, default: false }
      - { name: position, type: integer, required: true, min: 1, description: order within its category }
    constraints:
      - (categoryId, position) is unique

  - name: Table
    owner: Tables
    description: One of the ten seeded tables.
    attributes:
      - { name: id, type: integer, required: true, unique: true, min: 1, max: 10 }
      - { name: label, type: text, required: true, example: Table 5 }
    relationships:
      - { to: Visit, cardinality: one-to-many, direction: Table has Visits; at most one open }

  - name: Visit
    owner: Tables
    description: One sitting at a table, from its first order until the table is closed.
    attributes:
      - { name: id, type: random-id, required: true, unique: true }
      - { name: tableId, type: integer, required: true, references: Table.id }
      - { name: openedAt, type: timestamp, required: true }
      - { name: closedAt, type: timestamp, required: false, default: null, description: null while open }
    constraints:
      - at most one Visit per tableId has closedAt null
      - closedAt, once set, never changes
    relationships:
      - { to: Order, cardinality: one-to-many, direction: Visit has Orders }

  - name: Order
    owner: Ordering
    description: One placed cart. Its table is read through its visit.
    attributes:
      - { name: number, type: integer, required: true, unique: true, min: 1, description: one running sequence for the whole restaurant }
      - { name: visitId, type: random-id, required: true, references: Visit.id }
      - { name: status, type: enum, required: true, allowed: [PENDING, PREPARING, COMPLETED, CANCELLED], default: PENDING }
      - { name: idempotencyKey, type: text, required: true, unique: true, min: 16, max: 64 }
      - { name: placedAt, type: timestamp, required: true }
      - { name: statusChangedAt, type: timestamp, required: true }
    relationships:
      - { to: OrderLine, cardinality: one-to-many, direction: Order has 1 to 12 OrderLines }

  - name: OrderLine
    owner: Ordering
    description: One item of an order, with the item's name and price copied at ordering.
    attributes:
      - { name: id, type: integer, required: true, unique: true }
      - { name: orderNumber, type: integer, required: true, references: Order.number }
      - { name: menuItemId, type: slug, required: true, references: MenuItem.id }
      - { name: itemName, type: text, required: true }
      - { name: unitPriceCents, type: integer, required: true, min: 1 }
      - { name: quantity, type: integer, required: true, min: 1, max: 20 }
    constraints:
      - (orderNumber, menuItemId) is unique

  - name: LiveEvent
    owner: LiveUpdates
    description: A recorded change, kept for one hour for catch-up.
    attributes:
      - { name: sequence, type: integer, required: true, unique: true, description: increasing, never reused }
      - { name: streamId, type: random-id, required: true }
      - { name: type, type: enum, required: true, allowed: [order.placed, order.status_changed, order.cancelled, item.availability_changed, table.closed] }
      - { name: tableId, type: integer, required: false, references: Table.id, description: null for menu events }
      - { name: payload, type: structured-text, required: true, description: ids, statuses and plain text only }
      - { name: createdAt, type: timestamp, required: true }

  - name: AppMeta
    owner: Platform
    description: Settings kept with the database.
    attributes:
      - { name: key, type: text, required: true, unique: true, allowed: [streamId, seededMenu, seededTables, schemaVersion] }
      - { name: value, type: text, required: true }

  - name: Cart
    owner: DinerApp (stored on the device, never on the server)
    description: One device's cart at one table.
    attributes:
      - { name: tableId, type: integer, required: true, unique: true, description: one cart per table per device }
      - { name: visitId, type: random-id, required: false, description: the visit it was built in; null when the table was free }
      - { name: lines, type: list, required: true, description: "each line: menuItemId, quantity 1 to 20; at most one line per item" }
      - { name: submissionKey, type: text, required: false, description: set while a placement is in progress; reused on retry }
```

## Summary

- **Menu** holds 4 categories and 12 items. Only the sold-out mark ever changes.
- **Tables** holds 10 tables. Each table has at most one open visit, and a table with none is free.
- **Ordering** holds orders, which belong to visits, and order lines, which copy the item's name and price.
- **LiveUpdates** holds the last hour of events, each stamped with the database's stream id.
- **Platform** keeps the stream id and the run-once seed marks in AppMeta.
- **The Cart** lives only on the diner's device, per table, with the visit it was built in.
