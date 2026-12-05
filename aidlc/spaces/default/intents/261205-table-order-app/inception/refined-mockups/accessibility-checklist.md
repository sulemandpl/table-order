# Accessibility Checklist

Target: WCAG 2.1 Level AA for all five screens. This checklist covers NFR6 from `requirements.md`: every function works with the keyboard alone, contrast meets AA, status is never shown by colour alone, and touch targets are at least 44 px. Each line says how the mockups meet the target. Build and Test checks it with a keyboard-only test of the whole journey, in Chromium, Chrome and WebKit.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Status colours always come with a word and an icon. [Q1]
- The Menu availability panel. [Q3]

## Perceivable

| Check | How the design meets it | Screens | Status |
|---|---|---|---|
| Text contrast is at least 4.5:1 | Body #2B2622 on #FAF7F2 is 14.2:1; secondary #6B625A is 5.5:1; every status pair is 4.6:1 or more (see `design-system-mapping.md`) | All | Designed |
| Text on buttons is at least 4.5:1 | White on terracotta is 5.0:1, on blue 6.4:1, on green 5.4:1; disabled is 4.7:1 | All | Designed |
| UI parts are at least 3:1 | Focus ring #B4532A on off-white is 4.7:1; switch tracks and pill borders are paired with text | All | Designed |
| Status is never colour alone | Every status is an icon plus a word: ⏳ Pending, 🍳 Preparing, ✓ Completed, ✕ Cancelled, ★ New, ○ Free, ⊘ Sold out. Progress bars are extra, never the only sign | My orders, Kitchen board, Table bill, Menu | Designed |
| Images have text | Each item image is `role="img"` with the item's name; decorative icons are `aria-hidden` | Menu, Cart | Designed |
| The page language is set | `<html lang="en">` | All | Designed |
| Headings are in order | One `h1` per screen ("Menu", "Your cart", "My orders", "Kitchen board", "Table 3 bill"), `h2` for categories, tables and orders, `h3` for items | All | Designed |
| Data tables are real tables | The bill uses `<table>` with `<th>` headers | Table bill | Designed |
| Zoom to 200% works | Relative layout, wrapping text, no fixed heights except the mockup's phone frame | All | Specified, proven at Build and Test |

## Operable

| Check | How the design meets it | Screens | Status |
|---|---|---|---|
| Everything works by keyboard | Native links, buttons and checkboxes only; no click-only elements | All | Designed |
| Focus is always visible | A 3 px terracotta outline with 2 px offset on `:focus-visible`; never removed | All | Designed |
| Skip link | "Skip to the menu / your cart / your orders / the tables / the bill" is the first focusable element | All | Designed |
| Tab order follows the layout | Header, then pills, content, the bar above the tabs, then the tab bar (diner); header, then cards row by row, each card's controls top to bottom (staff) | All | Designed |
| No keyboard trap | The close dialog traps focus only while open; the availability panel is not modal and Tab can leave it; Escape closes either and focus returns to the button that opened it | Kitchen board, Table bill | Specified, proven at Build and Test |
| Category pills by keyboard | Enter scrolls to the category and moves focus to its heading | Menu | Shown in `menu.html`, proven at Build and Test |
| Switch by keyboard | Space toggles Sold out; `role="switch"` | Kitchen board | Designed |
| Touch targets are at least 44 × 44 px | Tabs 52 px; pills, stepper, Remove, Cancel order, move buttons, Open bill and the close icon are 44 px; main buttons 48 to 52 px; "+ Add" looks 32 px with a 44 px touch area | All | Designed |
| Targets are spaced | At least 6 to 8 px between adjacent controls | All | Designed |
| No timing traps | No time limits. The board toast is informative only and the board already shows the result | Kitchen board | Designed |
| Motion can be turned off | `prefers-reduced-motion: reduce` stops all animation, transitions and smooth scrolling | All | Designed |
| Nothing flashes | The new-order glow pulses twice, slowly (1.6 s) | Kitchen board | Designed |

## Understandable

| Check | How the design meets it | Screens | Status |
|---|---|---|---|
| Errors say what happened and what to do | "Your order wasn't placed… try again", "<Item> just sold out… press Place order again", "Table 2 wasn't closed: new order #19…" | Cart, My orders, Kitchen board, Table bill | Designed |
| Disabled actions explain why | "Add an item to place an order.", "20 is the most per item", "You can close the table once every order is Completed or Cancelled.", "There is nothing to close" (linked with `aria-describedby`) | Cart, Table bill | Designed |
| Destructive action is confirmed | "Close Table 2?" names the table and what happens; focus starts on Cancel | Table bill | Specified, proven at Build and Test |
| Navigation is consistent | The same tab bar on every diner screen; the same header on both staff screens | All | Designed |
| No surprise context change | Live updates change content in place; nothing moves focus or navigates by itself | All | Designed |

## Robust

| Check | How the design meets it | Screens | Status |
|---|---|---|---|
| Landmarks | `header`, `nav` (labelled "Diner" and "Menu categories"), `main`, `aside` | All | Designed |
| Live changes are announced | The order lists and board are `aria-live="polite"`; errors and races are `role="alert"`; reconnecting is `role="status"` | All | Designed |
| Current place is exposed | `aria-current="page"` on the tab, `aria-current="true"` on the active pill | Menu, Cart, My orders | Designed |
| Counts are read out | The Cart badge has hidden text ", 4 items" | Diner screens | Designed |
| Dialogs are marked | The close confirmation is `role="alertdialog" aria-modal="true"`; the availability panel is a labelled region beside the board | Kitchen board, Table bill | Designed |
| Menu text is shown as text | Names and descriptions are rendered as text, never as markup (NFR5) | Menu, Cart, Bill | Build |

"Designed" means the mockups show it in their markup and CSS. "Specified, proven at Build and Test" means static HTML cannot show it (focus trap, focus return, zoom), so the keyboard-only test and the zoom check prove it in the built app.

## How It Is Tested

1. Build and Test adds a keyboard-only Playwright test of the whole journey: browse, add, place, follow, cancel, move on the board, mark sold out, open the bill, close the table.
2. Each Unit's mockup-match spec checks the status words and labels in the "Text the App Must Match" table of `interaction-spec.md`.
3. The browsers are Chromium, the installed Google Chrome, and WebKit.

## Assumptions & Open Questions

- Emoji icons sit next to words and are hidden from screen readers, so assistive technology reads only the word.
