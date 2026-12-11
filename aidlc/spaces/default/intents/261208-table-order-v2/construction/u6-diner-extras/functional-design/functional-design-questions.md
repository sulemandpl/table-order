# Functional Design: Questions for U6 `u6-diner-extras`

U6 adds the diner-side extras on top of U5: allergy marks on the Menu, the warning before an unsafe order, the chef's special card on the Menu, the order-ready banner, and the staff Specials screen. Its stories are US4.2, US4.3, US5.1 to US5.4 and US7.1. It adds no server part: the Specials API, the allergy store and the live events are U5's (C9, C11, C13, C15).

Already settled, and not asked again: the routes, error codes and event names (Contract Design C9, C11, C13); the mount points U6 fills (`menu-top`, `menu-card`, `cart-add-notice`, `app-overlay`) and the staff tabs folder (C15); the 5 to 120 minutes and 1 to 99 portions limits and "one special at a time" (FR7.1, FR7.5); the ready banner's place, 8 seconds and "no sound" (FR2.1, Refined Mockups); the warning dialog's "Go back" first (Refined Mockups Q10); the special dishes and their facts (U5 Functional Design Q5).

This stage may ask up to 2 questions for this Unit, and only for a gap the earlier answers leave open. It found two.

## Q1. [Product] Can staff end a running special early from the Specials screen?

Units Generation lists "end it" on the Specials screen, and U5 already built the server's "end the running special now" (C11), but the approved Specials mockup's "Special running" state has no End button: it says the special leaves the Menu when portions or time run out. Without an End button, a special launched by mistake runs until its time or portions are gone.

A. Yes: the running card gets an "End special now" button. It asks once ("End Truffle Tagliatelle now? It leaves every Menu at once.") with "End it" and "Keep running"; ending takes it off every Menu within 2 seconds, and Cart lines holding it say "No longer available", as when its time runs out. The button is left out of the mockup-match comparison and listed. (Recommended)
B. No: a special ends only when its portions or time run out, exactly as the mockup shows. U5's end route stays unused by the screens.
X. Other (please specify)

[Answer]: A

## Q2. [Architect] Three special-related parts of the mockups have no mount point in U5's screens. How does U6 build them?

U5 gave U6 mount points for the special card (`menu-top`, which receives only the table number), the allergy mark, the warning and the banner. Three things in the approved mockups fall outside them:
- the special card's "+ Add", which must go through the same path as any dish's "+ Add" (the options sheet for a dish with options, the unsafe-dish warning, the 12-line limit);
- the "★ Special" pill at the start of the sticky category pills, which scrolls to the special card;
- the Cart line of a special that has ended, which the mockup words "No longer available" (U5's Cart says "Sold out" for any dish no longer on the Menu).

A. U6 makes three small, additive changes in two of U5's files: the Menu screen passes an "add this dish" action to the `menu-top` mount point and shows the "★ Special" pill while a special runs; the Cart line shows "No longer available" instead of "Sold out" when the missing dish was a special. No v1 file changes; none of the Units built alongside U6 (U7, U8, U9) edits these two files. The changes are listed in U6's `code-summary.md`. (Recommended)
B. U6 touches no U5 file: the special card's "+ Add" scrolls to the special dish's own card in its category and the diner adds it there; there is no "★ Special" pill; an ended special's Cart line keeps "Sold out". The three differences are left out of the mockup-match comparison and listed.
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

The design also takes these choices. Accept them as a list, or turn them into questions.

- **Allergy mark** (FR6.2, AC4.2.1 to AC4.2.4): "🛡 Contains <allergens>", naming every chosen allergen the dish contains, in lower case and alphabetical order, for example "Contains eggs, milk". It shows on every Menu card (special dishes included) and on the special card. The options sheet shows no mark of its own: it has no mount point, and the dish's card under it already shows the mark. With no allergies set, nothing shows (FR6.4).
- **Warning before an unsafe order** (FR6.3, AC4.3.1 to AC4.3.4): the warning shows only at "Place order", never when a dish is added, because the mark is already on the card. It names each unsafe dish once, with its allergens. Lines of a dish no longer on the Menu are left out, because they are not sent. "Go back" places nothing and leaves the cart as it was; "Order anyway" places the order as usual.
- **Special card** (FR7.2 to FR7.4): it shows the dish's picture, name, description, price, the countdown as minutes and seconds ticking every second, and "🍽 <n> left". The number left follows `special.portions_changed`. When the countdown reaches 0:00 on the phone, the card hides at once, without waiting for the server's `special.ended`. After a lost connection, the Menu's own reload (U5) brings the card back or takes it away.
- **Ready banner** (FR2.1, AC7.1.1 to AC7.1.3): every phone at the table shows "Order #<n> is ready" when one of the table's orders turns Completed, whichever diner tab is open. Several banners stack, newest on top, each closable on its own; each goes after 8 seconds or when dismissed. The phone vibrates once for 200 ms where it can; no sound plays. A page opened after the order was completed shows no banner; My orders still shows it Completed, as in v1.
- **Specials screen** (FR7.1, FR7.5, AC5.1.1 to AC5.1.4): a "★ Specials" staff tab at `/staff/specials`, after Kitchen board. It lists the special dishes as cards with picture, category, price, preparation time and allergens; the first is picked at the start. Time starts at 30 minutes and portions at 10. An out-of-range value is shown under its field and checked on the screen before anything is sent, and again by the server. While a special runs, the screen shows "Time left", "Portions left of <n>" and "Ordered", updated live; when it ends, the screen goes back to choosing. A launch refused because another runs shows "<name> is already running" with the running one.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B

## Follow-up Questions

The team turned the assumptions above into questions.

## Q3. [Product] How does the allergy mark read, and where does it show?

The mark must name every chosen allergen a dish contains and never rely on colour alone (FR6.2, AC4.2.2, AC4.2.4). The approved Menu mockup shows "Contains eggs, milk".

A. "🛡 Contains <allergens>", in lower case and alphabetical order (for example "Contains eggs, milk"), on every Menu card, special dishes included, and on the special card. The options sheet shows no mark of its own: it has no mount point, and the dish's card under it already shows the mark. (Recommended)
B. The same words, but in the order of the "My allergies" sheet (Celery, Gluten, … Sulphites) rather than alphabetical.
C. As A, and U6 also adds the mark inside the options sheet, which means a fourth small change in a U5 file.
X. Other (please specify)

[Answer]: A

## Q4. [Product] When does the unsafe-dish warning appear?

FR6.3 asks for the warning before an order holding an unsafe dish is placed. U5's mount point can also stop a dish at the moment it is added.

A. Only at "Place order". It names each unsafe dish once, with its allergens; lines of a dish no longer on the Menu are left out because they are not sent. "Go back" places nothing and leaves the cart as it was; "Order anyway" places the order as usual. (Recommended)
B. Both when an unsafe dish is added and again at "Place order".
X. Other (please specify)

[Answer]: A

## Q5. [Product] How does the special card count down, and when does it disappear?

The countdown must show a minute less each minute (AC5.2.3), and the card must leave every Menu within 2 seconds of the end (AC5.4.1, AC5.4.2).

A. Minutes and seconds ticking every second, with "🍽 <n> left" updated by each live portions change. At 0:00 on the phone the card hides at once, without waiting for the server's end message. After a lost connection, the Menu's own reload brings the card back or takes it away. (Recommended)
B. Whole minutes only ("24 min left"), updated once a minute; the card hides only when the server's end message arrives.
X. Other (please specify)

[Answer]: A

## Q6. [Product] Who sees the ready banner, and how long does it stay?

FR2.1: a banner naming the order number on whichever diner tab is open, a brief vibration where the phone can, no sound, dismissable, never covering the tab bar. The mockups keep it 8 seconds.

A. Every phone at the table, for any of the table's orders turning Completed. Several banners stack, newest on top, each closable on its own, each gone after 8 seconds or when dismissed. One 200 ms vibration where the phone can. A page opened after the order was completed shows no banner; My orders still shows the order Completed. (Recommended)
B. As A, but a banner stays until it is dismissed.
C. Only the phone that placed the order sees the banner.
X. Other (please specify)

[Answer]: A

## Q7. [Product] How does the Specials screen start, check values and follow the running special?

FR7.1 sets the limits (5 to 120 minutes, 1 to 99 portions) and FR7.5 one special at a time; the mockup shows "Time left", "Portions left of 10" and "Ordered" while it runs.

A. A "★ Specials" tab at `/staff/specials`, after Kitchen board. The first special dish is picked at the start, with 30 minutes and 10 portions filled in. An out-of-range value is shown under its field and checked on the screen before anything is sent, and again by the server. While a special runs, the screen shows its numbers updated live; when it ends, the screen goes back to choosing. A launch refused because another runs shows "<name> is already running". (Recommended)
B. As A, but nothing is picked and the fields start empty, so staff choose every value on purpose.
X. Other (please specify)

[Answer]: A
