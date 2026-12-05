# Code Generation Plan: U1 `u1-walking-skeleton`

## Summary

- Builds: the walking skeleton. That is the Node/Express server with SQLite (Menu, Tables, Ordering, LiveUpdates), the live event stream with catch-up, and the React diner and staff shells, with one placeholder per screen.
- Touches: `package.json` and its configs, `scripts/`, `server/`, `client/`, `test/`, `e2e/u1-walking-skeleton/`, and three new lines in `.gitignore`.
- Tests: about 60 Vitest unit and integration tests in `test/u1-walking-skeleton/`, and Playwright browser tests (shells, live updates, closed-table reset, plus the mockup match) in `e2e/u1-walking-skeleton/`.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". The brief names React, Node/Express, SQLite and Server-Sent Events. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Design: `functional-design/entities.md`, `rules.md` and `functional-spec.md` for this Unit.
- Contracts C1 to C6: `contract-summary.md`. The Unit's scope: `unit-of-work.md`. Requirements: `requirements.md`.
- Project rules: ports and `DB_FILE` from the environment, serving with `{ root: distDir }`, Playwright tests and the mockup match, and the verification command.

## Tech Choices

| Need | Choice | Why |
|---|---|---|
| Language | TypeScript on server and client | Matches the team's `mockup-match.spec.ts` naming. One type set across the contracts |
| Server | Express 4, run with `tsx` | The brief names Express. `tsx` runs TypeScript with no build step |
| Database | Node's built-in `node:sqlite` (`DatabaseSync`), Node 24 | SQLite with no native package to compile on Windows. Synchronous calls make the write-locked transactions simple |
| Client | React 18, React Router 6, built with Vite | The brief names a React SPA |
| Unit and integration tests | Vitest with v8 coverage, plus Supertest | Writes `test-results/unit.json` and `coverage/coverage-summary.json` |
| Browser tests | Playwright with Chromium | Writes `test-results/e2e.json`. WebKit and Chrome are added at Build and Test. Firefox is never installed |

No secrets are needed, and nothing is hard-coded. `PORT`, `E2E_PORT`, `DB_FILE` and `ENABLE_TEST_HOOKS` come from the environment (BR5.1).

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "org",
  "ordering": "implement each applicable testable layer, then write and run that layer's tests.",
  "scope": "dpl-workshop",
  "test_strategy": "standard",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra`, `classic` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "project",
      "text": "These notes add to the methodology the framework sets; they don't change it.\n- **Browser tests:** besides unit and integration tests, every Unit adds Playwright tests in `e2e/<unit>/` for its main flows. The walking skeleton installs Playwright with Chromium.\n- **Verification command:** `npm test && npm run test:e2e`.\n  - `npm test` writes `test-results/unit.json` and `coverage/coverage-summary.json`.\n  - `npm run test:e2e` writes `test-results/e2e.json`.\n  - The workshop dashboard reads these files.\n- **Mockup match:**\n  - Every Unit adds `e2e/<unit>/mockup-match.spec.ts`. For each refined mockup the Unit builds, it sets up the same state and checks that the screen shows the mockup's headings, labels, buttons, messages and status words.\n  - It saves the mockup and app screenshots side by side in `test-results/mockup-match/<unit>/`.\n  - Parts that a later Unit owns are left out of the comparison and listed.\n- **Browsers checked at Build and Test:**\n  - Chromium, the installed Google Chrome, and WebKit (Safari's engine).\n  - Firefox is not installed or tested.\n  - Build and Test also adds a keyboard-only test of the whole journey, for NFR6.\n- **Ports and database:** every port and the SQLite database file come from environment variables, so Bolts built in parallel never share either:\n  - `PORT`, default 3000: the app the team uses, in the main folder only.\n  - `E2E_PORT`, default 3100: the browser tests. Specs that need their own server use `E2E_PORT` + 100 and + 200 (3200 and 3300 by default).\n  - `DB_FILE`: the database file.\n  - Each parallel Bolt runs its tests with its own `E2E_PORT`: 4100, 5100, 6100 and 7100, in batch order. It also uses its own `DB_FILE` inside its worktree.\n- **A flaky test** is fixed in the test code; a threshold is never lowered.\n- **Manual test cases (written at User Stories, run at each Unit's sign-off).** (Added by the facilitator on 2026-11-24.)\n  - **How many:** every story gets 1 manual test case, and a second one only for an error or edge case that matters to the user. Never more than 2 per story.\n  - **Where:** in `stories.md`, right after the story's acceptance criteria, under a line \"Manual test cases:\". Each test case is a bullet item, never a heading, so story counts stay right.\n  - **Numbering:** `MT<story number>.<n>`, so US1.1's test cases are MT1.1.1 and MT1.1.2.\n  - **What each one holds:**\n    - a short title and the acceptance criteria it covers;\n    - **Before:** the starting state, set up by hand in the browser (for example \"place an order from `/table/5` first\"). Never by editing the database or calling the API;\n    - **Steps:** at most 6 numbered steps, one action each, with the real page (`/table/<id>` or `/staff`);\n    - **Expected:** what the person sees on screen when it passes.\n  - **Written for a person:** no code and no tools besides the browser. Phone width means the browser's device mode.\n  - **Questions:** writing them adds no questions; User Stories still asks none. At the User Stories gate the AI says how many manual test cases it wrote.\n  - **Which Unit runs them:** the Unit that finishes the story, from the Units Generation story map. A story split across Units is tested at the last of them.\n  - **At each Unit's sign-off:**\n    - In step 4 of the Unit checkpoint routine, the AI's step-by-step test instructions are that Unit's manual test cases, each with its ID, Before, Steps and Expected. For the parallel Bolts, they come grouped by Unit.\n    - The team runs each one in the browser, then replies \"Approve\" when all pass, or \"Request Changes\" naming the failed IDs and what they saw.\n    - A failed manual test case is handled like a bug the tests caught: fixed, given its own \"regression: …\" automated test, and listed in the Unit's `code-summary.md`. The AI runs the checkpoint routine again, then asks the team to rerun the failed test cases.\n  - **Build and Test:** its test instructions list every manual test case, grouped by Unit, as the final hand check of the whole app."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:199613a3caee81ccc0ee0ef2314db2582a535568a49cff44c2465ab97016374e",
  "contract_sha256": "sha256:6e042d69cc94d678b3db0029e1065ab4f399944dec047bb082d8edfa475c7ba1"
}
```

The methodology is test-after: implement each layer, then write and run its tests. The coverage target is 80% of lines. It is set as a threshold in `vitest.config.ts` and checked by `npm test` on the full suite.

## Steps

### Step 1: Project structure and configuration skeleton (US5.1)

- [x] Create `package.json`:
  - scripts: `start`, `build`, `test`, `test:e2e` and `test:unit-only`;
  - dependencies: express, react, react-dom, react-router-dom;
  - dev dependencies: typescript, tsx, vite, @vitejs/plugin-react, vitest, @vitest/coverage-v8, supertest, @playwright/test and their types;
  - `engines.node >= 22.13`.
- [x] Create `tsconfig.json`, `vite.config.ts` (root `client/`, output `dist/`) and `client/index.html`.
- [x] Create `scripts/start.mjs`. It builds the screens when `dist/` is missing or older than `client/`, then starts `server/main.ts` with `tsx` (BR5.2).
- [x] Add `node_modules/`, `dist/`, `data/`, `test-results/` and `coverage/` to `.gitignore`. This is the one change to a file already in the project; without it, build output and the database would be committed.

### Step 2: Test runner bootstrap (all stories)

- [x] Create `vitest.config.ts`:
  - Node environment;
  - reporters `default` and `json`, writing `test-results/unit.json`;
  - v8 coverage of `server/**` and `client/src/**/*.ts`, with reporters `json-summary` and `text`, writing `coverage/coverage-summary.json`;
  - an 80% lines threshold.
- [x] Create `playwright.config.ts`:
  - Chromium project;
  - JSON reporter writing `test-results/e2e.json`;
  - a `webServer` that runs `scripts/e2e-server.mjs` on `E2E_PORT` (default 3100), with a fresh `DB_FILE` under `test-results/e2e-db/` and `ENABLE_TEST_HOOKS=1`.
- [x] Create `test/helpers/server.ts`. It provides `startTestServer({ port, dbFile })` and `resetDb(dbFile)` (contract C6) and is owned by U1.
- [x] Run `npm install` and `npx playwright install chromium`. Confirm `npx vitest run test/u1-walking-skeleton` runs with zero tests.

### Step 3: Data model and storage (US5.1; BR5.5, BR5.7, BR4.5, BR1.3, BR2.5)

- [x] `server/config.ts`: read and validate `PORT`, `E2E_PORT`, `DB_FILE` (default `data/table-order.db`) and `ENABLE_TEST_HOOKS` (BR5.1).
- [x] `server/db.ts`:
  - open `DB_FILE` with `node:sqlite`, creating its folder if needed;
  - turn on foreign keys and WAL;
  - provide `withWriteTransaction` (`BEGIN IMMEDIATE`, then commit or roll back) and `withReadTransaction`;
  - provide AppMeta get and set.
- [x] The storage of each component, created if missing: categories, items, tables, visits, orders, order lines, events and app_meta. Add the unique constraints from `entities.md`: the idempotency key, one open visit per table, and one line per item per order.
- [x] Seed once (BR1.3, BR2.5): 4 categories and the 12 seed items with USD prices in cents and emoji images, from the refined mockups; 10 tables.

### Step 4: Data model tests

- [x] `test/u1-walking-skeleton/db.test.ts` (6 to 8 tests):
  - the seed gives 10 tables, 4 categories and 12 items;
  - a restart doesn't reseed;
  - sold-out marks and orders survive a reopen;
  - a rolled-back transaction leaves nothing behind;
  - the second open visit at a table is refused by the constraint;
  - the stream id is created once.

### Step 5: Repositories and services (US1.1 to US3.3, US4.3; BR1.x, BR2.x, BR3.x)

- [x] `server/components/menu/`:
  - list (BR1.1);
  - set availability (BR1.2);
  - `getItems` service.
- [x] `server/components/tables/`:
  - `getTable`, `getCurrentVisitId`, `getOrOpenVisit`, `isVisitOpen` and `closeVisit` (BR2.1 to BR2.4).
- [x] `server/components/ordering/`:
  - place (BR3.1 to BR3.6);
  - list visit orders (BR3.7);
  - cancel (BR3.8);
  - move status (BR3.9);
  - board (BR3.11);
  - `listVisitOrders` service;
  - the Order view with `isNew` and `subtotalCents` (BR3.10).
- [x] `server/components/live-updates/`:
  - `publish(tx, …)` writes the event row (BR4.1);
  - after commit, the stream hub sends it to matching subscribers (BR4.2);
  - replay and the reload decision (BR4.3);
  - prune once a minute (BR4.4);
  - `stream.hello` and the 15-second keep-alive (BR4.5, BR4.6).
- [x] `server/errors.ts`: `AppError` and the error codes of the contract's ErrorBody.

### Step 6: Repository and business-logic tests

- [x] `test/u1-walking-skeleton/menu.test.ts` (5 to 6 tests):
  - the listing order;
  - plain text;
  - a mark change publishes an event, and setting the same value doesn't;
  - an unknown item is refused.
- [x] `test/u1-walking-skeleton/tables.test.ts` (5 to 6 tests):
  - table ids 0, 11, "abc" and 5.5 are refused;
  - the visit check gives open true, false and unknown;
  - `closeVisit` succeeds once, then is refused.
- [x] `test/u1-walking-skeleton/ordering.test.ts` (8 tests):
  - placing opens a visit and copies prices;
  - order numbers increase;
  - a sold-out item is refused and nothing is placed;
  - a key replay returns the same order, and the key is refused at another table;
  - a placement for a closed visit is refused;
  - cancel succeeds only while Pending;
  - a move first-wins, and backward or skipped moves are refused;
  - `isNew`.
- [x] `test/u1-walking-skeleton/live-updates.test.ts` (6 to 7 tests):
  - nothing is streamed before commit, and nothing after a rollback;
  - table filtering;
  - replay after a sequence;
  - reload on an old gap or a different stream id;
  - pruning keeps the newest;
  - the hand-over doesn't duplicate.

### Step 7: API and server (US1.1 to US3.3, US5.1; contracts C1 to C5; BR5.3 to BR5.8)

- [x] `server/app.ts` `createApp(config)`:
  - mount each folder under `server/components/` in name order, in two passes: services first, then routers (BR5.6);
  - JSON body parsing, with malformed JSON answering `VALIDATION_FAILED`;
  - unknown `/api` routes answer `NOT_FOUND`;
  - the error handler logs server errors and shows only plain messages (BR5.4).
- [x] The routes of C1 to C4: `/api/menu`, `/api/menu/items/:itemId/availability`, `/api/tables`, `/api/tables/:tableId`, `/api/tables/:tableId/visits/:visitId`, `/api/tables/:tableId/orders` (GET and POST), `/api/tables/:tableId/orders/:number/cancel`, `/api/board`, `/api/orders/:number/status` and `/api/events` (SSE).
- [x] The test hook `POST /api/test/tables/:tableId/close-visit`, mounted only when `ENABLE_TEST_HOOKS=1` (BR5.8).
- [x] The screen routes `/table/:id`, `/table/:id/cart`, `/table/:id/orders`, `/staff` and `/staff/tables/:id`, plus static assets. Each page is served with `res.sendFile('index.html', { root: distDir })` (BR5.3).
- [x] `server/main.ts`: start on `PORT` and log the address. On a stop signal, close streams and the database cleanly.

### Step 8: API tests

- [x] `test/u1-walking-skeleton/api.test.ts` (8 tests, Supertest):
  - every C1 to C3 operation's success shape;
  - every error code it lists, including malformed JSON and an unknown route;
  - a double placement gives one order;
  - a cancel against a move;
  - two moves at once;
  - the test-hook close against a placement.
- [x] `test/u1-walking-skeleton/stream.test.ts` (5 tests):
  - `stream.hello` first;
  - live delivery under 2 seconds;
  - catch-up after a reconnect;
  - `stream.reload` for a changed stream id;
  - a diner sees only their table's events.
- [x] `test/u1-walking-skeleton/platform.test.ts` (5 tests):
  - config validation;
  - the test hook is absent when switched off;
  - screen routes serve `index.html` when `distDir` is under a dot-folder (`.aidlc/…`-style path);
  - a restart keeps data;
  - the `.gitignore` entries are respected (no `data/` in the build).

### Step 9: Screen shells (US1.1, US4.3, US5.1; contract C6; BR6.x, BR7.1)

- [x] `client/src/styles/tokens.css`: the refined mockups' tokens from `shared.css`.
- [x] `client/src/api/client.ts`: `apiGet` and `apiSend`, throwing `ApiError` with a 10-second timeout.
- [x] `client/src/live/useLiveEvents.ts`:
  - EventSource with `after` and `streamId`;
  - skips duplicates;
  - passes `stream.reload`, and a first-connect reload;
  - retries every second;
  - returns `{ connected, ready }` (BR6.6, BR6.7).
- [x] `client/src/cart/cartStore.ts`:
  - per-table local storage, with lines from 1 to 20, the count and the submission key;
  - a total that leaves out sold-out lines (BR6.2, BR6.3, BR6.8).
- [x] `client/src/shell/DinerShell.tsx`:
  - the table check and "Table not found";
  - the bottom tab bar (Menu, Cart with its count, My orders), with the current tab highlighted;
  - the reconnecting banner;
  - the visit check, and the "This table was closed" reset with "Back to menu" (BR6.1, BR6.4, BR6.5).
- [x] `client/src/shell/StaffShell.tsx`: the staff header with "● Live" or "Reconnecting…" (BR7.1).
- [x] `client/src/App.tsx`: the routes of C6. Each screen is its own placeholder file under `client/src/screens/diner/` and `client/src/screens/staff/`, with its own `.css` beside it, and shows its heading only.
- [x] `data-testid` on every interactive element.

### Step 10: Frontend tests

- [x] `test/u1-walking-skeleton/cart-store.test.ts` (6 tests):
  - add, raise, lower and remove;
  - the 20 limit;
  - a separate cart per table;
  - kept across a reload (fake storage);
  - the key is reused until finished;
  - the total leaves out sold-out lines.
- [x] `test/u1-walking-skeleton/live-client.test.ts` (5 tests, a fake EventSource):
  - skips duplicates;
  - passes `stream.reload`;
  - a first-connect reload;
  - retries after 1 second;
  - `connected` follows the connection.
- [x] `e2e/u1-walking-skeleton/shell.spec.ts`:
  - `/table/5` shows the tab bar, and `/table/99` and `/table/abc` show "Table not found";
  - `/staff` shows "● Live";
  - 360 px with no sideways scroll;
  - each page shows within 1 second (NFR9).
- [x] `e2e/u1-walking-skeleton/live.spec.ts`:
  - an order placed through the API, then moved to Preparing, reaches the diner page's live client within 2 seconds;
  - the reconnecting banner shows when the stream drops, and clears on catch-up.
- [x] `e2e/u1-walking-skeleton/closed-table.spec.ts`:
  - after the test-hook close, an open `/table/5` shows "This table was closed" with an empty cart count within 2 seconds;
  - a page opened after the close starts empty.
- [x] `e2e/u1-walking-skeleton/mockup-match.spec.ts`:
  - for the parts U1 owns (the bottom tab bar, the diner and staff headers, "Table not found", "This table was closed" and the reconnecting banner), set up the same state;
  - check the mockup's words;
  - save the mockup and app screenshots side by side in `test-results/mockup-match/u1-walking-skeleton/`;
  - list the screen bodies left to U2, U3 and U4.

### Step 11: Environment and build configuration (US5.1)

- [x] `scripts/e2e-server.mjs`: delete the old e2e `DB_FILE`, build when needed, and start the server on `E2E_PORT`.
- [x] Run `npm test && npm run test:e2e`, and confirm the three result files are written.
- [x] Confirm `npm install && npm start` serves http://localhost:3000. The app on port 3000 is stopped again before the checkpoint.

### Step 12: Documentation and traceability

- [x] Write `code-summary.md`: what was built, how to run it, the test results, and "Bugs found by the tests and fixed".
- [x] Write `source-manifest.json` and `traceability.json` for this Unit.

## Story Traceability

| Story | Steps |
|---|---|
| US1.1 | 3, 5, 7, 9 (the menu API, "Table not found", the tab bar) |
| US1.2 | 5, 7 (sold-out marks and their event) |
| US1.3, US1.4 | 9, 10 (the cart store) |
| US1.5, US1.6 | 5, 6, 7, 8 (placement, key, sold-out check) |
| US2.1, US2.2 | 5, 6, 7, 8 (list, cancel, events, catch-up) |
| US3.1, US3.2, US3.3 | 5, 6, 7, 8 (board, moves, availability) |
| US4.3 | 5, 7, 9, 10 (the visit check, the reset, the test hook) |
| US5.1 | 1, 2, 3, 4, 7, 11 (one-command start, seed, durability) |

## Assumptions & Open Questions

- Node 24 is installed (checked: v24.21.0), so `node:sqlite` needs no extra package. Its experimental warning is turned off in the start scripts.
- Screen bodies are placeholders. U2, U3 and U4 replace their own files.
