# Technology Stack: table-order

Versions are the ones locked in `package-lock.json` (declared range in brackets).

## Languages

| Language | Where | Notes |
|---|---|---|
| TypeScript 5.9.3 [^5.7.2] | `server/`, `client/src/`, `test/`, `e2e/`, configs | `strict`, `noEmit`, `moduleResolution: Bundler`, `allowImportingTsExtensions` (imports end in `.ts` / `.tsx`), target ES2022 |
| JavaScript (ESM) | `scripts/*.mjs` | launchers only |
| CSS | `client/src/styles/tokens.css`, `shell/shell.css`, `screens/**/*.css` | custom properties; no preprocessor or CSS framework |
| SQL (SQLite dialect) | inline in `server/**` | `STRICT` tables, partial unique index, trigger |
| HTML | `client/index.html` | single page |

## Runtime

| Technology | Version | Purpose |
|---|---|---|
| Node.js | `>=22.13` (`engines`); this machine has 24.21.0 | server runtime; needed for `node:sqlite` |
| `node:sqlite` (`DatabaseSync`) | built into Node | the one SQLite connection, WAL mode |
| tsx | 4.23.15 [^4.19.2] | runs `server/main.ts` straight from TypeScript (no server build) |

## Server

| Library | Version | Purpose |
|---|---|---|
| express | 4.22.3 [^4.21.2] | routing, JSON body parsing (`express.json`, 100 kB), static files |
| Server-Sent Events | hand-written on `res.write` | live events, no library |

## Client

| Library | Version | Purpose |
|---|---|---|
| react, react-dom | 18.3.1 [^18.3.1] | UI, `StrictMode`, `useSyncExternalStore`, portals |
| react-router-dom | 6.30.6 [^6.28.0] | `BrowserRouter`, 5 screen routes plus a not-found page |
| Browser APIs | | `fetch` with `AbortController`, `EventSource`, `localStorage`, `crypto.getRandomValues`, `matchMedia('(prefers-reduced-motion)')` |

No state library, no CSS framework, no component library, no icon font (emoji are used as icons).

## Build

| Tool | Version | Purpose |
|---|---|---|
| vite | 6.4.6 [^6.0.0] | builds `client/` into `dist/`; dev proxy of `/api` to `PORT` |
| @vitejs/plugin-react | 4.7.0 [^4.3.4] | JSX transform |
| npm | lockfile v3 | package manager and scripts |

## Tests

| Tool | Version | Purpose |
|---|---|---|
| vitest | 3.2.7 [^3.0.0] | unit and integration tests, Node environment |
| @vitest/coverage-v8 | 3.2.7 [^3.0.0] | line coverage, 80% floor, `json-summary` |
| supertest | 7.3.2 [^7.0.0] | HTTP tests against the in-process Express app |
| @playwright/test | 1.65.2 [^1.49.0] | browser tests; Chromium by default, `chrome` and `webkit` projects through `E2E_BROWSERS`; Firefox deliberately not used |

## Types

@types/node 24.19.4 [^24.0.0], @types/express [^4.17.21], @types/react [^18.3.12], @types/react-dom [^18.3.1], @types/supertest [^6.0.2].

## Scripts (`package.json`)

| Script | Command |
|---|---|
| `start` | `node scripts/start.mjs` (build if stale, then serve on `PORT`, default 3000) |
| `build` | `vite build` |
| `test` | `vitest run --coverage` |
| `test:e2e` | `playwright test` (server on `E2E_PORT`, default 3100, fresh DB under `test-results/e2e-db/`) |
| `test:unit-only` | `vitest run test/u1-walking-skeleton` |

## Environment variables

| Variable | Default | Used by |
|---|---|---|
| `PORT` | 3000 | `server/config.ts`, `vite.config.ts` proxy |
| `E2E_PORT` | 3100 | `server/config.ts`, `playwright.config.ts`, `scripts/e2e-server.mjs` |
| `DB_FILE` | `data/table-order.db` | `server/config.ts` |
| `E2E_DB_FILE` | `test-results/e2e-db/table-order.db` | `playwright.config.ts`, `scripts/e2e-server.mjs` |
| `ENABLE_TEST_HOOKS` | off (`0`/`1`) | `server/config.ts`, `server/server.ts` |
| `E2E_BROWSERS` | `chromium` | `playwright.config.ts` |

## Not present

No Docker, no cloud or IaC files, no CI pipeline, no linter or formatter, no ORM or migration tool, no authentication library, no logging library (console only).
