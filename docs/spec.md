# Spec: Accountable

What Accountable is and does today. The stack is in `docs/TECH_STACK.md`, the look in the brand skill. A change that alters the product updates this spec in the same branch, so it always describes the product as it stands.

This file is the summary. The detail is in one file per area, in `docs/specs/`, and those files are part of this spec. Read this one first, then the area files your work touches. To check the whole app, read them all.

## The product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies they deal with, who their contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next. A team also needs to work on the same records and see who added them.

### What Accountable is

A business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team, shared on the web, that does the everyday CRM essentials well. It is sharp, modern and professional, and a pleasure to use. Supabase holds the data and the sign-in accounts, and Render runs the app. For development, it runs on one computer with Postgres in Docker, without either.

### Not in Accountable yet

Roles and permissions; adding people from inside the app; resetting a password, magic links or signing in with Google; assigning deals or follow-ups to a person; a full history of who changed what; a teammate's changes appearing while you look at a page; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## In short

- **Signing in:** everyone signs in with an email and password, and works on the same records. Each record shows who added it, and nobody overwrites a teammate's change without knowing.
- **Top bar:** on every page, a search box that finds any organization, contact or deal by name, and a menu under the first letter of your email with the theme and signing out.
- **Records:** organizations, contacts and deals, each with a table to search and sort, a form and a page of its own. Contacts and deals have activities, with follow-ups and a timeline.
- **Pipeline:** a board of the deals by stage. Dragging a card changes the deal's stage.
- **Dashboard:** the sales figures and charts, the follow-ups that are due and the recent activity.
- **Running it:** a React frontend and a Kotlin backend, as one service on Render with the data in Postgres on Supabase. For development, `npm run dev` runs it on one computer, with Postgres in Docker. Both start with sample data, and a command clears it from the shared one.

## Areas

| File | What it covers |
|---|---|
| [`docs/specs/sign-in.md`](specs/sign-in.md) | Signing in and out, people, sample teammates, and what the API refuses |
| [`docs/specs/search.md`](specs/search.md) | The search box in the top bar, and how every search matches |
| [`docs/specs/records.md`](specs/records.md) | What every table, form and record page shares, who added and last changed a record, two people at once, deleting, and what counts as late, overdue or today |
| [`docs/specs/organizations.md`](specs/organizations.md) | The organization record, its table and its page |
| [`docs/specs/contacts.md`](specs/contacts.md) | The contact record, its table and its page |
| [`docs/specs/deals.md`](specs/deals.md) | The deal record, its table and its page; stages, probability, expected revenue and close dates |
| [`docs/specs/activities.md`](specs/activities.md) | Notes, calls, emails and stage changes; follow-ups and timelines |
| [`docs/specs/pipeline.md`](specs/pipeline.md) | The board: columns, cards, dragging and card positions |
| [`docs/specs/dashboard.md`](specs/dashboard.md) | The figures, charts, follow-ups and recent activity |
| [`docs/specs/look.md`](specs/look.md) | Navigation, the top bar and its menu, light, dark and system, the chosen mockup, colors, type and tone |
| [`docs/specs/sample-data.md`](specs/sample-data.md) | What a new or reset database holds, and clearing it from the shared one |
| [`docs/specs/platform.md`](specs/platform.md) | Commands, settings, data, migrations, security, hosting, browser, formats, speed, architecture, errors, libraries, database and API conventions |
| [`docs/specs/testing.md`](specs/testing.md) | What the tests cover, and how a change is accepted |

## Decisions

Rules that settle questions the requirements below rely on. Each is in full in its area's file. The numbers never change, because the area files and past changes refer to them.

| Decision | File |
|---|---|
| 1. Won and Lost probabilities | `docs/specs/deals.md` |
| 2. Close date of a won or lost deal | `docs/specs/deals.md` |
| 3. Stage-change entries | `docs/specs/activities.md` |
| 4. The funnel uses stage history | `docs/specs/dashboard.md` |
| 5. Speed with several thousand records | `docs/specs/platform.md` |
| 6. A crowded pipeline | `docs/specs/pipeline.md` |
| 7. Internet only for the shared app | `docs/specs/platform.md` |
| 8. One command for someone non-technical | `docs/specs/platform.md` |
| 9. Stage colors | `docs/specs/look.md` |
| 10. Colored marks never stand alone | `docs/specs/look.md` |
| 11. Dates and "today" | `docs/specs/records.md` |
| 12. Contact status changes by hand only | `docs/specs/contacts.md` |
| 13. Light, dark and system | `docs/specs/look.md` |
| 14. One shared Accountable | `docs/specs/sign-in.md` |
| 15. People are shown by their email | `docs/specs/sign-in.md` |
| 16. Two ways to run it | `docs/specs/platform.md` |
| 17. Who added it and who last changed it | `docs/specs/records.md` |
| 18. Two people at the same time: optimistic locking | `docs/specs/records.md` |
| 19. Case never matters in a search | `docs/specs/search.md` |
| 20. A person's access is checked without asking Supabase each time | `docs/specs/sign-in.md` |
| 21. Only the backend reaches the tables | `docs/specs/platform.md` |
