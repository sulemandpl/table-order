# Entities: U6 `u6-diner-extras`

U6 stores nothing new on the server or on the phone. It reads data U5 owns (the dishes with their allergens and running special, the running special itself, the phone's allergies, the orders and their live status changes) and shows it. The entities below are the screen-side views U6 works out from that data, so their shape and limits are pinned down before code. The entities they read are listed under `reads`, with the component that owns them.

## Sources

- The Unit and its stories: `inception/units-generation/unit-of-work.md` (U6), `inception/units-generation/unit-of-work-story-map.md`, `inception/user-stories/stories.md` (US4.2, US4.3, US5.1 to US5.4, US7.1).
- Requirements FR2.1, FR2.3, FR6.2 to FR6.4, FR7.1 to FR7.5, NFR1, NFR3, NFR8 (`inception/requirements-analysis/requirements.md`).
- The component catalogue (`inception/domain-design/components.md`: DinerApp, StaffApp, Specials) and the contracts C9, C11, C13 and C15 (`inception/contract-design/contract-summary.md`).
- The approved interaction spec and mockups (`inception/refined-mockups/interaction-spec.md`, `mockups/menu.html`, `cart.html`, `specials.html`).
- The team's answers in `functional-design-questions.md`: [Q1] to [Q7].

```yaml
reads:
  - { entity: MenuItem, owner: Menu (U5), through: "GET /api/menu (C9) and GET /api/specials (C11)", fields: "id, categoryId, name, description, priceCents, image, soldOut, allergens, prepMinutes, optionGroups, special" }
  - { entity: SpecialRun, owner: Specials (U5), through: "C9 MenuItem.special, C11 SpecialRun, C13 special.* events", fields: "runId, itemId, name, startedAt, endsAt, portions, left" }
  - { entity: AllergyProfile, owner: DinerApp (U5), through: "allergyStore.ts useAllergies() (C15)", fields: "allergens" }
  - { entity: Cart, owner: DinerApp (U5), through: "cartStore.ts and the cart-add-notice lines (C15)", fields: "tableId, visitId, lines [cartLineId, itemId, quantity, choiceIds]" }
  - { entity: Order, owner: Ordering (U5), through: "C13 order.status_changed", fields: "number, tableId, status" }

entities:
  - name: AllergyMarkView
    owner: DinerApp (U6)
    description: The mark one dish shows on one phone; worked out each time the dish or the phone's allergies change, never stored.
    attributes:
      - { name: itemId, type: reference, required: true, references: MenuItem }
      - { name: matches, type: list of AllergenCode, required: true, constraints: "the phone's allergens the dish contains; each once" }
      - { name: text, type: text, required: true, description: "\"Contains \" then the matches' names in lower case, alphabetical, joined by \", \"; e.g. \"Contains eggs, milk\"" }
    constraints:
      - Shown only when matches is not empty; with no allergies set, or a dish with none of them, nothing is shown.
      - The words and the 🛡 icon carry the meaning; colour and the outline only add to it.
    relationships:
      - { to: MenuItem, cardinality: "many to one", direction: "a mark describes one dish" }
      - { to: AllergyProfile, cardinality: "many to one", direction: "a mark is computed from the phone's one profile" }

  - name: UnsafeDishWarning
    owner: DinerApp (U6)
    description: The warning shown at "Place order" when the cart holds a dish with one of the phone's allergens.
    attributes:
      - { name: tableId, type: integer, required: true }
      - { name: dishes, type: list of UnsafeDish, required: true, min: 1, constraints: "one entry per unsafe dish, in cart order, even when the dish is on several lines" }
      - { name: title, type: text, required: true, allowed: ["This order has something you're allergic to"] }
      - { name: confirmLabel, type: text, required: true, allowed: ["Order anyway"] }
      - { name: cancelLabel, type: text, required: true, allowed: ["Go back"] }
    constraints:
      - Exists only for the 'place' action; the 'add' action never produces one [Q4].
      - Lines whose dish is no longer on the Menu, or is sold out, are not sent and so are not counted.
    relationships:
      - { to: Cart, cardinality: "one to one", direction: "a warning describes one placing of one cart" }

  - name: UnsafeDish
    owner: DinerApp (U6)
    description: One unsafe dish named in the warning.
    attributes:
      - { name: itemId, type: reference, required: true, references: MenuItem }
      - { name: name, type: text, required: true }
      - { name: matches, type: list of AllergenCode, required: true, min: 1 }
      - { name: text, type: text, required: true, description: "\"<name> contains <names in lower case, alphabetical>\", e.g. \"Iced Coffee contains milk\"" }
    constraints: []
    relationships:
      - { to: UnsafeDishWarning, cardinality: "many to one", direction: "part of one warning" }

  - name: SpecialCardView
    owner: DinerApp (U6)
    description: The running special as the Menu's top card and its "★ Special" pill show it. Worked out once per Menu screen by U6's useRunningSpecial(menu) hook, which U5's Menu calls and passes to the menu-top mount point as { tableId, special, onAdd }; null while no special runs.
    attributes:
      - { name: runId, type: text, required: true }
      - { name: item, type: reference, required: true, references: MenuItem, description: "the special dish, with its picture, name, description, price, options and allergens" }
      - { name: endsAt, type: timestamp, required: true }
      - { name: left, type: integer, required: true, min: 0, max: 99 }
      - { name: remainingSeconds, type: integer, required: true, min: 0, description: "endsAt minus the phone's clock, whole seconds, never below 0" }
      - { name: countdownText, type: text, required: true, description: "minutes and seconds, \"m:ss\" under an hour and \"h:mm:ss\" from an hour, e.g. \"24:12\"" }
      - { name: countdownLabel, type: text, required: true, description: "for screen readers: \"<m> minutes left\", whole minutes rounded up" }
      - { name: leftText, type: text, required: true, description: "\"🍽 <left> left\"" }
      - { name: visible, type: boolean, required: true, description: "true while the run is on the Menu, left > 0 and remainingSeconds > 0" }
    constraints:
      - At most one at a time, because only one special runs (FR7.5).
      - A change of left is taken only from an event naming the same runId.
    relationships:
      - { to: SpecialRun, cardinality: "one to one", direction: "views one run" }
      - { to: MenuItem, cardinality: "many to one", direction: "shows one special dish" }

  - name: ReadyBanner
    owner: DinerApp (U6)
    description: One "order is ready" banner on one phone.
    attributes:
      - { name: orderNumber, type: integer, required: true, min: 1 }
      - { name: text, type: text, required: true, description: "\"Order #<number> is ready\"" }
      - { name: shownAt, type: timestamp, required: true }
      - { name: hidesAt, type: timestamp, required: true, description: "shownAt + 8 seconds" }
    constraints:
      - At most one banner per order number on a phone at a time.
      - Lives only in the open page; a reload starts with none.
    relationships:
      - { to: Order, cardinality: "many to one", direction: "announces one order of this table" }
      - { to: ReadyBannerStack, cardinality: "many to one", direction: "held in the phone's one stack" }

  - name: ReadyBannerStack
    owner: DinerApp (U6)
    description: The banners on one phone, newest on top.
    attributes:
      - { name: tableId, type: integer, required: true }
      - { name: banners, type: list of ReadyBanner, required: true, default: "empty list", constraints: "newest first" }
    constraints:
      - Sits in the app-overlay mount point, under the header and above the tab's content; never over the bottom tab bar.
    relationships: []

  - name: SpecialLaunchDraft
    owner: StaffApp (U6)
    description: What a staff member has chosen on the Specials screen before pressing Launch.
    attributes:
      - { name: itemId, type: reference, required: true, references: MenuItem, constraints: "one of the special dishes from GET /api/specials; the first at the start [Q7]" }
      - { name: minutes, type: integer, required: true, min: 5, max: 120, default: 30 }
      - { name: portions, type: integer, required: true, min: 1, max: 99, default: 10 }
      - { name: fieldErrors, type: "map of field to text", required: true, default: "empty", description: "\"The time must be 5 to 120 minutes.\", \"The portions must be 1 to 99.\"" }
      - { name: sending, type: boolean, required: true, default: false }
    constraints:
      - Launch is sent only when fieldErrors is empty and sending is false.
      - Whole numbers only; an empty or non-number field is out of range.
    relationships:
      - { to: MenuItem, cardinality: "many to one", direction: "names the special dish to launch" }

  - name: RunningSpecialView
    owner: StaffApp (U6)
    description: The running special as the Specials screen shows it.
    attributes:
      - { name: run, type: reference, required: true, references: SpecialRun }
      - { name: timeLeftText, type: text, required: true, description: "same format as SpecialCardView.countdownText" }
      - { name: leftText, type: text, required: true, description: "\"Portions left of <portions>\" under the number left" }
      - { name: ordered, type: integer, required: true, min: 0, description: "portions - left" }
      - { name: ending, type: boolean, required: true, default: false, description: "true while \"End it\" is being sent [Q1]" }
    constraints:
      - Exists only while a special runs; when it ends the screen goes back to the launch draft.
    relationships:
      - { to: SpecialRun, cardinality: "one to one", direction: "views the running run" }
```

## Summary

| Entity | Where | What it is |
|---|---|---|
| AllergyMarkView | Phone, Menu cards and special card | "🛡 Contains …" for one dish, from the phone's allergies |
| UnsafeDishWarning, UnsafeDish | Phone, Cart at "Place order" | The dialog naming each unsafe dish and its allergens |
| SpecialCardView | Phone, top of the Menu and the "★ Special" pill | The running special with countdown and portions left |
| ReadyBanner, ReadyBannerStack | Phone, under the header on every diner tab | "Order #<n> is ready", 8 seconds or until dismissed |
| SpecialLaunchDraft | Staff browser, Specials screen | The chosen special, time and portions before Launch |
| RunningSpecialView | Staff browser, Specials screen | Time left, portions left and ordered, with "End special now" |

## Where the data is kept

Nothing new is kept. The phone's allergies stay in U5's allergy store (`table-order:allergies`), the cart in U5's cart store, and the special and orders on the server. Every U6 view is worked out again from those whenever they change, so a reload or a reconnect can never show a stale mark, card or banner.

## Assumptions & Open Questions

None.
