# Our AI-DLC journey: Team <name>

Copy this file to `table-order/JOURNEY.md` and fill it in as you go: a few
lines per stage while it is fresh is easier than writing it all at the end.
Write in your own words. Link to your AI-DLC documents rather than copying
them: they are in `aidlc/spaces/default/intents/<v1 or v2 folder>/`.

**Team members:** <names, and who played Product Owner>

---

## 1. The journey at a glance

For v1 and for v2: every stage you went through, in order, with what came out
of it. Take the times from the dashboard (its **v1** and **v2** views).

| # | Stage | v1: what came out of it | v1 time | v2: what came out of it | v2 time |
|---|---|---|---|---|---|
| 1.1 | Intent Capture & Framing | | | | |
| 1.4 | Scope Definition | | | | |
| 2.1 | Reverse Engineering (v2 only) | – | – | | |
| 2.3 | Requirements Analysis | | | | |
| 2.4 | User Stories | | | | |
| 2.5 | Refined Mockups | | | | |
| 2.6 | Domain Design | | | | |
| 2.7 | Units Generation | | | | |
| 2.8 | Contract Design | | | | |
| 2.9 | Delivery Planning | | | | |
| 3.1 | Functional Design (per Unit) | | | | |
| 3.5 | Code Generation (per Bolt) | | | | |
| 3.6 | Build and Test | | | | |

## 2. Stage by stage

For each stage, in v1 and in v2, answer briefly:

- **What the stage is for:** in one or two sentences, why AI-DLC has this
  stage and what the later stages need from it.
- **Our key decisions:** the questions that mattered, what you answered, and
  why. Did you take the recommended option, or not, and why?
- **The review and the gate:** what the reviewer found (Critical, Major or
  Minor), how it was fixed, and whether you approved first time or asked for
  changes.
- **What surprised us:** anything AI-DLC did that you didn't expect.

### v1

#### 1.1 Intent Capture & Framing
<…>

<!-- Repeat for each stage you ran. -->

### v2

#### 1.1 Intent Capture & Framing
<…>

#### 2.1 Reverse Engineering
What the code knowledge base told you about your v1 code, and which risks it
found that you planned around.

<!-- Repeat for each stage you ran. -->

## 3. Units and Bolts

- **How the work was split:** your Units in v1 and v2, what each one built,
  and why it was split that way (the walking skeleton, and which Units could
  be built at the same time).
- **How the Bolts were built:** which you built in sequence and which in
  parallel in their own worktrees, why you chose that order, and what happened
  when parallel Bolts were merged back. Would another order have been
  faster?
- **The checkpoint routine:** what the tests, the mockup match and the code
  review found at each Bolt's sign-off.

| Bolt | Unit | Built | Cycle time | Tests added | Bugs found by the tests | Review findings |
|---|---|---|---|---|---|---|
| 1 | | | | | | |
| … | | | | | | |

## 4. Testing

- How many unit and browser tests, and the coverage, for v1 and v2.
- The bugs the tests caught and their "regression: …" tests.
- The manual test cases you ran at each sign-off, and any that failed.

## 5. What we learnt

- What AI-DLC did well, and where it slowed you down.
- One thing you would do differently next time.
- How AI-DLC compares with the way your team builds software today.
