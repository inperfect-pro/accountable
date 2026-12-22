# Spec: Accountable

What Accountable is and does today. The stack is in `docs/TECH_STACK.md`, the look in the brand skill. A change that alters the product updates this spec in the same branch, so it always describes the product as it stands.

## The product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies they deal with, who their contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

A business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one salesperson, running on their own computer, that does the everyday CRM essentials well. It is sharp, modern and professional, and a pleasure to use. No other systems are involved.

### Not in Accountable yet

Sign-in, user accounts or several users sharing data; a record of who did what; access from beyond the computer it runs on; following the device's own light or dark setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Decisions

Rules that settle questions the requirements below rely on.

1. **Won and Lost probabilities.** Won is 100% and Lost 0%, beside New 5%, Qualified 20%, Proposal 40% and Negotiation 70%.
2. **Close date of a won or lost deal.** Moving a deal to Won or Lost sets its close date to today. It can be edited afterwards. Moving it back to an open stage keeps the date, so the deal may show as late until the date is changed. In the deal form, choosing Won or Lost fills in today's date, and going back to an open stage before saving brings back the date it replaced, unless it was typed over.
3. **Stage-change entries.** Besides note, call and email, there is a fourth activity type, `stage_change`, created only by the app. It can't be edited or deleted by hand, and it is deleted with its deal.
4. **The funnel uses stage history.** "How much value reaches each stage" counts a deal now in Negotiation, or lost there, as having reached New, Qualified and Proposal. It is worked out from the stage-change entries. A deal created at a later stage counts as having passed the earlier ones.
5. **Speed with several thousand records.** Tables page, search and sort on the server, 25 rows a page. `npm run seed -- --large` loads about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities, so the speed can be tried by hand, and the tests use the same data set.
6. **A crowded pipeline.** Every card is rendered, with light markup, in plain (not virtual) columns. With the large data set a drag starts in about 0.2s. If that changes, the drag-and-drop library's virtual-list mode is the fallback.
7. **No internet.** The three fonts are bundled through the Fontsource npm packages.
8. **One command for someone non-technical.** Node.js and Java 25 are installed once, then `npm install` once and `npm run dev` from then on. The first run downloads Gradle and the backend's libraries by itself. `docs/STATUS.md` says how.
9. **Stage colors.** New Marigold, Qualified Cerulean, Proposal Coral, Negotiation Midnight, Won Sea Green, and Lost a grey mixed from Midnight (`#7D959D`). Raspberry is kept for alerts. This order passes the colour-blindness check and keeps Marigold and Coral, which are hard to tell apart, from being neighbours. It departs from the brand's order for side-by-side series so that neighbours stay distinct and Won reads as success. In dark mode, Negotiation is Sea Mist `#CDD8DB` and Lost a darker grey (`#6E8790`), since Midnight disappears on a dark background. The other four stay the same, and the dark set passes the same check.
10. **Colored marks never stand alone.** In light mode, Sea Green, Marigold and Coral fall below 3:1 contrast on white. In dark mode, every stage color reaches 3:1 on a dark panel, but Cerulean (3.4:1) and the Lost grey (3.6:1) only just do. So in both modes every stage color comes with the stage name, every chart has labels, a tooltip and a table view, and text uses the shades listed under Look.
11. **Dates and "today".** Dates are calendar dates in the computer's time zone. A deal is late when it is open and its close date is before today. A follow-up is overdue when it is not done and its date is before today. It is upcoming when it falls today or in the next 7 days. A won or lost deal with a close date after today counts nowhere that looks back in time: not in the Won and Lost columns, revenue won or the win rate.
12. **Contact status changes by hand only.** Winning a deal doesn't make its contact a customer.
13. **Light and dark mode.** The app opens in light mode until dark mode is chosen. The choice is saved in the browser, not the database, so it is kept after a refresh and a restart on this computer, and it isn't reset by `npm run seed`. A page opens straight in the saved mode, without showing light mode first. If the browser refuses to save the choice, the mode still switches for that visit and the next page load opens in light mode. A second open tab keeps its mode until it is reloaded. The device's own light or dark setting is ignored.

## Requirements

### Records

| Record | Fields | Rules |
|---|---|---|
| Organization | name*, website, industry, notes | Has many contacts and deals. |
| Contact | name*, email, phone, job title, organization, status* (lead, qualified, customer; default lead) | Email, if given, must look like an email. A lead is a contact with the lead status, so there is no separate list of leads. |
| Deal | name*, organization, main contact, stage* (default New), value* (US dollars, cents optional, 0 up to $100,000,000,000), probability* (0 to 100%), close date* (expected or actual), position in its column | Probability follows the stage, below. |
| Activity | type* (note, call, email, stage_change), contact *or* deal (exactly one), description*, happened at* (date and time, default now), follow-up date, done | Done only applies with a follow-up date. A stage_change also records the old and the new stage. |

\* required. Every record also has created and updated times.

- **Probability:** a deal takes its stage's usual probability (decision 1) when it is created and whenever its stage changes, wherever the change is made. In the deal form, choosing a stage fills in its probability, which can then be typed over. The value saved is the one in the field, and a probability set by hand is kept until the stage changes.
- **Expected revenue** of a deal is value × probability. Totals and expected revenue count open deals only (every stage but Won and Lost).
- **Stage changes,** by dragging, the stage selector or the form, log a stage-change entry "Moved from Proposal to Negotiation", which shows in the deal's timeline and the dashboard's recent activity. A deal that changes stage outside the board goes to the top of its new column. A new deal also starts at the top of its column.
- **Deleting** asks first in a dialog that gives numbers, such as "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept without an organization." Linked records are unlinked, not deleted: deleting an organization unlinks its contacts and deals, and deleting a contact unlinks the deals where they are the main contact. Deleting a contact or deal deletes its own activities. Activities logged on a deal stay with the deal when its main contact is deleted.
- **Kept:** every change is saved at once, and is still there after a refresh and after a restart.

### Sections

**Navigation.** A sidebar with the sections in the order they're used most: Dashboard, Pipeline, Deals, Contacts, Organizations. The app opens on the Dashboard. Each page has its own URL, so refresh and the back button work. A URL that matches no page, or a record id that can't exist, shows "Page not found". At the bottom of the sidebar, on every page, a toggle switches between light and dark mode (decision 13).

**Tables** (Organizations, Contacts, Deals):

- A search box that filters as you type, sortable column headings (click again to reverse), 25 rows a page with page controls, and a "New" button.
- Each row has Edit and Delete. Clicking elsewhere on a row opens the record's page.
- Adding and editing use the same form, in a panel that slides over the table. Organization and contact pickers are searchable. Picking a contact on a deal fills in an empty organization, and once an organization is chosen the contact picker lists its contacts first.
- Organizations: name, industry, website, contacts, open deals, open value. Search covers name, industry and website. Sorted by name.
- Contacts: name, organization, job title, email, phone, status. Search covers name, email, phone, job title and organization. Status filter: All, Lead, Qualified, Customer. Sorted by name.
- Deals: name, organization, main contact, stage, value, probability, expected revenue, close date. Search covers name, organization and contact. Sorted by close date, soonest first. A late deal shows a "Late" tag and its close date in the alert color.

**Record pages:**

- **Organization:** details, its contacts, its deals, and a timeline of the activities of its contacts and deals.
- **Contact:** details, a link to their organization, their deals, and a timeline of their activities plus those on deals where they are the main contact.
- **Deal:** details with a "Late" tag if late, links to its organization and main contact, a stage selector and its timeline.
- Lists of contacts and deals on a record page show 25 at a time, with page controls when there are more.
- Every record page has Edit and Delete.
- Contact and deal pages have "Log activity": type, description, when it happened (default now), and an optional follow-up date. The dashboard has it too (see Chosen mockup), and there the form first asks for the contact or deal, through a searchable picker.
- Timeline entries can be edited, deleted and, with a follow-up, marked done. Stage changes are the exception, as in decision 3. Timelines are newest first, by when it happened.

**Pipeline:**

- Six columns in stage order. Above the board: the count, total value and expected revenue of all open deals. Each open column's header shows its stage, count, total value and expected revenue. The Won and Lost headers show count and value, labelled "Last 30 days".
- A card shows the deal name, organization, value and close date. A late card shows a "Late" tag and its close date in the alert color.
- Dragging a card to another column changes its stage and probability, logs the stage change and saves its position. Dragging within a column saves the new position. A card stays exactly where it is dropped, also after a refresh. All totals change the moment a card is dropped.
- If saving a move fails, only that card goes back and a message says so. If the board has changed since it was loaded, the move is refused and the message asks for a refresh.
- Each column has "Add deal", which opens the deal form with that stage set.
- Won and Lost show only deals whose close date is in the last 30 days, up to today. Older closed deals are still in the Deals table.
- Clicking a card opens the deal.
- Cards can also be moved with the keyboard.

**Dashboard:**

- **Four figures:** open pipeline value, expected revenue, revenue won this month (with last month's figure beside it), and the win rate over the last 90 days (won ÷ won and lost, by close date). Where each one sits is set by the chosen mockup.
- **Line chart:** revenue won by month over the last 12 months, with the latest month labelled.
- **Bar chart:** deals won and lost by month over the last 12 months, side by side on one axis, with a legend.
- **Funnel:** for deals created in the last 12 months, the value that reached each stage from New to Won (decision 4). A tapered funnel, one band per stage, each labelled with its stage, value and its share of the previous stage.
- **Pipeline by stage:** one horizontal bar of the open stages, each segment sized by value and labelled. Clicking it opens the Pipeline.
- **Follow-ups:** overdue first, then due today and in the next 7 days. Each one shows its contact or deal with a link, and a checkbox marks it done. A follow-up stays until it is marked done.
- **Recent activity:** the latest 20 entries of any type, stage changes included, each linking to its contact or deal.
- Every chart has a hover tooltip with exact figures and a "Table" toggle that shows its numbers.
- Follow-ups and recent activity show 8 entries, then "Show more".
- Figures come from the current data, so a deal marked Won or a new follow-up shows as soon as the dashboard is opened.

### Sample data

Filled in when the database is new, and again by `npm run seed`, which empties the database first. Dates are set relative to today, so the data always looks current. About:

- 15 organizations across at least 6 industries
- 45 contacts: about 20 leads, 12 qualified and 13 customers
- 40 deals:
  - some at every open stage
  - about 14 won and 8 lost over the last 12 months, some of each in the last 30 days
  - several open deals closing in the months ahead
  - 4 running late
- 120 activities:
  - stage-change history for every deal past New
  - about 6 follow-ups due in the next 7 days and 4 overdue

Names, companies and notes are realistic and in plain business English. Deal values range from about $2,000 to $120,000.

`npm run seed -- --large` loads the large data set from decision 5 instead. It is generated with a fixed random seed, so every run gives the same data.

### Non-functional

- **Commands:** `npm run dev` starts both servers and prints the address to open. `npm run seed` resets the data. `npm test` runs every test and needs nothing else running. All three work on Mac, Linux and Windows.
- **Browser:** the current Google Chrome is the supported browser. Light mode by default, with a dark mode (decision 13). Layouts are for laptop and desktop screens, 1280px wide and up.
- **Offline and local:** it works with no internet connection. Both servers listen on this computer only (localhost), and the API refuses a request addressed to any host name but `localhost` and `127.0.0.1`.
- **Data:** kept in one SQLite file, `backend/data/accountable.db`, which git ignores. `DATABASE_URL` overrides it, in the form `sqlite:///path/to/file.db`, without options. The app refuses to start, and says why, when `DATABASE_URL` has another form, or when it isn't set and the app is started outside the project's main folder. The tests use their own database, even when `DATABASE_URL` is set. Tables are created when the app starts and the file is new. There is no migration tool yet.
- **Language and formats:** the interface and sample data are in English. Dates like "Dec 20, 2026", times like "3:45 PM", money like "$12,500", with cents shown only when they aren't zero. Large figures on the dashboard may be shortened ("$1.2M"), with the full amount in the tooltip.
- **Speed:** with the large data set, every screen shows its data in under a second on a typical laptop, and search, sorting and dragging respond with no visible delay.
- **Quality:** there are no errors in the browser console on any screen, in either mode. The one exception is opening a record that doesn't exist: the server answers 404, and Chrome logs that as an error.

### Acceptance

Passing tests is necessary but not enough. Before a change that the user can see is called done:

1. The agent runs the app and uses every section and action the change touches in Chrome, the way a salesperson would, through the Playwright MCP server. A change to how screens look is checked in both modes.
2. It saves a screenshot of every screen it checked in `docs/acceptance/`, beside a short `report.md` that lists what was checked, what passed and what didn't.
3. The owner then checks the app themselves and accepts it.

## Design

### Architecture

```
frontend/ (React, Vite, TypeScript)  --JSON over HTTP-->  backend/ (Spring Boot, Kotlin)  -->  SQLite (Exposed)
```

- The root `package.json` holds the scripts and has `frontend/` as an npm workspace. `backend/` is a Gradle project with its own wrapper, which the npm scripts call.
- In development, Vite serves the frontend and forwards `/api` to the backend, so the browser talks to one address.
- The backend uses Exposed's SQL DSL with no raw SQL. Requests to the database take turns, since SQLite has one writer at a time.
- **Errors** come back as 4xx with `{"errors": {field: message}}`, in plain English, so a form can show each message next to its field. `form` stands for the request as a whole.
- **Every problem with a request is listed in one response** (422), so that nobody has to fix them one at a time: missing fields, wrong types, values out of range or not among the options, badly formed emails, links to records that are gone, and rules across fields. The same goes for ids, filters, sorting and paging in the address. Each field has one message, a rule across fields says nothing about a field that is already refused, and nothing is saved unless the list is empty.
- Three errors come on their own: a body that isn't a JSON object, a record that no longer exists (404, once the request itself is fine), and a card dropped on a stale board.
- Money is stored as whole cents in an integer.
- **Code is grouped by business module,** not by kind of file. Today there is one module, `crm` (`accountable.crm` in `backend/src/main/kotlin/`, `frontend/src/crm/`), split into layers on the backend and with one folder per kind of record on the frontend. Shared code (`shared` on the backend, `frontend/src/api`, `lib` and `components`) never imports from a module. On the frontend, a module registers itself with one line in `frontend/src/App.tsx` (routes and rail items). On the backend, Spring finds its controllers, its sample data (a `SampleData`) and its tables (a `ModuleTables`).
- **The backend follows a clean architecture:** dependencies point inward, from the adapters to the use cases to the domain. `docs/STANDARDS.md` describes the layers, and ArchUnit tests enforce them. The seed command calls the same use cases as the API.

### Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server data, caching, instant updates | TanStack Query |
| Tables | TanStack Table |
| Drag and drop | `@hello-pangea/dnd` (built for boards of lists, keyboard support, a virtual-list mode for decision 6) |
| Charts | Recharts |
| Forms and validation | React Hook Form with Zod |
| Dates | date-fns |
| Fonts | Fontsource: Instrument Sans, Instrument Serif, JetBrains Mono |
| Dialogs and the slide-over panel | Radix UI Dialog |
| Searchable pickers | Downshift |
| Save confirmations | Sonner |
| Icons | lucide-react |
| Backend | Spring Boot (Web MVC), Exposed, SQLite JDBC |
| Running both servers | concurrently |

### Database

- **Tables:** `organizations`, `contacts`, `deals` and `activities`.
- **Foreign keys:** from contacts and deals with `ON DELETE SET NULL`; from activities with `ON DELETE CASCADE`. On SQLite, foreign keys are switched on for every connection.
- **Indexes:** on every foreign key and sortable column, and on `deals(stage, position)`, `deals(close_date)` and `activities(follow_up_date, done)`.
- **Card position:** a number within its stage. A card dropped between two others takes the midpoint of their positions. When the gap gets too small, that column is renumbered. One request sets stage and position together.

### API

All under `/api`, JSON in and out.

| Endpoint | Purpose |
|---|---|
| `GET, POST /organizations`<br>`GET, PATCH, DELETE /organizations/{id}` | List with `q`, `sort`, `order`, `page` and `page_size`; create, read, update, delete. Contacts and deals follow the same pattern. Contacts also filter by `status` and `organization_id`. Deals also filter by `organization_id` and `contact_id`. |
| `GET /{organizations, contacts, deals}/{id}/delete-impact` | The counts for the delete dialog. |
| `GET /{organizations, contacts, deals}/{id}/timeline` | The timelines described above. |
| `POST /activities`<br>`PATCH, DELETE /activities/{id}` | Log, edit (including done) and delete. Refused for stage_change. |
| `GET /pipeline` | Open deals, plus Won and Lost from the last 30 days, grouped by stage and in position order. The browser works out the totals from the cards, so they change the moment a card drops. |
| `POST /deals/{id}/move` | Takes `{stage, before_id, after_id}`. Sets stage, probability and position, and logs the stage change. Refused if the neighbours are no longer in that order. |
| `GET /dashboard` | Every dashboard figure in one response. |

### Chosen mockup

The owner chose **mockup 2, Focus** (`docs/mockups/mockup-2-focus.html`, with its screenshot beside it) on Dec 20, 2026. The dashboard and the pipeline follow it, and the other screens use the same parts. Where the mockup and this spec differ, the spec wins. For example, the bar chart also has the "Table" toggle that the mockup leaves out.

What it sets:

- **Navigation:** a 92px icon rail in the panel color (white in light mode) with a short label under each icon. The active item sits in a pale Sea Green pill. The mode toggle is pinned to the bottom of the rail and styled like the nav items: a moon labelled "Dark" in light mode and a sun labelled "Light" in dark mode, so it names the mode it switches to.
- **Page header:** the title, with the date or a count under it, on the left, and the actions on the right.
- **Dashboard,** with "Log activity" and "New deal" in its header, then top to bottom:
  - a hero panel with the open pipeline value in large figures, the number of deals and the expected revenue, next to the pipeline-by-stage bar with each open stage's value, count and expected revenue under it
  - revenue won this month and the win rate (with a meter), stacked beside the revenue line chart
  - the deals won and lost bar chart beside the tapered funnel
  - follow-ups beside recent activity
- **Pipeline:**
  - total value and expected revenue as two figures in the header, next to "New deal"
  - each column starts with a header panel tinted with its stage color: stage dot and name, count, total value, expected revenue (or "Last 30 days" for Won and Lost), and an "Add deal" button
  - cards show the deal name, organization, value, a probability pill (open stages only), and the close date with a calendar icon and a "Late" tag
  - while a card is dragged, it lifts and tilts slightly, its old place shows as a faint gap and the place it will land as a pale Sea Green slot

The mockup shows light mode only. Dark mode uses the same layout with the dark colors under Look.

### Look

Following the brand skill, which takes priority over any general design guidance.

**Modes**
- Every color is a token, defined once with a light and a dark value. Screens never set colors of their own, so every screen, chart, dialog, slide-over panel, picker, tooltip and save confirmation follows the mode.
- Light mode looks exactly as it did before dark mode existed, apart from the toggle, the darker Raspberry behind white text (see Color), and three faint texts that now reach 4.5:1: the faded Lost cards, the hint text in fields and the unselected options of the contact status filter.
- Where this spec says pale Sea Green (the active nav pill, the drop slot on the pipeline), dark mode uses a dim Sea Green: Sea Green blended into the panel color.

**Surfaces**
- Light mode: page background `#F0F4F5`. Sidebar, panels, cards, tables, dialogs and the slide-over panel are white.
- Dark mode: page background `#04232E`. The same parts are `#0A3240`, a step lighter than the page so they stand out from it the way white panels do in light mode. They are never black.
- In dark mode, chart tooltips, picker lists and save confirmations are another step lighter (`#163C49`), so they stand out from the panel under them. In light mode they are white.
- In dark mode, quiet buttons such as Cancel, and the chosen option of a toggle, are lighter still (`#2D505C`). In light mode they are white.
- Rounded corners: 12px panels, 10px cards.
- No outlines, no border on one edge of a panel, and no rule along the top of the page or under the page header. Depth comes from spacing and a very soft shadow. In dark mode, where a shadow hardly shows, the lighter panel color does that job.
- Table rows are set apart by spacing and a faint hover, not ruled lines.

**Type**
- Instrument Sans for everything.
- JetBrains Mono for money, figures, dates and percentages, so numbers line up.
- Instrument Serif only for an occasional accent line. The dashboard and the pipeline don't use it.

**Color**
- All text has at least 4.5:1 contrast with its background, in both modes.
- Text is Midnight `#073B4C` in light mode and Sea Mist `#CDD8DB` in dark mode (9.4:1 on a dark panel). Secondary text in dark mode is `#9BB3BA` (6.2:1).
- Sea Green `#06D6A0` with Midnight text (6.4:1) for the primary button in both modes, and for the active nav item (a pale Sea Green pill, dim in dark mode).
- Bright colors get darker shades for small text on white:
  - Sea Green `#037A58` (5.3:1)
  - Marigold `#8A5A00` (5.9:1)
  - Raspberry `#C21F4A` (5.9:1), for late dates and overdue follow-ups
- On a dark panel, Sea Green `#06D6A0` (7.2:1) and Marigold `#FFC145` (8.4:1) are bright enough for small text as they are. Raspberry gets a lighter shade, `#FF7A93` (5.5:1), for late dates and overdue follow-ups.
- The "Late" and "Overdue" tags and the Delete button in the confirmation dialog have white text on the darker Raspberry `#C21F4A` (5.9:1), in both modes. The brand Raspberry `#EF476F` gives white text only 3.6:1, so it isn't used behind text. Raspberry fills are used for nothing else.
- Stage colors as in decision 9, shown as a small dot or pill beside the stage name. The name is always in the text color (Midnight or Sea Mist), never in the stage color, and stage colors are never used as large fills. The one exception is the stage-color tint of each pipeline column's header (see Chosen mockup): pale on white in light mode, a faint wash over the panel color in dark mode.
- Charts use the same stage colors as the mode. In light mode the revenue line is darkened Sea Green with a pale Sea Green fill under it; in dark mode it is Sea Green with a faint Sea Green fill. That fill is the only gradient on the screen. Won and Lost bars are Sea Green and the Lost grey. Gridlines, axis labels, tooltips and the lines between chart segments take the mode's colors.

**Layout**
- As in the chosen mockup: the icon rail with the Accountable mark at the top, the page header, and the dashboard and pipeline layouts above.

**Tone**
- Short labels in sentence case: "New deal", "Log activity", "Mark done". No exclamation marks, and money always with "$".
- Empty states say what's missing and offer the action, such as "No deals at this stage yet. Add deal".
- After a save, a short confirmation appears in the corner. Errors say in plain words what went wrong and what to do.

### Tests

- **Backend (JUnit, ArchUnit):**
  - the layers and what each may use
  - the business rules on their own, without a database
  - probability rules, moving deals and positions
  - unlinking and cascades on delete
  - timelines, including deal activities on the main contact's page
  - the 30-day filter for Won and Lost
  - every dashboard figure, checked against known data
  - search, sorting, paging and validation errors, including several at once
- **Frontend (Vitest):**
  - the money, date, late and overdue helpers
  - form validation
  - pipeline totals updating when a card moves
  - the mode toggle and saving the choice
- **End to end (Playwright Test, installed Chrome):**
  - every section and action in this spec, from a fresh start on the sample data
  - drag and drop followed by a refresh
  - switching to dark mode and back, and the mode kept after a reload
  - data kept after a restart, and the reset command
  - no console errors on any screen
  - screen-open times with the large data set
  - the tests start the app themselves, on their own database
