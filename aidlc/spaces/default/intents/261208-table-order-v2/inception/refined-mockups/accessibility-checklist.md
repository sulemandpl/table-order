# Accessibility Checklist: Table Order v2

How the new and changed screens meet WCAG 2.1 AA (NFR3). v1's checklist still applies to everything v1 built; this list adds what v2 brings in.

## Sources

- Initial description: "Build Table Order v2 from ideas/table-order-v2/IDEA.md" (keyboard access, 44 px touch areas and reduced motion stay). [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Sheets, FAB, dialog, smileys, PIN pad and staff marks as chosen in [Q2] [Q3] [Q6] [Q8] [Q10] [Q11] [Q12] [Q13]; Sales chart plus table [Q14].
- NFR3 and NFR6 from `inception/requirements-analysis/requirements.md`.

## Perceivable

- [ ] Text contrast is at least 4.5:1 and UI parts at least 3:1; the measured pairs are in `design-system-mapping.md` (lowest: 4.6:1, ok text on its soft green).
- [ ] Gold is used only for decoration; special text uses gold-ink (6.5:1).
- [ ] No meaning is carried by colour alone: the allergy outline comes with "Contains <allergen>"; waiting chips say "Waiting long" or "Late"; the swapped line says "Changed"; the removed line says "Removed" and is struck through.
- [ ] Dish illustrations are decorative (`alt=""`); the dish name next to them is the text.
- [ ] Smileys always carry their word: Happy, Neutral, Unhappy.
- [ ] The Sales chart has a text label pointing to the table below, which holds every figure.
- [ ] Text resizes to 200% without loss; sheets scroll inside.

## Operable

- [ ] Every touch target is at least 44 × 44 px, including the "+ Add" pill, sheet close, stepper buttons, smileys (56 × 52), PIN keys (72 × 56), the 🛎 button (56) and the kitchen marks (28 px look, 44 px touch area).
- [ ] Everything works by keyboard: the options sheet, the service sheet, the allergen grid, the recovery sheet and its fold bar, the warning dialog, smiley groups (arrows), the PIN (digits, Backspace, Enter), staff tabs, marks, Done, the chime switch, the launch form and Sales day links.
- [ ] Sheets and dialogs trap focus while open, close with Escape (the recovery sheet folds), and give focus back to what opened them.
- [ ] Countdowns never time a person out without a way to act: the recovery offer runs 5 minutes and its result is stated in advance ("the dish is removed" or "stays on your order").
- [ ] The PIN wait of 30 seconds is shown as a live countdown.
- [ ] The ready banner hides itself after 8 seconds, but nothing depends on reading it in time: it is announced to screen readers when it appears, it can be dismissed with a 44 px button, and My orders keeps showing the order as Completed afterwards.
- [ ] Motion stops under reduced motion: sheet rise, banner drop, special pop-in, ticket glow, call pulse, PIN shake and smooth scrolling.
- [ ] Nothing flashes more than three times a second.

## Understandable

- [ ] Every error says what happened and what to do: out-of-range values, "Only 2 … are left", the 12-line limit, a wrong PIN with tries left.
- [ ] The allergy dialog puts the safe choice, "Go back", first and focused.
- [ ] Form fields have visible labels and range hints ("5 to 120 minutes", "1 to 99").
- [ ] Words match across screens: "Changed", "Removed: unavailable", "Sold out".

## Robust

- [ ] Sheets are `dialog` with `aria-modal`; the allergy warning is `alertdialog`.
- [ ] Option groups are `radiogroup` or `group` with a legend; smileys are a `radiogroup` per dish.
- [ ] The staff tabs are a `nav` with `aria-current="page"`; the chime control is a `switch`.
- [ ] Live messages: ready banner, "Staff are on the way", special arrival and end, new orders and calls are `status` (polite); a recovery offer's arrival and PIN errors are `alert`. Countdowns are not announced each second.
- [ ] The PIN is a real `input type="password" inputmode="numeric"` labelled "Staff PIN".

## How It Is Tested

- Each Unit's Playwright tests include an axe check of every screen state it builds, failing on any serious or critical issue.
- Build and Test adds the keyboard-only test of the whole journey (NFR6), now including options, allergies, a recovery answer, a rating, the PIN and a special launch.
- Reduced motion is checked by running one spec with `reducedMotion: "reduce"` and asserting no running animations.

## Assumptions & Open Questions

- The axe check uses `@axe-core/playwright`, added as a dev dependency by the first Unit that builds screens.
- Staff screens are designed for 1024 px and up, as in v1; narrower staff layouts are not checked.
