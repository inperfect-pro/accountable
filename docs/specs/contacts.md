# Contacts

The rules for every table, form and record page are in `docs/specs/records.md`.

## Decisions

- **12. Contact status changes by hand only.** Winning a deal doesn't make its contact a customer.

## Record

| Record | Fields | Rules |
|---|---|---|
| Contact | name*, email, phone, job title, organization, status* (lead, qualified, customer; default lead) | Email, if given, must look like an email. A lead is a contact with the lead status, so there is no separate list of leads. |

\* required. Every record also has created and updated times, who added and last changed it, and a version number.

## Table

- Contacts: name, organization, job title, email, phone, status. Search covers name, email, phone, job title and organization. Status filter: All, Lead, Qualified, Customer. Sorted by name.

## Record page

- **Contact:** details, a link to their organization, their deals, and a timeline of their activities plus those on deals where they are the main contact.
