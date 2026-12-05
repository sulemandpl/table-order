# Intent Statement: Table Order Web App

The team will build the Table Order web app described in the project brief. [desc]

## Problem Statement

Diners wait for staff to take their order and cannot see how it is progressing, while staff juggle orders without one live view of every table. [Q1]

Ordering from the table, a live kitchen board and a one-click bill and close remove the wait and the guesswork. [Q1]

## Target Customer

| User group | Who they are | How they benefit | Source |
|---|---|---|---|
| Diners | People seated at a table, using the customer view (opening `/table/5` stands in for scanning a QR code at that table) | Order at the table without waiting for staff, and see how their order is progressing | [Q1] [Q2] |
| Restaurant staff | Floor and kitchen staff, sharing the one staff view at `/staff` | One live view of every table's orders, and a one-click bill and close | [Q1] [Q2] |

- There are two user groups, not three: floor and kitchen staff share the one staff view rather than each having a view of their own. [Q2]

## Success Metrics

Each measure has a clear pass or fail check; later stages test against them. [Q3]

| ID | Measure | Pass when | Source |
|---|---|---|---|
| SM1 | New orders reach staff live | A newly placed order appears on the staff board within 2 seconds, highlighted | [Q3] |
| SM2 | Diners see status changes | A status change (Pending, Preparing, Completed) made by staff shows on the diner's view | [Q3] |
| SM3 | The cart is not lost | The diner's cart is still there, unchanged, after a page refresh | [Q3] |
| SM4 | Tables turn over cleanly | Closing a table archives the visit and resets the table | [Q3] |
| SM5 | The screens match the design | The five built screens (Menu, Cart, My Orders, Kitchen Board, Table Bill) match their mockups | [Q3] |
| SM6 | It starts with one command | `npm install && npm start` starts everything, and the app opens at http://localhost:3000 | [Q3] |

## Initiative Trigger

This is the workshop exercise: the team builds a realistic app end to end in one session of about 5 hours, with AI-DLC guiding each step. [Q5]

## Initial Scope Signal

- Workflow plan (workflow-selected): `dpl-workshop`. [scope]
- Product boundary (confirmed by the team): this first version leaves out exactly the brief's out-of-scope list: payments, QR code generation, multi-language, menu management, past-visit history, notifications and cloud deployment. [Q4]
- The app runs locally only. [Q4]

## Assumptions & Open Questions

- The brief's five open questions are decided when requirements are written: they are the first questions of Requirements Analysis. [assumption]
- The team follows progress at each step's approval and on the workshop dashboard. There is no separate status report. [assumption]
- SM2's time limit is 2 seconds, the same as SM1's. Requirements Analysis confirms or changes it. [assumption]
- After a table is closed, its customer view shows an empty cart and no orders, ready for the next diner. [assumption]
- The success measures check that the product is delivered and works. They do not measure restaurant outcomes such as waiting time. [assumption]
