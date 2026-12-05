# Code Summary: U1 `u1-walking-skeleton`

The walking skeleton is built. It has:
- a Node/Express server on SQLite, with the Menu, Tables, Ordering and LiveUpdates components;
- the live event stream, which catches up after a reconnect;
- the React diner shell and staff shell, with one placeholder per screen.

All of Steps 1 to 12 of `code-generation-plan.md` are done. The verification command `npm test && npm run test:e2e` exits 0.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- `code-generation-plan.md` and `unit-test-instructions.md` (this folder).
- `functional-design/entities.md`, `rules.md`, `functional-spec.md` and `traceability.json` for this Unit.
- Contracts C1 to C6 (`contract-summary.md`), `unit-of-work.md`, `requirements.md`.
- The refined mockups and `shared.css`, which give the tokens, emoji, words and layout.
- Project rules in `aidlc/spaces/default/memory/project.md`. These cover:
  - ports and `DB_FILE` from env vars;
  - `sendFile('index.html', { root: distDir })`;
  - Playwright tests and the mockup match;
  - the verification command;
  - "regression: …" tests.

## How to run

| What | Command |
|---|---|
| Install | `npm install`, then `npx playwright install chromium` (Chromium only) |
| Start the app | `npm start`. It builds `dist/` when needed and serves http://localhost:3000 (`PORT`, default 3000). |
| Unit and integration tests | `npm test`. It writes `test-results/unit.json` and `coverage/coverage-summary.json`, with an 80% line threshold. |
| Browser tests | `npm run test:e2e`. It starts its own server on `E2E_PORT` (default 3100) with a fresh `test-results/e2e-db/table-order.db`, and writes `test-results/e2e.json`. |
| Database | `DB_FILE`, default `data/table-order.db` |

## Files created and modified

**Modified (one existing file)**
- `.gitignore`: added `data/`, `*.db-wal` and `*.db-shm`. `node_modules/`, `dist/`, `coverage/`, `test-results/` and `*.db` were already listed.

**Config and scripts**
- `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`
- `scripts/build-if-needed.mjs`, `scripts/start.mjs`, `scripts/e2e-server.mjs`

**Server**
- `server/config.ts`, `server/errors.ts`, `server/validation.ts`, `server/db.ts`, `server/context.ts`
- `server/app.ts`, `server/server.ts`, `server/main.ts`, `server/testHooks.ts`
- `server/components/menu/index.ts`, `repository.ts`, `seed.ts`
- `server/components/tables/index.ts`
- `server/components/ordering/index.ts`, `repository.ts`, `service.ts`
- `server/components/live-updates/index.ts`, `events.ts`, `hub.ts`

**Client**
- `client/index.html`, `client/src/main.tsx`, `client/src/App.tsx`
- `client/src/styles/tokens.css`
- `client/src/api/client.ts`
- `client/src/live/liveClient.ts`, `client/src/live/useLiveEvents.ts`
- `client/src/cart/cartStore.ts`
- `client/src/shell/ShellContext.tsx`, `DinerShell.tsx`, `StaffShell.tsx`, `shell.css`
- Placeholders, each with its own `.css`:
  - `client/src/screens/diner/MenuScreen.tsx`, `CartScreen.tsx`, `MyOrdersScreen.tsx`
  - `client/src/screens/staff/KitchenBoardScreen.tsx`, `TableBillScreen.tsx`

**Tests**
- `test/helpers/server.ts`
- `test/u1-walking-skeleton/`:
  - helpers: `fixtures.ts`;
  - test files: `db`, `menu`, `tables`, `ordering`, `live-updates`, `api`, `stream`, `platform`, `cart-store`, `live-client` and `api-client`, each ending `.test.ts`.
- `e2e/u1-walking-skeleton/`:
  - helpers: `helpers.ts`;
  - specs: `shell.spec.ts`, `live.spec.ts`, `closed-table.spec.ts`, `mockup-match.spec.ts`.

## Key implementation decisions

- **Database:** Node's built-in `node:sqlite` (`DatabaseSync`). Settings: WAL, foreign keys on, STRICT tables.
  - Writes run in `withWriteTransaction` (`BEGIN IMMEDIATE`), which refuses to nest.
  - `tx.afterCommit` callbacks run only after the commit, so an event is never streamed for a rolled-back change.
- **Components (C5):** each is a folder `server/components/<name>/index.ts`.
  - `createApp` loads them in name order.
  - It builds every component's services first, then mounts the routers under `/api`.
  - A broken component fails startup with an error that names it.
  - Each seed runs once and is recorded in `app_meta` as `seeded<Name>`.
- **One open visit per table:** enforced by a partial unique index (`visits_one_open_per_table`). A trigger stops `closedAt` from being changed once set.
- **Live stream:**
  - It opens with `stream.hello` (`streamId`, `lastSequence`), then replays missed events.
  - While replaying it holds live events, so the handover from replay to live has no duplicate and no gap.
  - It sends `stream.reload` when the stream id changed or the replay point is too old.
  - It sends a `: ping` every 15 s.
  - Events older than 1 h are pruned every 60 s.
  - The client skips duplicates by sequence, retries every 1 s and counts reconnects.
- **Diner shell:**
  - It checks the table first ("Table not found").
  - It adopts the visit into the cart.
  - It re-checks the visit on the first-connect reload, on `stream.reload` and on every reconnect (BR6.4).
  - It resets on a matching `table.closed`.
  - Screens put their controls into the shell through `HeaderSlot` portals (`actions`, `below`, `dock`), and hear the shell's stream through `useShellEvents`. No screen needs a second connection.
- **Serving:** screen routes use `res.sendFile('index.html', { root: config.distDir })`, so the app works from any folder, worktrees included. `/` redirects to `/staff`.
- **Test hooks:** mounted only when `ENABLE_TEST_HOOKS=1`. `playwright.config.ts` sets it for the e2e server only.
- **No secrets:** every setting comes from env vars and is validated in `server/config.ts`. A bad value fails startup with `ConfigError`, naming the variable.

## Test coverage summary

| Suite | Result |
|---|---|
| Unit and integration (Vitest), `npm test` | **78 passed of 78**, in 11 files |
| Browser (Playwright, Chromium), `npm run test:e2e` | **25 passed of 25** |
| Line coverage (v8, `server/**` and `client/src/**` `.ts`) | **93.74%** (threshold 80%) |
| Statements / branches / functions | 93.74% / 94.76% / 95.78% |

Exit codes:
- `npm test && npm run test:e2e`: **0**.
- The `npm start` check on port 3000 answered as follows; the app was then stopped and port 3000 is free:
  - `/staff`: 200;
  - `/table/5`: 200;
  - `/api/tables`: 10 tables;
  - `/`: 302 to `/staff`.

Unit tests per file:

| File | Tests |
|---|---|
| db | 8 |
| menu | 6 |
| tables | 6 |
| ordering | 9 |
| live-updates | 8 |
| api | 8 |
| stream | 5 |
| platform | 8 |
| cart-store | 8 |
| live-client | 6 |
| api-client | 6 |

Browser tests per spec:

| Spec | Tests |
|---|---|
| `shell.spec.ts` | 9, including 1 regression |
| `live.spec.ts` | 3 |
| `closed-table.spec.ts` | 3 |
| `mockup-match.spec.ts` | 10 |

The timed targets were met; neither limit was relaxed:
- an order and its status move reach the diner page within 2 s;
- the closed-table reset shows within 2 s;
- every page shows within 1 s (NFR9).

Mockup match:
- 10 cases, saved side by side in `test-results/mockup-match/u1-walking-skeleton/` (30 PNGs).
- `left-out.json` lists the screen bodies left to U2, U3 and U4.
- Every screenshot pair was checked. The header, the tab bar, "Table not found", "This table was closed" and the reconnecting banners match the mockups.

Files with low coverage, and why:
- `client/src/live/useLiveEvents.ts`: a React hook, exercised only by the browser tests.
- `server/main.ts`: the process entry point, exercised by `npm start` and the e2e server.

## Tests written but not run

None. Every test written was run and passes.

WebKit and the installed Google Chrome are not run here. The plan leaves them to Build and Test, and Firefox is never installed.

## Deviations from the plan

- **Closed state button:** reads "Start a new order", as in the refined mockup `my-orders.html?state=closed`. The plan's wording is "Back to menu". It returns to the Menu.
- **Extra test file:** `test/u1-walking-skeleton/api-client.test.ts` (6 tests for `apiGet` and `apiSend`, the timeout and `ApiError`). The plan does not list it.
- **Extra test hook:** `POST /api/test/streams/drop`, which ends every open stream so the reconnect tests can run. Like the close-visit hook, it exists only with `ENABLE_TEST_HOOKS=1`.
- **Additive shell API:** `HeaderSlot` slots (`actions`, `below`, `dock`) and `useShellEvents` in `ShellContext.tsx`. U2 to U4 can place their controls in the shell without changing it.
- **`/` route:** redirects to `/staff`. The plan does not name a root page.
- **Close-visit service:** `menu.closeVisit` is an alias of `tables.closeVisit`, because the C5 YAML lists it under menu.
- **Seed emoji:** Lemon Cheesecake uses 🍰 and Iced Coffee uses ☕, as the refined mockups show them, instead of the brief's 🍋 and 🧋.
- **Staff "● Live":** drawn as the mockup's CSS dot followed by the word "Live", not a literal "●" character.
- **`.gitignore`:** most of the listed entries were already there. Only `data/`, `*.db-wal` and `*.db-shm` were added.
- **`npm install` audit:**
  - It reports 9 vulnerabilities (6 moderate, 1 high, 2 critical) in the dependency tree. They are not fixed here; `npm audit fix` would change versions the plan pins.
  - npm also warned that esbuild's install scripts were not approved. The build works without them.

## Code review findings fixed

The code review (`reviews/review-01.md`) came back READY with 5 Minor findings, all handled in this Unit:

1. **Coverage covers `.ts` files only.** The 93.74% line figure counts `server/**/*.ts` and `client/src/**/*.ts`. The `.tsx` shell components are exercised by the browser tests, not by `npm test`, so they are outside that figure. This follows the approved plan's coverage scope, and the 80% threshold is unchanged.
2. **Test hooks reachable from the network.**
   - `server/server.ts` `startServer()` now listens on `127.0.0.1` whenever `ENABLE_TEST_HOOKS=1`, and on `0.0.0.0` otherwise.
   - Regression test: `test/u1-walking-skeleton/platform.test.ts`, "regression: listens on loopback only while the test hooks are on". It was checked to fail without the fix.
3. **A stream that failed at its hello stayed subscribed.**
   - `server/components/live-updates/hub.ts` `open()` now unsubscribes and stops the keep-alive when the hello or the replay throws.
   - Regression test: `test/u1-walking-skeleton/live-updates.test.ts`, "regression: a stream whose hello cannot be written is not left subscribed". It was checked to fail without the fix.
4. **Wording that follows the mockups.** The seed emoji (🍰, ☕) and the "Start a new order" button follow the refined mockups the team approved, not the plan's wording. The team can confirm them at the U1 sign-off.
5. **`npm audit`.**
   - `npm audit --omit=dev` reports 2 runtime findings, both in `react-router` 6 (1 high, 1 moderate):
     - open redirects through `<Link>` and `useNavigate` with untrusted paths;
     - server-rendering hydration;
     - ReDoS in `matchPath`.
   - None of these affects this app:
     - it navigates only to fixed internal routes;
     - it does no server rendering;
     - it runs on the local machine only.
   - The fix is React Router 7, a breaking upgrade that the plan does not name. It is not done here; it is recorded as a known risk.
   - The other 7 findings are in development-only tools.

After these fixes: 80 of 80 unit and integration tests pass in this Unit's run.

## Bugs found by the tests and fixed

1. **The shells rendered nothing (React error #185, "Maximum update depth exceeded").**
   - What went wrong: both shells made a new ref callback for each header slot on every render. React detached and re-attached the slot element each time, each call set state, and that state change rendered again, without end. `/table/<id>` and `/staff` showed a blank page.
   - Where it was fixed:
     - `client/src/shell/ShellContext.tsx`, lines 37-53: a new `useSlotRefs()` that keeps one stable ref per slot (`useMemo`) and sets state only when the element changes.
     - `client/src/shell/DinerShell.tsx`, line 116 (`useSlotRefs()`) and lines 220, 223 and 240 (`ref={slotRefs.…}`).
     - `client/src/shell/StaffShell.tsx`, line 47 (`useSlotRefs()`) and lines 79 and 95.
   - Regression test: `e2e/u1-walking-skeleton/shell.spec.ts`, **"regression: the shells render without a React update loop from the header slot refs"**. It was checked to fail without the fix (page error #185) and passes with it.

Test-code mistakes, fixed in the tests and not app bugs:
- `db.test.ts`: the bad-path case now blocks the folder with a file.
- `live-updates.test.ts`: the first case now uses the real hub from `hubFor(ctx)`.
- `mockup-match.spec.ts`: compares words with `textContent`, because CSS upper-casing changes `innerText`.
