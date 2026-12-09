# Design System Mapping: Table Order v2

The diner screens get the new "Warm premium" design system, written down once in `mockups/design-system.css` (FR12.1). The first v2 Unit that builds screens copies these values into the app as CSS custom properties, and every changed diner screen uses only them. The staff screens keep v1's design file unchanged; their additions in `mockups/staff-additions.css` use v1's values.

## Sources

- Initial description: "Build Table Order v2 from ideas/table-order-v2/IDEA.md" (a small design system, made once). [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Warm premium look [Q1]; drawn illustrations [Q5]; staff screens in v1's colours [Q4].
- FR12.1 to FR12.4 and NFR3 from `inception/requirements-analysis/requirements.md`.

## Tokens

### Colour

| Token | Value | Used for | Contrast |
|---|---|---|---|
| `--cream` | #fbf6ee | Page background | — |
| `--surface` | #ffffff | Cards, sheets | — |
| `--surface-2` | #f5ede1 | Steppers, quiet fills | — |
| `--line` | #eadfce | Borders, dividers | decoration |
| `--ink` | #221c17 | Main text | 15.7:1 on cream |
| `--muted` | #6b5f55 | Secondary text | 5.8:1 on cream |
| `--accent` / `--accent-hover` | #a4441f / #8a3818 | "+ Add", active pill, links, focus ring | 6.1:1 white on accent; 5.7:1 as text on cream |
| `--accent-soft` | #f6e4d9 | Selected choice background | — |
| `--charcoal` / `--charcoal-hover` | #2a2420 / #3b332d | Main buttons (Place order, View cart, Add to cart) | 15.3:1 white on charcoal |
| `--gold` | #b8892e | Special star, ring (decoration only) | not used for text |
| `--gold-ink` / `--gold-soft` | #6f5110 / #fbf1da | Special text on its tint | 6.5:1 |
| `--danger` / `--danger-soft` | #a3302a / #fbe9e7 | Allergy mark, errors | 5.9:1 on soft |
| `--warn` / `--warn-soft` | #8a5300 / #fdf1dc | Pending, recovery countdown, fold bar | 5.7:1 on soft |
| `--ok` / `--ok-soft` | #1e7a43 / #e2f3e8 | Completed, ready banner | 4.6:1 on soft |
| `--info` / `--info-soft` | #1f5fad / #e3eefb | Preparing, Changed chip | 5.4:1 on soft |
| `--cancelled` / `--cancelled-bg` | #5e5953 / #eeecea | Cancelled, removed | 5.9:1 |
| `--tint-starters`, `--tint-mains`, `--tint-desserts`, `--tint-drinks`, `--tint-special` | #fbe7dc, #f6e7cf, #f7e1e6, #e2efe9, #fbf1da | Illustration backgrounds | decoration |

### Type, Spacing, Shape and Motion

| Token | Value | Used for |
|---|---|---|
| `--font-display` | "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif | Screen titles, section headings, order numbers, sheet titles |
| `--font-text` | "Inter", "Segoe UI", system-ui, Roboto, Arial, sans-serif | Everything else |
| `--fs-12` … `--fs-34` | 12, 14, 16, 18, 22, 28, 34 px | Type scale; body 16, descriptions 14, chips 12, titles 28 |
| `--sp-1` … `--sp-10` | 4, 8, 12, 16, 20, 24, 32, 40 px | Spacing on a 4 px grid |
| `--r-s`, `--r-m`, `--r-l`, `--r-xl`, `--r-pill` | 8, 12, 18, 24, 999 px | Chips, choices, cards, sheets, pills |
| `--sh-1`, `--sh-2`, `--sh-3` | Layered warm shadows | Cards, raised cards and the FAB, sheets and dialogs |
| `--frost` | rgba(251,246,238,.84) with backdrop blur | Sticky header, pills bar, place bar, tab bar |
| `--ease`, `--t-fast`, `--t-base`, `--t-slow` | cubic-bezier(.2,.7,.3,1); .15 s, .22 s, .35 s | Press, hover, sheet rise |

Every animation and transition is turned off under `prefers-reduced-motion: reduce`, and smooth scrolling becomes instant.

## Components to Build (React)

| Component | CSS in the mockup | Screens | Notes |
|---|---|---|---|
| AppShell (diner) | `.d-header`, `.table-badge`, `.d-main`, `.tabbar`, `.tab`, `.badge` | Menu, Cart, My orders | v1's structure, new tokens |
| CategoryPills | `.pills`, `.pill` | Menu | Adds the "★ Special" pill |
| MenuItemCard, AddPill | `.item`, `.art`, `.price`, `.add`, `.incart` | Menu | 80 px illustration on its category tint |
| AllergyMark | `.allergy` | Menu, options sheet, special card | — |
| SpecialCard | `.special-card`, `.countdown`, `.left-count`, `.chip-special` | Menu | Gold ring |
| BottomSheet | `.sheet`, `.sheet-scrim`, `.close-x` | Options, service, allergies, recovery | One shared sheet |
| OptionsSheet | `.opt-hero`, `.choice`, `.qty-row` | Menu | — |
| AllergenGrid | `.allergen-grid` | My allergies | 14 checkboxes |
| ServiceFab | `.fab`, `.fab-row`, `.svc` | Every diner tab | 56 px |
| RecoverySheet, FoldBar | `.recover-head`, `.timer`, `.alt`, `.filtered-note`, `.fold-bar` | Every diner tab | — |
| ReadyBanner | `.ready-banner` | Every diner tab | — |
| CartLine, Stepper, PlaceBar | `.line`, `.stepper`, `.totals`, `.place-bar`, `.summary`, `.dock` | Cart, Menu | Options listed under the name |
| Dialog | `.dialog`, `.scrim` | Allergy warning | — |
| OrderCard, StatusChip, Progress | `.order`, `.chip-*`, `.progress`, `.cancel-btn` | My orders | Adds `.chip-changed`, `.chip-removed` |
| ClosedCard, SmileyRating | `.closed-card`, `.rate`, `.rate-row`, `.smileys`, `.smiley` | My orders | — |
| Notice, Banner, EmptyState, Skeleton | `.notice-*`, `.banner-offline`, `.empty`, `.skel` | All | v1's behaviour |
| Button | `.btn-primary` (charcoal), `.btn-accent`, `.btn-secondary`, `.btn-ghost`, `.btn-block` | All | — |
| DishArt | `art/*.svg` | All | 15 drawn SVGs, served from the app's static files |

Staff additions (v1 values, `staff-additions.css`): StaffNav (`.s-header.with-nav`, `.s-nav`, `.signout`), LineMarks (`.mark-btn`), WaitChip (`.chip-long`, `.chip-late`), CallChip (`.calls`, `.tcard.calling`), ChimeSwitch, PinPad (`.pin-card`, `.dots`, `.keypad`), SpecialPicker and LaunchForm (`.sp-grid`, `.sp-card`, `.launch`, `.field`, `.running`, `.big-stats`), SalesChart and DataTable (`.chart`, `.data`, `.row-link`, `.na`), RankList (`.rank-wrap`, `.rank`).

## Layout Containers

| Container | Rule |
|---|---|
| Diner column | Full width up to 560 px, centred above that; 16 px side padding |
| Bottom area | Tab bar fixed at the bottom; place bar or fold bar just above it; 🛎 16 px above those, 16 px from the right |
| Sheets | From the bottom, up to 88% of the height, 24 px top radius |
| Staff page | v1's `s-main`, 1024 px and up; data pages in white panels with 18 px radius |

## Money and Numbers

- Money shows as `$12.00`, with tabular figures so prices line up; totals always add option price changes.
- Option price changes show as `+$1.50`, or `+$0.00` for free choices.
- Times show as `m:ss` for countdowns and `<n> min` for waits; dates on Sales as `Tue 8 Dec`.

## Assumptions & Open Questions

- The display font falls back to Georgia where Iowan Old Style or Palatino is missing; no web font is downloaded, so the app still works offline on the restaurant's network.
- The diner tokens live in their own file in the app (for example `src/styles/tokens.css`); v1's staff stylesheet is not touched.
