# Records

What organizations, contacts and deals share: tables, forms, record pages, deleting and dates. What is particular to each is in `organizations.md`, `contacts.md`, `deals.md` and `activities.md`, beside this file.

## Decisions

- **11. Dates and "today".** Dates are calendar dates in the computer's time zone. A deal is late when it is open and its close date is before today. A follow-up is overdue when it is not done and its date is before today. It is upcoming when it falls today or in the next 7 days. A won or lost deal with a close date after today counts nowhere that looks back in time: not in the Won and Lost columns, revenue won or the win rate.

## Rules

In the area files, \* marks a required field. Every record also has created and updated times.

- **Deleting** asks first in a dialog that gives numbers, such as "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept without an organization." Linked records are unlinked, not deleted: deleting an organization unlinks its contacts and deals, and deleting a contact unlinks the deals where they are the main contact. Deleting a contact or deal deletes its own activities. Activities logged on a deal stay with the deal when its main contact is deleted.
- **Kept:** every change is saved at once, and is still there after a refresh and after a restart.

## Tables

For Organizations, Contacts and Deals:

- A search box that filters as you type, sortable column headings (click again to reverse), 25 rows a page with page controls, and a "New" button.
- Each row has Edit and Delete. Clicking elsewhere on a row opens the record's page.
- Adding and editing use the same form, in a panel that slides over the table. Organization and contact pickers are searchable. Picking a contact on a deal fills in an empty organization, and once an organization is chosen the contact picker lists its contacts first.

## Record pages

- Lists of contacts and deals on a record page show 25 at a time, with page controls when there are more.
- Every record page has Edit and Delete.

## API

| Endpoint | Purpose |
|---|---|
| `GET, POST /organizations`<br>`GET, PATCH, DELETE /organizations/{id}` | List with `q`, `sort`, `order`, `page` and `page_size`; create, read, update, delete. Contacts and deals follow the same pattern. Contacts also filter by `status` and `organization_id`. Deals also filter by `organization_id` and `contact_id`. |
| `GET /{organizations, contacts, deals}/{id}/delete-impact` | The counts for the delete dialog. |
| `GET /{organizations, contacts, deals}/{id}/timeline` | The timelines described in `organizations.md`, `contacts.md` and `activities.md`. |
