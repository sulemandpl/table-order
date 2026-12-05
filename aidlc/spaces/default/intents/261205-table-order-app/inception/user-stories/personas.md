# Personas

Two personas, from the intent statement's two user groups and the requirements (`inception/requirements-analysis/requirements.md`).

## P1. Dana the Diner

| Field | Detail |
|---|---|
| Role | A guest seated at a table, using their own phone on the table's page (`/table/:id`, standing in for a QR scan) |
| Goals | Order at their own pace without waiting for staff; know where each order is; cancel a mistake before the kitchen starts it |
| Pain points | Waiting to catch a server's eye; not knowing whether the kitchen has the order; losing a half-built order when the page reloads |
| Context | Phone in one hand, often several phones at one table; may lose connection briefly |
| Tech comfort | Medium: uses everyday apps, will not read instructions |
| Frequency | Once per visit, for 30 to 90 minutes |
| Requirements | FR1 to FR5, FR10.4, FR10.6, NFR1 to NFR3, NFR6 |

## P2. Sam the Staff Member

| Field | Detail |
|---|---|
| Role | Floor or kitchen staff, sharing the one staff view (`/staff`) on a tablet or laptop |
| Goals | See every new order at once; move orders through the kitchen; mark an item sold out; bill and close a table quickly |
| Pain points | Paper tickets lost between floor and kitchen; no single view of every table; tables left "occupied" after guests leave |
| Context | Busy service, glancing at the screen between tasks; more than one staff screen may be open |
| Tech comfort | Medium |
| Frequency | All through each service |
| Requirements | FR6 to FR11, NFR1, NFR3, NFR4, NFR6 |

## Relationships and Priority

- Dana creates the orders; Sam acts on them. Each persona sees the other's changes live, within 2 seconds (NFR1).
- Both personas are primary: the app fails its purpose if either one cannot finish their journey (scope document: all three features are Must Have).
- Sam also starts the app (one command), because the person running it on the local machine is staff.
