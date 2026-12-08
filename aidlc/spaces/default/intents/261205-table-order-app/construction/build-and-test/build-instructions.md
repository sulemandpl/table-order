# Build Instructions: Table Order

How to install, build and start the whole app (Units U1 to U4) on a developer machine.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- Each Unit's `code-generation-plan.md`, `unit-test-instructions.md` and `code-summary.md`, under `construction/u1-walking-skeleton/`, `construction/u2-diner-screens/`, `construction/u3-kitchen-board/` and `construction/u4-bill-and-close/` `code-generation/`.
- Project rules in `aidlc/spaces/default/memory/project.md` (ports and `DB_FILE` from the environment, the verification command, the browsers checked).

## Prerequisites

| Need | Version | Why |
|---|---|---|
| Node.js | 22.13 or later (checked on 24.21.0) | `package.json` `engines`; the server uses Node's built-in `node:sqlite` |
| npm | comes with Node | installs the dependencies |
| Google Chrome | installed in its usual place | the `chrome` browser project |
| Playwright browsers | Chromium and WebKit | `npx playwright install chromium webkit`. Firefox is never installed. |

No database server, cloud account or secret is needed. SQLite is a file.

## Install

Run each command from the project root, as a command of its own:

1. `npm install`
2. `npx playwright install chromium webkit`

npm may warn that esbuild's install scripts were not approved; the build works without them (U1 `code-summary.md`).

## Environment

Every setting comes from an environment variable and has a default. `server/config.ts` checks each one, and a bad value stops the start with an error naming the variable.

| Variable | Default | Used by |
|---|---|---|
| `PORT` | `3000` | the app the team uses (main folder only) |
| `DB_FILE` | `data/table-order.db` | the app's SQLite file |
| `E2E_PORT` | `3100` | the browser tests' own server; specs that need a second server use `E2E_PORT` + 100 and + 200 |
| `E2E_DB_FILE` | `test-results/e2e-db/table-order.db` | the browser tests' database, deleted before each run |
| `E2E_BROWSERS` | `chromium` | which browser projects run: any of `chromium`, `chrome`, `webkit`, comma-separated (added in this stage) |
| `ENABLE_TEST_HOOKS` | off | test-only routes; the browser-test server turns it on, and the server then listens on 127.0.0.1 only |

## Build

| Step | Command | Result in this run |
|---|---|---|
| Type check | `npx tsc --noEmit -p tsconfig.json` | exit 0 |
| Client bundle | `npm run build` (Vite) | exit 0: `dist/index.html`, one CSS file (29.55 kB) and one JS file (243.04 kB) |

`npm start` builds `dist/` itself when it is missing or older than the sources (`scripts/build-if-needed.mjs`).

## Start the app

`npm start` serves http://localhost:3000. Pages: `/table/<1-10>` (diner phone), `/staff` (Kitchen board), `/staff/tables/<id>` (Table bill). `/` redirects to `/staff`.

## Verify the build

- `npm test && npm run test:e2e` must exit 0 (NFR8). See `test-results.md`.
- After `npm start`: `/staff` and `/table/5` answer 200, and `/api/tables` lists 10 tables.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `EADDRINUSE` on 3000 or 3100 | another app or an earlier test server holds the port | stop it, or set `PORT` / `E2E_PORT` |
| `ConfigError` naming a variable at start | the variable holds a value that is not allowed | fix or unset that variable |
| A page route answers 404 or 500 from a worktree under `.aidlc/` | `res.sendFile` with an absolute path through a dot-folder | the server already uses `sendFile('index.html', { root: distDir })`; do not change it back |
| `browserType.launch: Executable doesn't exist` | the Playwright browser is not installed | `npx playwright install chromium webkit` |
| `chrome` project cannot launch | Google Chrome is not installed | install Chrome, or leave `chrome` out of `E2E_BROWSERS` |
| `node:sqlite` not found | Node older than 22.13 | upgrade Node |
