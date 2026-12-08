# Table Order v2: the follow-up exercise

## Intent
Your team built Table Order v1 in the workshop: diners order from the table,
the kitchen sees orders live, and staff bill and close tables. Now turn it into
a product a restaurant would choose over its competitors: bring back features
we left out, add something no other ordering app has, and make it look
professional.

This is new work on top of the existing app. The v1 code is already in this
folder, so after Scope Definition a Reverse Engineering stage reads it and
writes a code knowledge base that every later stage builds on.

## v1 stays as it is unless you choose to change it
- v1's screens, behaviour and tests stay exactly as you signed them off.
- In Scope Definition you decide which v1 screens or behaviours to change (for
  example, a redesigned Menu). Only those change; everything else is left
  alone.
- v1's tests keep passing. v1's data is kept: the database only gains new
  tables and fields.
- v1's documents and mockups are never edited. v2 writes its own.

## What every team must deliver
1. **At least 2 features from List A** (left out of v1).
2. **At least 2 features from List B** (features most ordering apps don't have).
3. **At least 2 X-factors from List C**, or ones your team invents.
4. **A more professional look** for every new screen, built on a small design
   system. Your team decides which v1 screens get the new look too.
5. **New planning work for all of it**: new user stories with Given/When/Then
   acceptance criteria, new Units and Bolts, refined mockups, and a Code
   Generation plan per Unit.
6. **Green tests**: `npm test && npm run test:e2e` passes, v1's tests included,
   with a mockup-match spec for every new or changed screen.
7. **Your journey through AI-DLC**, for v1 and v2, written up in `JOURNEY.md`:
   every stage you went through, your decisions and why, and what you learnt.
   Your team's understanding of the AI-DLC process is assessed as much as the
   app.
8. **Your work handed in by Friday 11 December 2026, end of day**, and a
   5-minute demo with questions on the process (see Handing in your work).

Your team picks the features in Intent Capture and confirms them in Scope
Definition. Pick fewer things done well over many things half done.

## List A: left out of v1
- **QR codes:** a staff page that prints a QR code for every table, linking
  to `/table/:id`.
- **Multi-language:** a language switcher on the diner screens, with English
  and at least one other language. A right-to-left language counts double.
- **Menu management:** staff add, edit and hide items, categories, prices
  and images; changes reach open menus live.
- **Past visits and sales:** closed visits by day, with totals, best-selling
  items and average time from order to Completed.
- **Notifications:** the diner is told when an order is ready (in-app banner,
  sound or vibration), and staff are alerted to new orders.
- **Staff PIN:** the staff view asks for a PIN (v1 opens it with no
  protection).

## List B: features most ordering apps don't have
- **Shared table cart:** several phones at one table share one live cart.
  Each person sees who added what, and anyone can place the order.
- **Make it yours:** items have options (spice level, no onions, extra
  cheese, size) that change the price and show on the kitchen ticket.
- **Allergy shield:** the diner sets their allergies once; unsafe dishes are
  marked on the menu, and the cart warns before an unsafe order is placed.
- **Kitchen stations:** each item belongs to a station (Grill, Cold, Bar,
  Desserts); each station has its own board, and an order is Completed when
  every station has finished its part.
- **Live floor map:** staff see the restaurant floor with every table coloured
  by what is happening there (empty, browsing, waiting, eating, needs the
  bill), updated live.
- **Chef's special drop:** staff launch a limited special with a countdown and
  a stock count; it appears live on every open menu and disappears when it
  sells out or time runs out.
- **Honest wait time:** the diner sees an estimated wait, worked out from how
  long today's orders have taken and how busy the kitchen is right now.

## List C: X-factor
- **Call the waiter / Ask for the bill** buttons that make the table's card
  pulse on the kitchen board and floor map until staff respond.
- **Kitchen ticket timers** that turn amber, then red, as an order ages.
- **Animated order tracker** for the diner: Pending → Preparing → Completed
  as a progress bar with the estimated wait.
- **"Same again"** on My orders: one tap re-adds a previous order's drinks or
  items to the cart.
- **Manager TV wall:** a big-screen view for the pass, showing live orders,
  today's takings so far, the busiest table and the top dish.
- **Dark mode** that follows the device setting, with a manual toggle.
- **Rate your meal:** a one-tap rating per dish after the table is closed,
  shown to staff as today's best- and worst-rated dishes.

## Design
- New and changed screens are high-fidelity standalone HTML mockups with an
  `index.html` linking them all. No wireframes, no Figma.
- Start from a small design system: colours, type scale, spacing, radius,
  shadows and components, written down once and used by every new or changed
  screen.
- Keep what v1 got right: the bottom tab bar, the sticky category pills, the
  44 px touch areas, reduced-motion support and keyboard access.
- The built app matches the new mockups, checked by the mockup-match specs.

## Units and Bolts
- v1's four Units (U1 to U4) and Bolts (1 to 4) are done. New work gets new
  Units, numbered from U5, one Bolt per Unit.
- How you split the work into Units, and how you build the Bolts, is your
  team's decision: you make it in Units Generation and Delivery Planning.
- No Bolt has a time limit: build each one until its features work and its
  tests pass.

## Open questions (to be decided by the Product Owner)
1. Which features from Lists A, B and C are in?
2. Which v1 screens or behaviours should change, if any?
3. For a feature that needs staff-only actions (menu management, specials,
   sales): does it sit behind the staff PIN, or open like the v1 staff view?
4. For multi-language: which second language, and who translates the menu?
5. For the wait time or the order tracker: is the estimate shown as minutes,
   or as "about right / running late"?

## Out of scope
Payments, native mobile apps, cloud deployment, diner accounts, email or SMS,
anything that needs a paid external service.

## Tech & data
Same stack as v1: React SPA, Node.js/Express, SQLite, Server-Sent Events.
Every port and the database file still come from `PORT`, `E2E_PORT` and
`DB_FILE`. Bolts built at the same time each use their own `E2E_PORT` (4100,
5100, …) and their own `DB_FILE`.
Runs locally only: `npm install && npm start`, at http://localhost:3000.

## Handing in your work
**Due: Friday 11 December 2026, end of day.**

Keep the dashboard running while you work (`aidlc-dashboard/dashboard.sh`, or
`aidlc-dashboard\dashboard.cmd` on Windows, from the `table-order` folder), so
its figures are counted.

Your hand-in is judged on four things, with equal weight:
1. **A working product:** every feature and X-factor you picked runs end to
   end, the tests pass (v1's included), and the screens match your mockups.
2. **Understanding of AI-DLC:** what each stage is for, why you answered its
   questions the way you did, what the reviews found and how it was fixed, and
   how Units and Bolts were split, built and merged. Anyone on the
   team may be asked about any stage.
3. **Your journey:** the path you actually took through AI-DLC in v1 and v2,
   the decisions you made at each gate, and what you learnt.
4. **Efficient execution:** how well you used the AI-DLC process to deliver:
   the Units you planned, which Bolts you built in sequence and which in
   parallel, and why. Build in parallel where Units don't depend on each
   other, and in sequence where they do.

Hand in through **your own git repository**:
- Create a repository for your team (for example on GitLab), and give
  **waqas.f@dplit.com** read access.
- Push your **full code**: the whole `table-order` project with the
  `v1-workshop` tag, and your AI-DLC records for v1 and v2 (in
  `aidlc/spaces/default/intents/`). A repository without the code is not a
  complete hand-in.
- Push **`JOURNEY.md`**, at the top of `table-order/`, written from
  `V2 Scope/JOURNEY-TEMPLATE.md`: every stage you went through in v1 and v2,
  what it was for, your key decisions and why, what its review found, how the
  Units and Bolts were built, the tests and bugs, and what you learnt.
- Push these screenshots with it, in `table-order/screenshots/`:
  1. **The app:** every v1 screen, and every new or changed v2 screen,
     including your X-factors.
  2. **Dashboard, v1 view:** click **v1** at the top of the dashboard: v1's
     4 Units and Bolts, all done.
  3. **Dashboard, v2 view:** at the final sign-off, with v2's own Units and
     Bolts, the delivery strip, tests and coverage showing.
- Email the repository's link to **waqas.f@dplit.com**, with your team name
  and the names of everyone in the team.

`V2 Scope/V2-SETUP.md` (step 6) gives the exact commands.

**Demo:** after the hand-in, a 5-minute demo is scheduled with each team in
the following week: 1 minute on your journey through the stages, 3 minutes on
your new features and X-factors running, 1 minute on both dashboard views.
Then a few minutes of questions on the AI-DLC process, to any team member.
