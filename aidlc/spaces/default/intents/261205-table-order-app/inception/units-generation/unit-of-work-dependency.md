# Unit Dependencies

The dependency graph between the four Units in `unit-of-work.md`. It describes what depends on what. The order to build them in is set by the team's rules and decided at Delivery Planning.

## Sources

- Initial description: "Build the Table Order web app based on ideas/table-order/IDEA.md". [desc]
- Workflow-selected scope: `dpl-workshop`. [scope]
- The decomposition plan was approved as written. [Q1]
- The components are from `components.md`.

## Edge Block

```yaml
units:
  - name: u1-walking-skeleton
    kind: service
    depends_on: []
  - name: u2-diner-screens
    kind: ui
    depends_on: [u1-walking-skeleton]
  - name: u3-kitchen-board
    kind: ui
    depends_on: [u1-walking-skeleton]
  - name: u4-bill-and-close
    kind: service
    depends_on: [u1-walking-skeleton, u2-diner-screens, u3-kitchen-board]
```

**Note on U4's edges:** in U4's `depends_on`, `u2-diner-screens` and `u3-kitchen-board` are build-order edges only, chosen by the team. U4's code uses only `u1-walking-skeleton`.

## Dependency Graph

```mermaid
graph TD
  U2[u2-diner-screens] -->|code| U1[u1-walking-skeleton]
  U3[u3-kitchen-board] -->|code| U1
  U4[u4-bill-and-close] -->|code| U1
  U4 -.->|build order only| U2
  U4 -.->|build order only| U3
```

Text version:
- U2, U3 and U4 each need U1's code.
- U4 also lists U2 and U3 as build-order edges (dotted), so it is built after them.
- There are no cycles.

## What Each Edge Means

| Unit | Depends on | Why |
|---|---|---|
| U2 | U1 | Uses the menu, table and order APIs, the cart store, the live-event client and the diner shell |
| U3 | U1 | Uses the board query, the status-move and sold-out APIs, the live-event client and the staff shell |
| U4 | U1 | Uses Ordering's visit orders, Tables' visit close, LiveUpdates and the staff shell |
| U4 | U2, U3 | A build-order edge chosen by the team (project rules): Bolt 4 is built after Bolts 2 and 3 have merged. U4's code and tests use only U1, and pass without U2 or U3 |

## Integration Points

| Point | Provided by | Used by | Style |
|---|---|---|---|
| Menu API (list, sold-out mark) | U1 | U2, U3 | HTTP JSON, sync |
| Tables API (table check, current visit, "is visit open") | U1 | U2 (through the shell), U4 | HTTP JSON and in-process |
| Order API (place, list, board, cancel, move status) | U1 | U2, U3 | HTTP JSON, sync |
| Ordering and Tables in-process calls (visit orders, close visit, shared transaction) | U1 | U4 | In-process, inside one write transaction |
| Live events (order placed, status changed, order cancelled, item availability changed, table closed) | U1 (stream); U4 publishes table closed | U2, U3, and the U1 diner shell | Server-Sent Events, catch-up by sequence |
| Screen shells (routes, tab bar, headers, cart store) | U1 | U2, U3, U4 | Shared React modules. U1 gives each screen its own placeholder module and route entry, so a later Unit replaces only its own screen's files |
| Server route mounting | U1 (Platform mounts each component module it finds at start-up) | U4 adds Billing as a new module | Billing is a new file, so U4 changes no U1 file |
| Shared data | SQLite `DB_FILE`; each component writes only its own tables | All | — |

Contract Design pins down the exact shapes of the APIs, events and shared modules.

## Parallel Development

- **Can be built at the same time after U1:** U2 and U3. They have no edge between them, so each builds and passes its tests with only its own code and U1.
- **U4:** its code needs only U1. The team's build-order edges place it after U2 and U3.

## Walking Skeleton

U1 is the first Unit in the graph and the integrated slice:
- It runs on its own: the app starts with one command, both shells load, and an order can be placed, streamed, moved and seen on the diner stream.
- It needs nothing from later Units.
- The screens' bodies are filled in by U2, U3 and U4 without changing U1's contracts.
