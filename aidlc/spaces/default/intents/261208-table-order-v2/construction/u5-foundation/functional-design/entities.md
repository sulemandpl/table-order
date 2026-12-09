# Entities: U5 `u5-foundation`

The data U5 adds or changes, on the server and on the diner's phone. v1's entities that U5 does not change (Table, Visit, Category, LiveEvent) are listed only where a new entity refers to them. Entities owned by later Units (RecoveryOffer U8; DishRating, PhoneIdentity, ClosedVisitPrompt U9; ChimeSetting U7) are not designed here.

## Sources

- The Unit and its stories: `inception/units-generation/unit-of-work.md` (U5), `unit-of-work-story-map.md`, `inception/user-stories/stories.md` (US1.1 to US1.5, US2.1, US2.2, US3.1 to US3.3, US4.1, US8.1).
- Requirements FR1, FR4, FR5, FR6.1, FR7 (server side), FR9 (server side), FR12, FR13, NFR2, NFR6, NFR8 (`inception/requirements-analysis/requirements.md`).
- The component catalogue (`inception/domain-design/components.md`) and the contracts C8 to C15 (`inception/contract-design/contract-summary.md`).
- The dish facts in the approved mockups (`inception/refined-mockups/mockups.md`, "Dish Facts Shown in the Mockups") [Q5].
- The team's answers in `functional-design-questions.md`: [Q1] to [Q5].

```yaml
entities:
  # ---------------- Platform ----------------
  - name: AppMeta
    owner: Platform
    description: Key and value pairs the app keeps about itself; v2 records each one-time data step here.
    attributes:
      - { name: key, type: text, required: true, unique: true, constraints: "data steps use step:<component>:<n>" }
      - { name: value, type: text, required: true, description: "for a step, the time it ran (ISO 8601 UTC)" }
    constraints:
      - A step key is written in the same transaction as the step's changes, so a step is either fully done and recorded or not done at all.
    relationships: []

  # ---------------- Menu ----------------
  - name: MenuItem
    owner: Menu
    description: v1's dish, changed. Gains its allergens, preparation time and a special flag; every v1 field and value stays.
    attributes:
      - { name: id, type: text, required: true, unique: true, description: "v1's ids, e.g. margherita-pizza" }
      - { name: categoryId, type: reference, required: true, references: Category }
      - { name: name, type: text, required: true }
      - { name: description, type: text, required: true }
      - { name: priceCents, type: integer, required: true, min: 0 }
      - { name: image, type: text, required: true }
      - { name: soldOut, type: boolean, required: true, default: false }
      - { name: position, type: integer, required: true }
      - { name: allergens, type: list of AllergenCode, required: true, default: "empty list", constraints: "each code at most once; stored sorted by code" }
      - { name: prepMinutes, type: integer, required: true, min: 1, max: 120, default: 10, description: "the default only fills the column for existing rows before the data step sets each dish's real value" }
      - { name: isSpecial, type: boolean, required: true, default: false, description: "special dishes are hidden from the Menu unless their special is running" }
    constraints:
      - The three special dishes have isSpecial true; v1's 12 dishes have isSpecial false.
    relationships:
      - { to: Category, cardinality: "many-to-one", direction: "MenuItem -> Category" }
      - { to: OptionGroup, cardinality: "one-to-many", direction: "MenuItem -> OptionGroup" }

  - name: AllergenCode
    owner: Menu
    description: One of the 14 declared food allergens (value object).
    allowed_values: [celery, gluten, crustaceans, eggs, fish, lupin, milk, molluscs, mustard, tree-nuts, peanuts, sesame, soya, sulphites]
    display_names: { celery: Celery, gluten: "Cereals containing gluten", crustaceans: Crustaceans, eggs: Eggs, fish: Fish, lupin: Lupin, milk: Milk, molluscs: Molluscs, mustard: Mustard, tree-nuts: "Tree nuts", peanuts: Peanuts, sesame: Sesame, soya: Soya, sulphites: Sulphites }

  - name: OptionGroup
    owner: Menu
    description: A set of choices on one dish, either "choose one" or "choose any".
    attributes:
      - { name: menuItemId, type: reference, required: true, references: MenuItem }
      - { name: groupKey, type: text, required: true, allowed_values: [spice, size, extras], description: "shared across dishes, so a recovery swap can carry choices over to a dish with the same group" }
      - { name: optionGroupId, type: text, required: true, description: "sent to screens; equals groupKey" }
      - { name: name, type: text, required: true, description: "Spice level, Size, Extras" }
      - { name: kind, type: enum, required: true, allowed_values: [one, several] }
      - { name: position, type: integer, required: true }
    constraints:
      - (menuItemId, groupKey) is unique.
      - A group of kind one has at least 2 choices; a group of kind several has at least 1.
    relationships:
      - { to: MenuItem, cardinality: "many-to-one", direction: "OptionGroup -> MenuItem" }
      - { to: OptionChoice, cardinality: "one-to-many", direction: "OptionGroup -> OptionChoice" }

  - name: OptionChoice
    owner: Menu
    description: One choice in a dish's option group, with what it adds to the price.
    attributes:
      - { name: menuItemId, type: reference, required: true, references: MenuItem }
      - { name: groupKey, type: text, required: true }
      - { name: choiceId, type: text, required: true, description: "<groupKey>:<choice>, the same on every dish, e.g. spice:hot, size:large, extras:no-onions" }
      - { name: name, type: text, required: true }
      - { name: priceCents, type: integer, required: true, min: 0, default: 0 }
      - { name: position, type: integer, required: true, description: "in a one-choice group, position 1 is the default" }
    constraints:
      - (menuItemId, choiceId) is unique.
    relationships:
      - { to: OptionGroup, cardinality: "many-to-one", direction: "OptionChoice -> OptionGroup" }

  # ---------------- Ordering ----------------
  - name: Order
    owner: Ordering
    description: v1's order, unchanged in shape. Its lines now live in OrderLine.
    attributes:
      - { name: number, type: integer, required: true, unique: true }
      - { name: visitId, type: reference, required: true, references: Visit }
      - { name: status, type: enum, required: true, allowed_values: [PENDING, PREPARING, COMPLETED, CANCELLED] }
      - { name: idempotencyKey, type: text, required: true, unique: true }
      - { name: placedAt, type: timestamp, required: true }
      - { name: statusChangedAt, type: timestamp, required: true }
    constraints:
      - Holds 1 to 12 lines that are not removed when placed (FR5.5).
    relationships:
      - { to: Visit, cardinality: "many-to-one", direction: "Order -> Visit" }
      - { to: OrderLine, cardinality: "one-to-many", direction: "Order -> OrderLine" }

  - name: OrderLine
    owner: Ordering
    description: New. One line of an order, with its own id, so the same dish can appear on several lines.
    attributes:
      - { name: lineId, type: text, required: true, unique: true, description: "random for new lines; v1-<v1 line id> for copied lines" }
      - { name: orderNumber, type: reference, required: true, references: Order }
      - { name: menuItemId, type: reference, required: true, references: MenuItem }
      - { name: itemName, type: text, required: true, description: "copied at ordering" }
      - { name: priceCents, type: integer, required: true, min: 0, description: "the dish's price, copied at ordering" }
      - { name: unitPriceCents, type: integer, required: true, min: 0, description: "priceCents plus every LineOption's priceCents" }
      - { name: quantity, type: integer, required: true, min: 1, max: 20 }
      - { name: position, type: integer, required: true, description: "1, 2, ... in the order the lines were sent; a copied v1 line takes its place by v1 row id within its order; a swap's new line takes the next number" }
      - { name: specialRunId, type: reference, required: false, references: SpecialRun, description: "set when the line's dish was ordered (or swapped in) as a running special; portions come back only to this run (BR6.5)" }
      - { name: state, type: enum, required: true, allowed_values: [active, changed, removed], default: active }
      - { name: removedReason, type: enum, required: false, allowed_values: [unavailable, diner, swapped] }
      - { name: replacedByLineId, type: reference, required: false, references: OrderLine, description: "set on a line removed by a swap" }
      - { name: changedAt, type: timestamp, required: false }
      - { name: removedAt, type: timestamp, required: false }
    constraints:
      - removedReason and removedAt are set exactly when state is removed.
      - replacedByLineId is set exactly when removedReason is swapped.
      - lineTotalCents is derived, never stored - unitPriceCents x quantity, or 0 when removed.
    relationships:
      - { to: Order, cardinality: "many-to-one", direction: "OrderLine -> Order" }
      - { to: MenuItem, cardinality: "many-to-one", direction: "OrderLine -> MenuItem" }
      - { to: LineOption, cardinality: "one-to-many", direction: "OrderLine -> LineOption" }

  - name: LineOption
    owner: Ordering
    description: New. A chosen option of one line, with its copied names and price.
    attributes:
      - { name: lineId, type: reference, required: true, references: OrderLine }
      - { name: choiceId, type: text, required: true, description: "kept so U8's swap can carry it over" }
      - { name: groupName, type: text, required: true }
      - { name: choiceName, type: text, required: true }
      - { name: priceCents, type: integer, required: true, min: 0 }
      - { name: position, type: integer, required: true, description: "group order, then choice order, as on the Menu" }
    constraints:
      - (lineId, choiceId) is unique.
    relationships:
      - { to: OrderLine, cardinality: "many-to-one", direction: "LineOption -> OrderLine" }

  - name: LegacyOrderLine
    owner: Ordering
    description: v1's order-line rows, kept exactly as they were. Read once by the copy step, never written.
    attributes:
      - { name: id, type: integer, required: true, unique: true }
      - { name: orderNumber, type: reference, required: true, references: Order }
      - { name: menuItemId, type: reference, required: true, references: MenuItem }
      - { name: itemName, type: text, required: true }
      - { name: priceCents, type: integer, required: true }
      - { name: quantity, type: integer, required: true }
    relationships:
      - { to: Order, cardinality: "many-to-one", direction: "LegacyOrderLine -> Order" }

  # ---------------- StaffAccess ----------------
  - name: StaffSession
    owner: StaffAccess
    description: New. One staff sign-in on one browser.
    attributes:
      - { name: tokenHash, type: text, required: true, unique: true, description: "SHA-256 of the random token in the cookie; the token itself is never stored" }
      - { name: createdAt, type: timestamp, required: true }
      - { name: expiresAt, type: timestamp, required: true, description: "createdAt + 12 hours" }
      - { name: endedAt, type: timestamp, required: false, description: "set by Sign out or by signing in again on the same browser" }
    constraints:
      - A session is valid when endedAt is empty and now is before expiresAt.
    relationships: []

  - name: SignInAttempts
    owner: StaffAccess
    description: New. Wrong PINs in a row from one connection address.
    attributes:
      - { name: address, type: text, required: true, unique: true, description: "the connection's own address, no forwarded header" }
      - { name: failedInARow, type: integer, required: true, min: 0, max: 5, default: 0 }
      - { name: waitUntil, type: timestamp, required: false }
      - { name: updatedAt, type: timestamp, required: true }
    relationships: []

  # ---------------- Specials ----------------
  - name: SpecialRun
    owner: Specials
    description: New. One launch of a special dish.
    attributes:
      - { name: runId, type: text, required: true, unique: true }
      - { name: menuItemId, type: reference, required: true, references: MenuItem, constraints: "the dish has isSpecial true" }
      - { name: startedAt, type: timestamp, required: true }
      - { name: endsAt, type: timestamp, required: true, description: "startedAt + minutes (5 to 120)" }
      - { name: portionsTotal, type: integer, required: true, min: 1, max: 99 }
      - { name: portionsLeft, type: integer, required: true, min: 0 }
      - { name: endedAt, type: timestamp, required: false }
      - { name: endReason, type: enum, required: false, allowed_values: [sold-out, time-up, staff] }
    constraints:
      - At most one run has endedAt empty (FR7.5).
      - portionsLeft never exceeds portionsTotal.
    relationships:
      - { to: MenuItem, cardinality: "many-to-one", direction: "SpecialRun -> MenuItem" }

  # ---------------- Calls ----------------
  - name: TableCall
    owner: Calls
    description: New. A diner's "Call the waiter" or "Ask for the bill".
    attributes:
      - { name: callId, type: text, required: true, unique: true }
      - { name: tableId, type: integer, required: true, min: 1, max: 10 }
      - { name: visitId, type: reference, required: true, references: Visit }
      - { name: type, type: enum, required: true, allowed_values: [waiter, bill] }
      - { name: openedAt, type: timestamp, required: true }
      - { name: doneAt, type: timestamp, required: false }
      - { name: doneReason, type: enum, required: false, allowed_values: [staff, closed] }
    constraints:
      - At most one open call (doneAt empty) per visit and type (FR9.2).
    relationships:
      - { to: Visit, cardinality: "many-to-one", direction: "TableCall -> Visit" }

  # ---------------- DinerApp (on the phone) ----------------
  - name: Cart
    owner: DinerApp
    description: v1's cart, changed. Kept on the phone per table; lines now have their own ids and choices.
    attributes:
      - { name: tableId, type: integer, required: true }
      - { name: visitId, type: text, required: false }
      - { name: submissionKey, type: text, required: true, description: "v1's key, so a retried Place order is applied once" }
      - { name: lines, type: list of CartLine, required: true, constraints: "0 to 12 lines" }
    relationships:
      - { to: CartLine, cardinality: "one-to-many", direction: "Cart -> CartLine" }

  - name: CartLine
    owner: DinerApp
    description: New. One line in the cart.
    attributes:
      - { name: cartLineId, type: text, required: true, unique: true }
      - { name: itemId, type: text, required: true }
      - { name: quantity, type: integer, required: true, min: 1, max: 20 }
      - { name: choiceIds, type: list of text, required: true, default: "empty list" }
    relationships: []

  - name: AllergyProfile
    owner: DinerApp
    description: New. The phone's allergies, remembered across visits (storage key table-order:allergies).
    attributes:
      - { name: allergens, type: list of AllergenCode, required: true, default: "empty list", constraints: "unknown codes are dropped when read" }
    relationships: []
```

## Summary

- **Menu** gains allergens, preparation time and a special flag on each dish, plus **OptionGroup** and **OptionChoice**. Group keys (`spice`, `size`, `extras`) and choice ids (`spice:hot`) are the same on every dish that has them, so U8 can carry choices over on a swap.
- **Ordering** moves its lines to the new **OrderLine** table, with **LineOption** rows. v1's rows stay in **LegacyOrderLine**, which is read once and never written.
- **StaffAccess** keeps **StaffSession** (only the hash of each token) and **SignInAttempts** (per connection address).
- **Specials** keeps **SpecialRun**, with at most one running. **Calls** keeps **TableCall**, with at most one open per visit and type.
- On the phone, the **Cart** holds **CartLine**s with their own ids, and the **AllergyProfile** holds the phone's allergies.
- **AppMeta** records each one-time data step.

## Where the data is kept

The names are the ones Code Generation uses; every change only adds (FR13.2).
- **MenuItem:** v1's `menu_items` table gains the columns `allergens` (text, default empty), `prep_minutes` (integer, default 10) and `is_special` (integer, default 0). They are added by the `menu:1` data step, in the same transaction that fills them.
- **OptionGroup, OptionChoice:** new tables `option_groups` and `option_choices`.
- **OrderLine, LineOption:** new tables `order_lines_v2` and `line_options`. v1's `order_lines` table, with its rule of one line per dish per order, is the **LegacyOrderLine** and is never written again.
- **StaffSession, SignInAttempts, SpecialRun, TableCall:** new tables `staff_sessions`, `sign_in_attempts`, `special_runs` and `table_calls`.

## Dish facts and options (the data step and the seed) [Q5]

These are the values from the approved mockups. Prices are v1's.

| Dish | Category | Price | Prep | Allergens | Option groups |
|---|---|---|---|---|---|
| Tomato Bruschetta | Starters | $6.50 | 8 | gluten | Extras (any): No garlic +$0.00, Extra basil +$0.50 |
| Crispy Calamari | Starters | $8.00 | 10 | molluscs, gluten, eggs | none |
| Garden Soup | Starters | $5.50 | 6 | celery, gluten | none |
| Margherita Pizza | Mains | $12.00 | 14 | gluten, milk | Spice level (one): Mild, Medium, Hot; Extras (any): Extra cheese +$1.50, No basil +$0.00 |
| Chicken Burger | Mains | $13.50 | 15 | gluten, eggs, mustard, sesame | Spice level (one); Extras (any): No onions +$0.00, Extra cheese +$1.50, Add bacon +$2.00 |
| Mushroom Risotto | Mains | $14.00 | 18 | milk, celery | Spice level (one) |
| Chocolate Lava Cake | Desserts | $7.00 | 12 | gluten, eggs, milk, soya | none |
| Lemon Cheesecake | Desserts | $6.50 | 3 | gluten, eggs, milk | none |
| Vanilla Ice Cream | Desserts | $4.50 | 2 | milk, eggs | none |
| Fresh Lemonade | Drinks | $4.00 | 3 | none | Size (one): Regular, Large +$1.00 |
| Iced Coffee | Drinks | $4.50 | 3 | milk | Size (one): Regular, Large +$1.00 |
| Sparkling Water | Drinks | $3.00 | 1 | none | Size (one): Small, Large +$1.00 |
| ★ Truffle Tagliatelle (special) | Mains | $16.00 | 15 | gluten, eggs, milk | Spice level (one); Extras (any): Extra parmesan +$1.50 |
| ★ Spiced Lamb Flatbread (special) | Mains | $15.00 | 14 | gluten, sesame, milk | Spice level (one) |
| ★ Mango Passion Pavlova (special) | Desserts | $8.50 | 5 | eggs, milk | none |

Spice level choices are Mild, Medium and Hot, each +$0.00, with Mild first. The special dishes' ids are `truffle-tagliatelle`, `spiced-lamb-flatbread` and `mango-passion-pavlova`, and their pictures are emoji, like v1's dishes (🍝, 🫓, 🥭).

## Assumptions & Open Questions

None.
