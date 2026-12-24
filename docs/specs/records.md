# Records

What organizations, contacts and deals share: tables, forms, record pages, deleting and dates. What is particular to each is in `organizations.md`, `contacts.md`, `deals.md` and `activities.md`, beside this file.

## Decisions

- **11. Dates and "today".** Dates are calendar dates. "Today" follows the clock of the computer the backend runs on: this computer for `npm run dev` and `npm start`, and the team's time zone, Europe/Warsaw, on Render. What the browser works out itself, such as the "Late" tags and the date a form starts with, follows the device's clock, so the two agree while everyone is in the same time zone. A deal is late when it is open and its close date is before today. A follow-up is overdue when it is not done and its date is before today. It is upcoming when it falls today or in the next 7 days. A won or lost deal with a close date after today counts nowhere that looks back in time: not in the Won and Lost columns, revenue won or the win rate.
- **17. Who added it and who last changed it.** Every organization, contact, deal and activity records both, always from the signed-in person. Who added it never changes. Who last changed it goes with the updated time: an edit, moving a card and marking a follow-up done all count. A record that only loses a link, because another record was deleted, or whose card is renumbered, doesn't count as changed.
- **18. Two people at the same time: optimistic locking.** Every organization, contact, deal and activity has a version number, which goes up with each change. A form remembers the version it was opened with, and sends it when it saves. If the record has changed since, nothing is saved, and the form says "This record has changed since you opened it. Load the latest version, then make your change again." What was typed stays in the form until "Load the latest version" is chosen, which replaces it with the record as it is now. This also holds when the change was that a linked organization or contact was deleted: the form asks to load the latest version, which no longer has the link. Marking a follow-up done, moving a card to another stage and deleting are refused in the same way, with a message that asks for a refresh.
  - A record's version also goes up when it loses a link because another record was deleted. It stays the same when a card only changes its place within its column, since no form shows that.
  - Nothing updates while you look at a page: a teammate's changes show when a page is opened, refreshed or returned to from another tab or window. A form that is open keeps the version it was opened with. A record that a teammate has deleted says that it no longer exists, in place of its page. If its edit form or "Log activity" is open at that moment, the page waits until the form is closed, so that what was typed can still be copied.

## Rules

In the area files, \* marks a required field. Every record also has created and updated times, who added and last changed it (decision 17), and a version number (decision 18).

- **Text lengths:** an organization's name, website and industry, a contact's name, email, phone and job title, and a deal's name hold up to 255 characters. A longer one is refused with "Must be 255 characters or fewer." Notes and activity descriptions have no limit.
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
- The details end with who added the record and when: "Added by jane.smith@acme.com, Dec 20, 2026". A long address is cut, but never the date. Who last changed it is recorded, but not shown. Tables and pipeline cards show neither.

## API

| Endpoint | Purpose |
|---|---|
| `GET, POST /organizations`<br>`GET, PATCH, DELETE /organizations/{id}` | List with `q`, `sort`, `order`, `page` and `page_size`; create, read, update, delete. Contacts and deals follow the same pattern. Contacts also filter by `status` and `organization_id`. Deals also filter by `organization_id` and `contact_id`. Every record comes with `created_by` and `updated_by`, each an email, which are ignored when a request sends them. It also comes with its `version`. `PATCH` takes that in the body and `DELETE` in the address, as `?version=`. Both refuse a request without it (422), and one with an older version (409). |
| `GET /{organizations, contacts, deals}/{id}/delete-impact` | The counts for the delete dialog. |
| `GET /{organizations, contacts, deals}/{id}/timeline` | The timelines described in `organizations.md`, `contacts.md` and `activities.md`. |
