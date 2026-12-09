# Personas: Table Order v2

Four personas (Q2), drawn from the stakeholder map in Intent Capture and the requirements in `inception/requirements-analysis/requirements.md`. v1 had two (Dana the Diner and Sam the Staff Member); v2 splits staff by what they do, because the new features give the kitchen, the floor and the manager different jobs.

## P1 Dana the Diner

- **Role:** a guest at a table, ordering on their own phone at `/table/<id>`.
- **Goals:** order quickly and get exactly the dish they want; stay safe from their allergies; know when food is ready; get help or the bill without waving at staff.
- **Pain points:** dishes that can't be changed ("no onions"); finding out late that a dish contains something they can't eat; a dish running out after they ordered it, with nobody telling them; waiting to catch a waiter's eye.
- **Tech comfort:** medium; uses the phone one-handed.
- **Frequency:** a few times a month, a few minutes each visit.
- **Allergies:** some diners have them, some don't. Allergy shield and Smart Order Recovery are scenarios of Dana's, not a separate person.

## P2 Kai the Kitchen Cook

- **Role:** prepares the food and runs the kitchen board at `/staff`.
- **Goals:** see each new order the moment it lands, with every option on the ticket; see which orders are waiting too long; tell diners at once when a dish runs out or is delayed; run the chef's special.
- **Pain points:** missed tickets in a rush; dishes running out mid-service with no quick way to offer something else.
- **Tech comfort:** medium; uses a tablet on the pass with greasy hands, so taps must be big and few.
- **Frequency:** the whole shift.

## P3 Fran the Floor Staff Member

- **Role:** serves tables, answers calls and closes tables from the kitchen board and the table bill.
- **Goals:** see at a glance which table called for a waiter or the bill; mark the call answered; close tables correctly.
- **Pain points:** guests waving across the room; not knowing which table asked first.
- **Tech comfort:** medium.
- **Frequency:** the whole shift.

## P4 Morgan the Manager

- **Role:** runs the restaurant, starts the app, owns the staff PIN, and reads sales and ratings.
- **Goals:** keep the staff screens away from guests; see how each day went (visits, takings, best sellers, how fast orders were served); see which dishes guests liked or disliked today.
- **Pain points:** no protection on the staff view in v1; no record of past days; no feedback on dishes.
- **Tech comfort:** high.
- **Frequency:** daily, at the start and end of service.

## Relationships and Priority

| Rank | Persona | Why |
|---|---|---|
| 1 | P1 Dana the Diner | Most v2 features serve the diner, and the diner screens get the new look |
| 2 | P2 Kai the Kitchen Cook | Starts Smart Order Recovery and the chef's special; reads every new ticket detail |
| 3 | P3 Fran the Floor Staff Member | Answers calls and closes tables |
| 4 | P4 Morgan the Manager | Sets the PIN and reads sales and ratings |

Dana and Kai meet through tickets, recovery offers and specials; Dana and Fran through calls and the bill; Morgan protects the staff screens that Kai and Fran use, and reads the results of Dana's visits.
