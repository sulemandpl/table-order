# User Stories Assessment

**Decision:** Execute

## Rationale

The Table Order app is user-facing from end to end, with two personas (the diner and a member of staff) whose actions meet in real time: an order the diner places shows up on the staff board, and a status the staff set shows up on the diner's phone. The requirements (`inception/requirements-analysis/requirements.md`) carry lifecycle rules (cancel while Pending, close only when every order is finished, sold out mid-service) that are clearest written as journeys with Given/When/Then criteria. The team's rules also put the manual test cases each Unit is signed off with into the stories.

## Factors Considered

| Factor | Finding |
|---|---|
| Project type | New application (greenfield) |
| User-facing scope | Five screens across two views: Menu, Cart, My Orders (diner); Kitchen Board, Table Bill (staff) |
| Personas | Two: the diner, and one member of staff (floor and kitchen share one view) |
| Business logic | Order statuses, cancel window, sold out, bill per order, close-table rules and race |
| Coordination | Four Units built partly in parallel; stories give each Unit its acceptance criteria and manual test cases |

## Where Stories Add the Most Value

- The live journeys between the two personas (placing, status changes, closing a table under open phones).
- The edge rules the team decided at Requirements Analysis (Q1 to Q5 and review finding R-01).
- The manual test cases each Unit's sign-off runs in the browser.

## How the Stories Are Planned

No questions were asked at this step; the open planning points take the recommended choice:

- Two personas: the diner, and one member of staff.
- MoSCoW priorities, with every story Must Have.
- Stories are broken down by user journey within each feature.
- Every story has 3 to 6 Given/When/Then criteria.
- Every story has 1 manual test case, and a second only for an error or edge case that matters to the user, never more than 2. They follow the acceptance criteria, numbered MT<story>.<n>.
