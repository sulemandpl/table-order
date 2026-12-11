# Code Generation Plan Approval

AI-DLC writes this file when it asks you to approve the plan. To answer here
instead of in chat, write your answer after `[Answer]:` and tell me in chat when you are done.

## Plan Approval

Approve the code plan for u6-diner-extras?

- Builds: allergy marks and the unsafe-dish warning, the chef's special card and "★ Special" pill, the "No longer available" Cart line, the ready banner, and the staff Specials screen.
- Touches: new `client/src/specials/`, `client/src/banners/`, `client/src/allergies/allergyMatch.ts`, files in the `menu-top`, `menu-card`, `cart-add-notice` and `app-overlay` mount points, `client/s...
- Tests: about 40 unit tests in 6 files, 6 integration tests against U5's real Specials routes, 7 Playwright specs and a mockup-match spec for 11 mockup states.
- Already changed before you approved (2 files): aidlc-dashboard/.history/D-aidlc-workshop-aidlc-workshop-table-order.last-page.json, aidlc-dashboard/stage-times/muhammad-suleman-yas.json.

Full plan: aidlc/spaces/default/intents/261208-table-order-v2/construction/u6-diner-extras/code-generation/code-generation-plan.md
Test instructions: aidlc/spaces/default/intents/261208-table-order-v2/construction/u6-diner-extras/code-generation/unit-test-instructions.md

[Approval Fingerprint]: sha256:v3:3f8de882b637d0bd8f1b9c125a294794fd6a5b5359fef7a00693ea2168ab73fd
[Planned Source]: 23e63c4a764e9cb9c515a74c81c41fbd7dfb566d5297853eb19f0de97b7fb0c5

- A. Approve Plan
- B. Request Changes
- C. I'll edit the files

[Answer]: A. Approve Plan
