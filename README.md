# Table Order

Table Order is a local-first restaurant ordering app. Diners browse a menu and
order from their table; staff manage kitchen orders, table bills, specials,
sales reports, and ratings.

## Features

- **Diner ordering:** browse the menu, manage a cart, place orders, and follow
  their status.
- **Live kitchen board:** staff see incoming orders and update their progress.
- **Table billing:** review a table's bill and close the visit.
- **Staff tools:** manage limited-time specials, review sales, and see diner
  ratings.
- **Staff PIN:** staff pages are protected by a PIN.

## Requirements

- Node.js **22.13 or newer**
- npm

## Run locally

From the project root:

```powershell
npm install
npm start
```

`npm start` builds the client if needed and starts the API and web app together.
Open:

- Staff: [http://localhost:3000/staff](http://localhost:3000/staff)
- Diner table 1: [http://localhost:3000/table/1](http://localhost:3000/table/1)

**When you run the backend server, its terminal prints the staff PIN; check
that terminal to retrieve it.** If you want to set your own PIN, provide 4–6
digits before starting:

```powershell
$env:STAFF_PIN = "1234"
npm start
```

The app uses SQLite and creates its default database at `data/table-order.db`.
To keep local data between runs, leave this setting unchanged.

### Optional: run the client and API separately

Use two terminals from the project root:

```powershell
# Terminal 1: API on port 3000
npx tsx server/main.ts
```

```powershell
# Terminal 2: Vite client on port 5173
npx vite --host 127.0.0.1
```

Open [http://localhost:5173](http://localhost:5173). Vite proxies `/api`
requests to the API on port 3000.

## Configuration

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | App and API port. |
| `DB_FILE` | `data/table-order.db` | SQLite database path, relative to the project root unless absolute. |
| `STAFF_PIN` | Generated at startup | Optional staff PIN; must contain 4–6 digits. |
| `E2E_PORT` | `3100` | Port used by the end-to-end test server. |
| `ENABLE_TEST_HOOKS` | `0` | Set to `1` only when test hooks are needed. |

## Tests and build

```powershell
npm run build       # Build the client
npm test            # Unit and integration tests with coverage
npm run test:e2e    # Playwright end-to-end tests
```

The Playwright tests may require browser dependencies to be installed for your
environment.

## Tech stack

- **Client:** React, TypeScript, Vite, React Router
- **Server:** Node.js, TypeScript, Express
- **Persistence:** SQLite
- **Live updates:** Server-Sent Events
- **Testing:** Vitest, Supertest, Playwright

## Project layout

```text
client/       React application
server/       Express API, SQLite storage, and server components
test/         Unit and integration tests
e2e/          Playwright browser tests
scripts/      Build and local server scripts
data/         Local SQLite database
```
