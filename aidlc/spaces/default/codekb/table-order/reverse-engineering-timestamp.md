# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-08
- Commit: 53854d7f38bc8ae0bc3f34913d621ed0bdf13d8d
- Repo: table-order (unrecorded project-root repo)
- Kind: first full scan (no prior store), Standard depth, for the piece of work "Table Order v2"
- Scanner: developer agent working alone (scan and synthesis)
- Left out unopened: `node_modules/`, `dist/`, `coverage/`, `test-results/`, `data/`, `data-v1/` (git-ignored build output, dependencies, test output and SQLite files); AI-DLC's own install and workspace; `aidlc-dashboard/`, `ideas/`, `V2 Scope/` (excluded by the brief)

## Scope of Analysis

```yaml
scope_version: 1
kind: full
intent: table-order-v2
fingerprint: 054926f82322dd38cf896af3b9e415a7979b560e
analyzed:
  paths:
    - ./
  components:
    - Server platform
    - Tables component
    - Menu component
    - Ordering component
    - Live-updates component
    - Billing component
    - Test hooks
    - API client
    - Cart store
    - Live client
    - Diner shell
    - Staff shell
    - Menu screen
    - Cart screen
    - My orders screen
    - Kitchen board screen
    - Availability panel
    - Table bill screen
    - Design tokens
    - Build and start scripts
    - Unit and integration tests
    - Browser tests
shallow:
  paths:
    - client/src/screens/diner/
    - client/src/screens/staff/
    - test/
    - e2e/
```
