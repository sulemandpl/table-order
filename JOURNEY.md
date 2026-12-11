# Our AI-DLC journey: Team The Deployables

**Team members:** Muhammad Suleman, Malik Maaz, Taimur Zahid, Humna Khan, Zarafshan

Our AI-DLC documents are in `aidlc/spaces/default/intents/261205-table-order-app/` (v1) and `aidlc/spaces/default/intents/261208-table-order-v2/` (v2).

---

## 1. The journey at a glance

Times are from the dashboard, rounded. v2 times are longer partly because the work ran over three days, with breaks.

| # | Stage | v1: what came out of it | v1 time | v2: what came out of it | v2 time |
|---|---|---|---|---|---|
| 1.1 | Intent Capture & Framing | Intent statement and stakeholder map for the table ordering app | 32 min | The 10 features we picked, including our own: Smart Order Recovery | 42 min |
| 1.4 | Scope Definition | All three features Must Have, one deadline for the whole session | 13 min | All 10 features confirmed, build order, and the list of v1 changes | 14 min |
| 2.1 | Reverse Engineering (v2 only) | – | – | A scan of the v1 code with the risks to plan around | 17 min |
| 2.3 | Requirements Analysis | Requirements with the brief's open questions answered | 17 min | Requirements for all 10 features, plus NFR1 to NFR9 | 43 min |
| 2.4 | User Stories | Stories with Given/When/Then and manual test cases | 6 min | Stories and 34 manual test cases | 19 min |
| 2.5 | Refined Mockups | HTML mockups for every screen | 72 min | New diner design system and mockups for the new screens | 69 min |
| 2.6 | Domain Design | Server components and the data model | 11 min | New components for specials, calls, recovery, ratings and sales | 67 min |
| 2.7 | Units Generation | 4 Units, walking skeleton first | 10 min | 5 Units (U5 to U9), U5 as the foundation | 21 min |
| 2.8 | Contract Design | API and live event contracts | 6 min | v2 API changes, slot mount points, error codes | 20 min |
| 2.9 | Delivery Planning | Bolt plan: 1 alone, 2 and 3 in parallel, then 4 | 7 min | Bolt plan: 5 alone, then 6 to 9 | 107 min |
| 3.1 | Functional Design (per Unit) | Business rules per Unit | 104 min | Business rules per Unit | 354 min |
| 3.5 | Code Generation (per Bolt) | The working app, one Bolt per Unit | 161 min | The working v2 app, one Bolt per Unit | 550 min |
| 3.6 | Build and Test | All tests pass in Chromium, Chrome and WebKit | 63 min | All pass in Chromium and Chrome; 2 failures left open in WebKit | 62 min |

## 2. Stage by stage

### v1

In v1 every team got the same scripted questions. We took the recommended option every time, because the script and the brief already made sense for a 5-hour run. We approved every gate first time.

#### 1.1 Intent Capture & Framing
- **What it is for:** to agree what problem we are solving and for whom, so everything later has one clear goal.
- **Our key decisions:** 6 questions (problem, users, success, what's left out, why now, who decides). All recommended.
- **Review and gate:** approved first time.
- **What surprised us:** how much it wrote from short answers. It listed its own assumptions for us to accept in one go.

#### 1.4 Scope Definition
- **What it is for:** to fix what is in and out, so later stages don't grow the work.
- **Our key decisions:** all three features Must Have, nothing nice-to-have, one deadline for everything.
- **Review and gate:** approved first time.

#### 2.3 Requirements Analysis
- **What it is for:** to turn the idea into testable requirements.
- **Our key decisions:** an order can be cancelled only while Pending; a table can't be closed with open orders; no staff protection in v1; staff mark items sold out; the bill is listed per order.
- **Review and gate:** approved first time.

#### 2.4 User Stories
- **What it is for:** to describe each feature from the user's side, with acceptance criteria and manual test cases.
- **Our key decisions:** no questions in this stage.
- **Review and gate:** approved first time.

#### 2.5 Refined Mockups
- **What it is for:** real-looking screens, so the build has something to match.
- **Our key decisions:** warm, calm look with a terracotta accent; US dollars; a "Menu availability" panel on the kitchen board.
- **Review and gate:** approved first time.
- **What surprised us:** this was the longest stage before the build. The mockups looked finished, not like wireframes.

#### 2.6 to 2.9 Domain Design, Units Generation, Contract Design, Delivery Planning
- **What they are for:** to split the app into parts, agree how they talk to each other, and plan the build order.
- **Our key decisions:** we approved the proposed components, the 4-Unit split and the test command `npm test && npm run test:e2e`.
- **Review and gate:** all approved first time.

#### 3.1 Functional Design
- **What it is for:** the detailed rules for each Unit before coding.
- **Our key decisions:** one question, for U3: "★ New" stays on every Pending order until it moves on.

#### 3.5 Code Generation
- **What it is for:** to build and test each Unit.
- **Our key decisions:** we approved each code plan as it was.
- **Review and gate:** U2's review found the only Major finding of the run: an edit made while an order was being sent could be lost. We chose to lock the cart while a send is in progress. All other findings were Minor and the AI fixed them.
- **What surprised us:** the parallel build of Bolt 2 failed its check at first and had to be finished afterwards.

#### 3.6 Build and Test
- **What it is for:** to run everything together, in every browser.
- **Result:** 170 unit tests, 105 browser tests, 95.8% coverage. All passed in all three browsers (one keyboard test skipped in WebKit).

### v2

In v2 there was no script. The AI wrote its own questions. I mostly took the recommended option, and changed it where I wanted something different. No gate needed changes.

#### 1.1 Intent Capture & Framing
- **Our key decisions:** Staff PIN, Notifications, Past visits and sales; Make it yours, Chef's special drop, and our own idea, Smart Order Recovery; plus Call the waiter, Ticket timers and Rate your meal. I also brought in Allergy shield, so the diner's allergies drive the recovery suggestions. That made 10 features.
- **What surprised us:** it asked good follow-up questions about our own feature (what "delayed" means, price and prep-time rules).

#### 1.4 Scope Definition
- **Our key decisions:** all 10 features Must, with no ranking (not the recommended option, because I wanted all of them). The new look applies to the diner screens.

#### 2.1 Reverse Engineering
It read the v1 code and warned us about three things we planned around:
- v1 had no staff login, and the live event stream can't send a header, so the PIN needed a cookie.
- The screens only listen to the 5 v1 live events, so new events would be dropped silently.
- Orders keep only their last status time, so "average time to Completed" had to use placed time and completed time.

#### 2.3 Requirements Analysis
- **Our key decisions:** 20 questions. I changed two: ratings are one smiley per dish (happy, neutral, unhappy) instead of stars, and ticket timers update every 30 seconds, as in v1.

#### 2.4 User Stories
- **Our key decisions:** grouping, personas and story size as recommended. It wrote 34 manual test cases.

#### 2.5 Refined Mockups
- **Our key decisions:** I changed three: a floating 🛎 button that opens one sheet for waiter, bill and allergies; drawn illustrations for each dish; and a bar chart of takings by day in Sales.

#### 2.6 to 2.9 Domain Design, Units Generation, Contract Design, Delivery Planning
- **Our key decisions:** 5 Units: U5 foundation first, then U6 diner extras, U7 kitchen extras, U8 order recovery, U9 ratings and sales. At sign-off I asked for a short guided tour, which was then combined with the manual test cases.
- **Review and gate:** all approved first time.

#### 3.1 Functional Design
- **Our key decisions:** mostly recommended. The AI found gaps itself, for example where the mockups showed parts that had no place in U5's screens yet.

#### 3.5 Code Generation
- **Review and gate:** all review findings were Minor and the AI fixed them. Tests caught 4 bugs (see section 4).

#### 3.6 Build and Test
- **Result:** 529 unit tests (93.9% coverage) and 241 browser tests, all passing in Chromium and Chrome. In WebKit, 2 real problems stayed open: focus isn't returned after the options sheet closes, and a double-tap on Done can close the table's other call. 3 files are also below their Unit's 90% coverage target. I chose to accept these and finish.

## 3. Units and Bolts

- **How the work was split:**
  - v1: U1 walking skeleton (data, order API, live events, app shell), U2 diner screens, U3 kitchen board, U4 bill and close table. U2 and U3 only needed U1, so they could be built at the same time.
  - v2: U5 foundation (PIN, design system, dish options, new live events, screen slots), then U6 to U9, which each only use v1 and U5.
- **How the Bolts were built:**
  - v1: Bolt 1 alone, Bolts 2 and 3 in parallel worktrees, then Bolt 4. Bolt 3 merged fine. Bolt 2 failed its check in the worktree and was finished after the merge.
  - v2: the plan said Bolts 6 to 9 in parallel. When it came to it, I asked about building 6 and 7 together, then chose one at a time, so I could follow each one. Parallel would have been faster, but sequential was easier to watch.
- **The checkpoint routine:** tests, mockup match and code review ran before each sign-off, and only then was the app opened for me. I ran the manual test cases in the browser and approved. U6 to U9 were signed off together.

| Bolt | Unit | Built | Cycle time | Tests added (unit / browser) | Bugs found by the tests | Review findings |
|---|---|---|---|---|---|---|
| 1 | U1 walking skeleton | alone | 70 min | 80 / 14 | 1 (shell render loop) | – |
| 2 | U2 diner screens | parallel with 3 | 239 min | 34 / 19 | – | 1 Major, 3 Minor |
| 3 | U3 kitchen board | parallel with 2 | 156 min | 26 / 26 | – | 5 Minor |
| 4 | U4 bill and close | alone | 238 min | 30 / 14 | 1 (cart badge counted sold-out line) | 3 Minor |
| 5 | U5 foundation | alone | 238 min | 129 / 21 | 2 (sign-out message, call from free table) | – |
| 6 | U6 diner extras | in sequence | 256 min | 47 / 19 | – | 5 Minor |
| 7 | U7 kitchen extras | in sequence | 293 min | 32 / 19 | 1 (sound hint after reload) | 3 Minor |
| 8 | U8 order recovery | in sequence | 415 min | 74 / 18 | – | – |
| 9 | U9 ratings and sales | in sequence | 540 min | 76 / 17 | 1 (chart labels overlapped) | 5 Minor |

## 4. Testing

- **v1:** 170 unit tests, 105 browser tests, 95.8% line coverage.
- **v2 (v1 tests included):** 529 unit tests, 241 browser tests, 93.9% line coverage. Checked in Chromium, Chrome and WebKit.
- **Bugs caught, each with its "regression: …" test:**
  - U1: the shells rendered nothing because of a React update loop.
  - U4: the Cart badge counted a sold-out line.
  - U5: Sign out showed "Please sign in again"; a call from a free table showed a server error.
  - U7: the sound hint didn't show after a reload.
  - U9: two chart labels sat on top of each other.
- **Manual test cases:** I ran each Unit's cases at its sign-off. None failed.

## 5. What we learnt

- **What AI-DLC did well:** it asked the right questions, kept everything written down, tested in real browsers and caught real bugs before I saw the app. Mockups first meant the app looked the way I expected.
- **Where it slowed us down:** a lot of waiting on long test runs and reviews. v2 Functional Design and Code Generation took many hours.
- **One thing I'd do differently:** run the independent Bolts in parallel as planned, and keep fewer features in v2.
- **Compared with how we build today:** more upfront design and much more testing than usual, and every decision is recorded. Slower to start, but fewer surprises at the end.
