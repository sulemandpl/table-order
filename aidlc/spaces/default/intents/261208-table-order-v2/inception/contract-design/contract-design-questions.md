# Contract Design: Questions

These build on the approved Units (`inception/units-generation/`): U5 `u5-foundation` provides every shared part, and U6 to U9 each need only U5. v1's contracts C1 to C7 (in v1's own record, never edited) stay in force. This stage asks 2 questions, its limit.

Already settled, and not asked again:
- There is no public or external API: only the app's own screens call the server, on the restaurant's network (requirements, NFR9).
- Every boundary is inside one process: HTTP JSON under `/api`, Server-Sent Events on `/api/events`, in-process server services inside the caller's transaction, and shared React modules (v1's C1 to C7 conventions).
- U5 owns every shared contract; U6 to U9 own only the routes and events of the components they add (Recovery in U8, Ratings and SalesReport in U9).
- Every new live event has its own name (ADR-018); staff sign-in is a cookie checked on every staff route and the staff stream (ADR-009).

## Q1. [Architect] How do v2's API changes relate to v1's contracts?

A. Extend v1's contracts in place and add new ones from C8: v1's routes keep their paths and shapes, new fields are only added (old screens ignore them), new routes and events get their own contracts (C8 onwards), and the only change to v1 behaviour is the one the team chose: staff routes now answer 401 without a sign-in. v1's contract file stays as it was; v2's contract summary restates each changed v1 operation. (Recommended)
B. Put every v2 route under a new `/api/v2` path and leave v1's routes exactly as they were, staff routes included. Two sets of routes to keep working, and v1's staff routes would stay unguarded, against FR1.2.
X. Other (please specify)

[Answer]: A

## Q2. [Architect] How do U6 to U9 fill the screen mount points U5 provides?

A. A slot registry: U5 provides a `<Slot name="…" />` component at each named mount point, and each Unit adds its own file under `client/src/slots/<slot-name>/`, found at build time and shown in file-name order. A Unit never edits a file another Unit owns, and an empty slot shows nothing. Staff tabs work the same way from `client/src/screens/staff/tabs/`. (Recommended)
B. Placeholder files, as v1 did: U5 creates one empty component file per mount point per Unit that fills it, and each Unit replaces its own files. Simple, but U5 must know in advance every Unit that will fill each mount point.
X. Other (please specify)

[Answer]: A

## Assumption Confirmation

The contracts also take these choices. Accept them as a list, or turn them into questions.

- New error codes join v1's `ErrorBody` list: `SIGN_IN_REQUIRED` (401), `WRONG_PIN` (401), `TOO_MANY_TRIES` (429, with the seconds to wait), `OPTIONS_INVALID` (400), `SPECIAL_NOT_RUNNING` (409), `NOT_ENOUGH_PORTIONS` (409), `SPECIAL_ALREADY_RUNNING` (409), `OFFER_SETTLED` (409), `CALL_ALREADY_OPEN` (409), `RATING_NOT_ALLOWED` (409) and `LINE_NOT_FOUND` (404).
- Order lines get a string `lineId` in every Order the server sends; the cart sends options as choice ids, and the server prices them and refuses any choice not in that dish's groups.
- No server call is retried by the server; the diner screens retry placing an order only with the same submission key, as v1 does, and every other failed call shows its message and leaves the screen as it was.
- When an open staff stream's sign-in ends, the server sends one `staff.signed_out` event and closes it; the staff screens then show the PIN screen.
- Each contract is pinned by the provider Unit's tests, which call every operation and check every error code it lists, as in v1.

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: B

## Follow-up Questions

The team turned the assumptions above into questions.

## Q3. [Architect] Which error codes do v2's operations answer with?

A. New codes join v1's `ErrorBody` list: `SIGN_IN_REQUIRED` (401), `WRONG_PIN` (401), `TOO_MANY_TRIES` (429, with the seconds to wait), `OPTIONS_INVALID` (400), `SPECIAL_NOT_RUNNING` (409), `NOT_ENOUGH_PORTIONS` (409), `SPECIAL_ALREADY_RUNNING` (409), `OFFER_SETTLED` (409), `CALL_ALREADY_OPEN` (409), `RATING_NOT_ALLOWED` (409) and `LINE_NOT_FOUND` (404). Each tells the screen exactly what to say. (Recommended)
B. Reuse v1's codes only (`VALIDATION_FAILED`, `STATUS_CONFLICT` and so on) with a different message. Fewer codes, but screens and tests can only tell cases apart by the message text.
X. Other (please specify)

[Answer]: A

## Q4. [Architect] How are order lines and their options sent?

A. Every order line the server sends carries a string `lineId`; the cart sends each line's options as choice ids, and the server prices them and refuses any choice not in that dish's groups. (Recommended)
B. The cart sends each option's name and price, and the server copies them. Simpler on the server, but a phone could send any price.
X. Other (please specify)

[Answer]: A

## Q5. [Architect] What happens when a call between the screens and the server fails?

A. The server never retries. The diner screens retry placing an order only with the same submission key, as v1 does; every other failed call shows its message and leaves the screen as it was. (Recommended)
B. The screens retry every failed call up to 3 times before showing a message. Answers to offers or launches could be sent twice.
X. Other (please specify)

[Answer]: A

## Q6. [Architect] What do the staff screens see when a sign-in ends while the board is open?

A. The server sends one `staff.signed_out` event and closes the staff stream; the staff screens then show the PIN screen. (Recommended)
B. The server just closes the stream; the screens find out on their next call, which answers `SIGN_IN_REQUIRED`. The board would show "Reconnecting" until then.
X. Other (please specify)

[Answer]: A

## Q7. [Architect] How is each contract kept true?

A. The provider Unit's tests call every operation and check every error code its contract lists, as in v1; consumer Units test against the provider as built. (Recommended)
B. Add a separate contract-test suite that checks each OpenAPI and AsyncAPI block against the running server. Stronger, but a new tool to set up in U5.
X. Other (please specify)

[Answer]: A
