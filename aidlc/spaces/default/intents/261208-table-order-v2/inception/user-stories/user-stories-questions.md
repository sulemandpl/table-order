# User Stories: Questions

These build on the approved requirements (`inception/requirements-analysis/requirements.md`) and the v1 code notes (`aidlc/spaces/default/codekb/table-order/business-overview.md`, `component-inventory.md`). Every feature is Must (Scope Definition Q1), so every story carries Must Have priority and that is not asked again. Each story gets Given/When/Then acceptance criteria and 1 or 2 manual test cases for the team to run at the Unit's sign-off.

## Q1. [Product owner] How should the stories be grouped?

The grouping decides how the stories map onto Units later: Units Generation splits the work, and each Unit runs the manual test cases of the stories it finishes.

A. By feature: one group per feature (Staff PIN, Notifications, Past visits and sales, Make it yours, Allergy shield, Chef's special, Smart Order Recovery, Call the waiter, Ticket timers, Rate your meal), plus one for dish facts and the new look (Recommended)
B. By persona: all diner stories, then kitchen stories, then floor staff and manager stories
C. By the diner's journey: sitting down, ordering, waiting, paying, rating, with staff stories slotted in where they happen
X. Other (please specify)

[Answer]: A

## Q2. [Product owner] Which personas do the stories speak for?

Every story names the person it serves. Allergy shield and Smart Order Recovery could be written for a separate diner with allergies, or for the one diner in an allergy scenario.

A. Four: the Diner (allergies are a scenario of theirs), the Kitchen cook, the Floor staff member, and the Manager who reads sales and ratings and sets the PIN (Recommended)
B. Five: as A, plus a separate Diner with allergies
C. Three: the Diner, Staff (kitchen and floor together) and the Manager
X. Other (please specify)

[Answer]: A

## Q3. [Product owner] How big should each story be?

Smaller stories are easier to test and to spread across Units; fewer, larger stories are quicker to read.

A. One story per thing a person does (for example "launch a special", "see the special on the Menu", "special sells out"), about 30 stories, each testable on its own (Recommended)
B. One story per feature, about 11 large stories with many acceptance criteria each
C. One story per screen, about 12 stories
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

The stories also take these choices. Accept them as a list, or turn them into questions.

- Rules that are not something a person does (protecting v1, the database only adding, ports from settings, test coverage) appear as acceptance criteria inside the stories they affect, and are traced to later stages where no story covers them, rather than getting stories of their own.
- The story where the manager starts the app with a PIN covers both cases from the requirements: the PIN set in `STAFF_PIN`, and a random PIN printed when none is set.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B. Convert to follow-up questions

## Q4. [Product owner] Where do rules that are not a person's action go?

Follow-up to the first assumption. Some requirements are rules rather than things a person does: protecting v1 (FR13), the database only gaining tables and columns, ports and the database file from settings (NFR5), test coverage (NFR4).

A. As acceptance criteria inside the stories they affect (for example "v1's orders still show the same totals" inside the order-lines story), and traced to later stages (Domain Design, Build and Test) where no story covers them (Recommended)
B. As stories of their own, written for the team ("As the team, I want v1 to keep working, so that...")
C. Both: a few team stories for the biggest rules, and criteria inside the other stories
X. Other (please specify)

[Answer]: A

## Q5. [Product owner] Who is the Staff PIN set-up story for, and what does it cover?

Follow-up to the second assumption. The requirements say the PIN comes from the `STAFF_PIN` setting when the app starts, and that a random PIN is printed once when it is not set.

A. One story for the Manager who starts the app, covering both cases: the PIN taken from `STAFF_PIN`, and a random PIN printed when none is set (Recommended)
B. Two stories: one for setting the PIN, one for the random PIN when none is set
C. No story; the PIN set-up becomes acceptance criteria of the staff sign-in story
X. Other (please specify)

[Answer]: A
