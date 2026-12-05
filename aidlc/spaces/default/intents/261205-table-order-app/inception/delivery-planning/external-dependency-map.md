# External Dependency Map

The things outside the team that a Bolt (one build pass over one Unit of Work) could wait on.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". The app runs only on the local machine. [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]

## Dependencies

There are no external APIs, data feeds, approvals or other teams. The app runs only on the local machine. The only outside items are software packages and browsers, which install from the internet:

| Item | Needed by | Owner | Lead time | If it slips |
|---|---|---|---|---|
| npm packages (React, Express, SQLite driver, test tools) | Bolt 1, then every Bolt | The npm registry | Minutes, at `npm install` | Retry the install. Nothing else can start without it |
| Playwright Chromium and WebKit | Bolt 1 (Chromium); Build and Test (WebKit) | Playwright downloads | Minutes | Retry the download. Firefox is never installed (project rules) |
| Installed Google Chrome | Build and Test | The machine | Already installed | Build and Test reports it as not checked |

## Assumptions & Open Questions

- The workshop machine can reach the npm registry and the Playwright downloads.
