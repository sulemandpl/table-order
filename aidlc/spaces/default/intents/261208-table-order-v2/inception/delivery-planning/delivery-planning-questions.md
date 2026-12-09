# Delivery Planning: Questions

A Bolt is one build pass over a Unit of the work, ending in something that runs and that the team signs off. v2 has five Units, U5 to U9, built as Bolts 5 to 9 (one Bolt per Unit, same number). U6 to U9 each need only U5 and never each other (`inception/units-generation/unit-of-work-dependency.md`). This stage asks 2 questions, its limit.

Already settled, and not asked again:
- Bolt 5 (U5 `u5-foundation`) is v2's walking skeleton, the smallest working slice of the whole app, end to end, and is built first and on its own, because every other Bolt needs it (project rules; Units Generation Q7).
- One Unit per Bolt; v2's Bolts carry no Code Generation timebox (project rules).
- After Bolt 5's sign-off the team is asked once to commit, because any parallel Bolts start from that commit; after parallel Bolts merge, the checkpoint routine runs again in the main folder before the team tries them; "Review each checkpoint" is the choice after the first Bolt; if a parallel build fails, the team can say "build them one at a time instead" (project rules).

## Q1. [Delivery] After Bolt 5, in what order are Bolts 6 to 9 built?

A. Bolt 5 alone, then Bolts 6, 7, 8 and 9 all at the same time, each in its own copy of the project (a git worktree) with its own test port (4100, 5100, 6100, 7100) and database file; the team signs the four off together once they have merged back. The shortest route: none of them needs another. (Recommended)
B. Bolt 5 alone, then Bolts 6 and 7 together, then Bolts 8 and 9 together. Two smaller merges and sign-offs, but a longer build.
C. Every Bolt one after another: 5, 6, 7, 8, 9. No parallel work and five separate sign-offs; the slowest route, but each change is tried on its own.
X. Other (please specify)

[Answer]: A

## Q2. [Delivery] What worries you most in Bolt 5, so its code plan tackles it first?

Bolt 5 is the largest Unit (XL) and everything waits on it.

A. The v1 data upgrade: copying v1's order lines into the new table and adding the dish facts, checked first against a copy of a v1 database so every v1 bill stays the same. If that is wrong, everything built on it is wrong. (Recommended)
B. Staff sign-in: putting every v1 staff route and the staff live stream behind the PIN without breaking v1's tests.
C. The new diner look: restyling Menu, Cart and My orders while keeping the tab bar, sticky pills and v1's checks.
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

The plan also takes these choices. Accept them as a list, or turn them into questions.

- Sequencing reason: the walking skeleton goes first, because it removes the most risk; no scoring model such as WSJF (ranking by value and urgency against size) is used, since the order after Bolt 5 is forced only by U5.
- Every Bolt is built by the AI developer, with the team reviewing and signing off each checkpoint; there is one team, so no cross-team plan.
- Nothing outside the team can hold the build up: no outside service, data or approval is needed, and Playwright with Chromium and WebKit is already installed from v1.
- Each Bolt's demo is its Unit's manual test cases, run by the team in the browser at sign-off.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B

## Follow-up Questions

The team turned the assumptions above into questions.

## Q3. [Delivery] Why does the plan put the work in this order?

A. Walking skeleton first: Bolt 5 removes the most risk and everything needs it, so it goes first; after it the order is free, so no scoring model such as WSJF (ranking work by value and urgency against its size) is used. (Recommended)
B. Score Bolts 6 to 9 with WSJF and record a ranking, even though they are built at the same time.
X. Other (please specify)

[Answer]: A

## Q4. [Delivery] Who builds each Bolt?

A. The AI developer builds every Bolt; the team reviews each code plan and signs off each checkpoint. There is one team, so no cross-team plan is needed. (Recommended)
B. The team splits into groups, each reviewing and signing off one of Bolts 6 to 9.
X. Other (please specify)

[Answer]: A

## Q5. [Delivery] Can anything outside the team hold the build up?

A. No: no outside service, data or approval is needed, and Playwright with Chromium and WebKit is already installed from v1. The dependency map records that and the one inside hand-off: Bolts 6 to 9 start from the commit made after Bolt 5's sign-off. (Recommended)
B. Yes, something outside is needed (please name it under X).
X. Other (please specify)

[Answer]: A

## Q6. [Delivery] What does each Bolt show the team at sign-off?

A. Its Unit's manual test cases, run by the team in the browser, after the tests and mockup match have passed; for Bolts 6 to 9 they come grouped by Unit at one shared sign-off. (Recommended)
B. A short guided tour of the new screens instead of the manual test cases.
X. Other (please specify)

[Answer]: B

## Q7. [Delivery] Follow-up to Q6: the guided tour and the manual test cases

The answer to Q6 (a guided tour instead of the manual test cases) contradicts the project's Testing Posture, which says each Unit's sign-off runs that Unit's manual test cases (written at User Stories) and that a failed one is fixed and given a regression test. Which do you mean?

A. Both: the sign-off opens with a short guided tour of the new screens, then the team runs the Unit's manual test cases as the project rules ask. (Recommended)
B. The guided tour only, with no manual test cases at sign-off. This goes against the project rules, so the facilitator's rule would need changing first.
X. Other (please specify)

[Answer]: A
