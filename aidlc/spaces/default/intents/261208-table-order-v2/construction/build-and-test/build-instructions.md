# Build Instructions: Table Order v2

How to install, build and start the whole app on a developer machine: v1 (U1 to U4) together with v2's Units U5 to U9.

## Sources

- Initial description: the v2 follow-up exercise built from `ideas/table-order-v2/IDEA.md`. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Each v2 Unit's `code-generation-plan.md`, `unit-test-instructions.md` and `code-summary.md`, under `construction/u5-foundation/`, `u6-diner-extras/`, `u7-kitchen-extras/`, `u8-order-recovery/` and `u9-ratings-and-sales/` `code-generation/`.
- `inception/requirements-analysis/requirements.md`: FR1.3 (the staff PIN), NFR5 (ports and database file) and NFR9 (runs locally).
- Project rules in `aidlc/spaces/default/memory/project.md`: ports and the database file from the environment, the verification command, and the browsers checked.

## Prerequisites

| Need | Version | Why |
|---|---|---|
| Node.js | 22.13 or later (checked on 24.21.0) | `package.json` `engines`; the server uses Node's built-in `node:sqlite` |
| npm | comes with Node | installs the dependencies |
| Google Chrome | installed in its usual place | the `chrome` browser project |
| Playwright browsers | Chromium and WebKit | `npx playwright install chromium webkit`. Firefox is never installed. |

v2 adds no dependency, no database server, no cloud account and no paid service (NFR9). SQLite is a file.

## Install

Run each command from the project root, as a command of its own:

1. `npm install`
2. `npx playwright install chromium webkit`

## Environment

Every setting comes from an environment variable and has a default. `server/config.ts` checks each one, and a bad value stops the start with an error naming the variable.

| Variable | Default | Used by |
|---|---|---|
| `PORT` | `3000` | the app the team uses (main folder only) |
| `DB_FILE` | `data/table-order.db` | the app's SQLite file. v1's data is kept: v2's data steps only add tables and columns, each run once. |
| `STAFF_PIN` (new in v2) | none: a random 6-digit PIN, printed once in the terminal at start | the one PIN every staff page asks for. Must be 4 to 6 digits, or the app stops at start with a message naming `STAFF_PIN` (FR1.3). It is never written into the code, the committed test files or a log (NFR2). |
| `E2E_PORT` | `3100` | the browser tests' own server; specs that need a second server use `E2E_PORT` + 100 and + 200 |
| `E2E_DB_FILE` | `test-results/e2e-db/table-order.db` | the browser tests' database, deleted before each run |
| `E2E_BROWSERS` | `chromium` | which browser projects run: any of `chromium`, `chrome`, `webkit`, comma-separated |
| `ENABLE_TEST_HOOKS` | off (`0`) | test-only routes (`/api/test/...`, including U8's recovery clock and the close-visit helper the browser tests use). The browser-test server turns it on, and the server then listens on 127.0.0.1 only. With it off, those routes answer 404 (`test/u8-order-recovery/recovery-api.test.ts`). |

The browser tests make up their own random `STAFF_PIN` when none is set (`playwright.config.ts`); it lives only in the environment of that run.

## Build

| Step | Command | Result in this run |
|---|---|---|
| Type check | `npx tsc --noEmit -p .` | exit 0 |
| Client bundle | `npm run build` (Vite) | exit 0: see `test-results.md` |

`npm start` builds `dist/` itself when it is missing or older than the sources.

## Start the app

Stop anything on port 3000 first, then run `npm start` (or, to choose the PIN, `$env:STAFF_PIN='4826'; npm start` in PowerShell or `STAFF_PIN=4826 npm start` in Bash). It serves http://localhost:3000:

| Page | Who | Needs the PIN |
|---|---|---|
| `/table/<1-10>` | the diner's phone: Menu, Cart, My orders, the 🛎 sheet (call, bill, My allergies) and, after the table closes, the rating smileys | no |
| `/staff` | Kitchen board, with call chips, timers, the "Unavailable" and "Delayed" marks and the chime | yes |
| `/staff/specials` | ★ Specials: launch and end the Chef's Special | yes |
| `/staff/sales`, `/staff/sales/<date>` | Sales: the last 30 days, and one day's visits | yes |
| `/staff/ratings` | Ratings: today's best and worst dishes | yes |
| `/staff/tables/<id>` | a table's bill and Close table | yes |

## Verify the build

- `npm test && npm run test:e2e` must exit 0 (NFR4). See `test-results.md`.
- The other browsers: `E2E_BROWSERS=chrome npx playwright test`, then `E2E_BROWSERS=webkit npx playwright test` (in PowerShell, set `$env:E2E_BROWSERS` first).
- After `npm start`: `/table/5` answers 200 with no PIN, `/staff` shows the PIN screen, and `/api/tables` lists 10 tables.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `EADDRINUSE` on 3000 or 3100 | another app or an earlier test server holds the port | stop it, or set `PORT` / `E2E_PORT` |
| The app stops at start naming `STAFF_PIN` | the PIN is not 4 to 6 digits | fix or unset `STAFF_PIN` |
| `ConfigError` naming another variable | the variable holds a value that is not allowed | fix or unset that variable |
| The staff PIN no longer works after a restart | no `STAFF_PIN` was set, so each start makes a new one | read the new PIN from the terminal, or set `STAFF_PIN` |
| "Too many tries" on the PIN screen | 5 wrong PINs in a row from this device | wait 30 seconds (FR1.5) |
| `browserType.launch: Executable doesn't exist` | the Playwright browser is not installed | `npx playwright install chromium webkit` |
| `chrome` project cannot launch | Google Chrome is not installed | install Chrome, or leave `chrome` out of `E2E_BROWSERS` |
| `EBUSY` removing `coverage/.tmp` on Windows after `npm test` | a file handle still open as Vitest tidies up, after every test has passed | run `npm test` again; it is not a test failure |
| `node:sqlite` not found | Node older than 22.13 | upgrade Node |
