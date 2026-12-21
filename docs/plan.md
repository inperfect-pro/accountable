# Plan: building the Accountable MVP

How to build what `docs/spec.md` describes for `docs/intent.md`, in nine phases. The plan follows the spec's proposals for its 12 concerns. If the owner changes one, the affected steps are named under Risks.

## Files that change

**How the code is organized**

The code is grouped by business module, not by kind of file. The MVP has one module, `crm`. Later modules, such as `sales` for quotes and invoices or `accounting`, sit beside it and repeat the same shape. Inside a module, each kind of record has its own file on the backend and its own folder on the frontend.

- **Dependencies go one way.** Shared code (`backend/*.py`, `frontend/src/api`, `lib` and `components`) never imports from a module. A later module may import from `crm`, since an invoice needs an organization, but `crm` never imports from a later one.
- **A module registers itself with one line in each shared list:**
  - the routers in `backend/main.py`
  - the sample data in `backend/seed.py`
  - the routes and rail items in `frontend/src/App.tsx`

  These lists are where parallel features conflict at a merge, and a one-line conflict is easy to resolve.
- **Plain functions behind thin endpoints.** Each backend record file holds plain functions that take a database connection and do the work, with the endpoints at the bottom of the file. An endpoint only reads the request, calls one of those functions and returns the result. Tests and the seed call the same functions.
- **Ready for the database to change.**
  - The backend reads `DATABASE_URL`, with a SQLite file as the default, because Week 1 Day 5 moves the data to Supabase Postgres.
  - Every module's tables use the one `MetaData` in `backend/db.py`, so a migration tool added later finds them all in one place.
  - The setting that switches on foreign keys applies only to SQLite.

**Existing files**

- `docs/STATUS.md`: how to install, run, reset and test the app, and where the build stands after each phase.
- `docs/spec.md`: brought in line with this plan in three places: the libraries table (dialogs, pickers, toasts, icons), the board totals worked out in the browser, and recent activity holding 20 entries.
- `.gitignore`: no change. It already ignores `*.db`, `node_modules/`, `test-results/` and `playwright-report/`.
- `README.md`, `AGENTS.md` and `docs/intent.md`: unchanged.

**New files at the root**

| File | What it holds |
|---|---|
| `package.json`, `package-lock.json` | The npm scripts, `frontend` as a workspace, and the root dev tools: `concurrently` and `@playwright/test`. Requires Node 24 or later. |
| `pyproject.toml`, `uv.lock` | The Python 3.12 project: FastAPI, Uvicorn, SQLAlchemy. A dev group with pytest and httpx2, which Starlette's test client now uses in place of httpx. pytest settings (`testpaths = backend/tests`, root on the path). |
| `.python-version` | `3.12`, so uv fetches it even when the computer has another Python. |
| `playwright.config.ts` | The end-to-end settings: installed Chrome, two test servers, one worker, and two projects, `app` and then `large`. |

**Backend, `backend/`**

| File | What it holds |
|---|---|
| `__init__.py` | Package marker. |
| `main.py` | The FastAPI app: `GET /api/health`, the error handler, one include line for each module's router under `/api`, and startup, which creates the tables and loads the sample data when the database is new. Validation errors come back as `{"errors": {"field": "message"}}` in plain English, and a missing record as a 404. |
| `config.py` | `DATABASE_URL`, by default the SQLite file `backend/data/accountable.db`. The default path is found from the package folder, not the current directory. |
| `db.py` | The engine, the shared `MetaData`, foreign keys switched on for every SQLite connection, `create_tables()`, a check for whether the database is new, and the request dependency, which gives each request one connection and one transaction. |
| `clock.py` | `today()` and `now()`, the only place the backend reads the time, so tests can fix it. |
| `listing.py` | The one shared helper: search, sort and paging for any table's list. |
| `seed.py` | `python -m backend.seed [--large]`. Its `reset()` empties the database and loads each module's data in one transaction, one line per module. The command prints the counts and the database, and startup uses the same function. |
| `crm/__init__.py` | Combines the routers of the files below into the module's one `router`. |
| `crm/tables.py` | The four tables, their check constraints and their indexes, in SQLAlchemy Core. |
| `crm/schemas.py` | The Pydantic request and response models. |
| `crm/organizations.py` | List, read, create, update, delete, and the delete-impact counts, with their endpoints. |
| `crm/contacts.py` | The same for contacts, with the status and organization filters. |
| `crm/deals.py` | The same for deals, plus the stages, their usual probabilities and which are open, and `change_stage()`, which applies the stage rules and logs the change. Both deal updates and moves on the board use it. |
| `crm/activities.py` | Activities, and the timelines of organizations, contacts and deals. |
| `crm/pipeline.py` | The board, card positions and the move. |
| `crm/dashboard.py` | Every dashboard figure in one response. |
| `crm/sample_data.py` | The everyday sample data, written by hand, with dates as offsets from today. |
| `crm/large_data.py` | The large data set, generated with a fixed random seed. |
| `data/.gitkeep` | Keeps the folder. The database file is ignored by git. |
| `tests/` | The backend tests listed under Proof: shared ones at the top, the module's in `tests/crm/`. |

**Frontend, `frontend/`**

| File | What it holds |
|---|---|
| `package.json` | Scripts `dev`, `build` and `test` (`vitest run`), and the libraries below. |
| `index.html`, `tsconfig.json` | Standard Vite and TypeScript setup. |
| `vite.config.ts` | React plugin. Port 5173, set as strict so a clash fails with a clear message. `/api` forwarded to the port in `API_PORT`, 8000 by default. Vitest with jsdom. |
| `src/main.tsx` | Fonts, styles, router, toaster, and the QueryClient, set up here once so that every change refreshes every query. That is simple and correct at this size. |
| `src/App.tsx` | The routes and the rail's items, one line per section: `/`, `/pipeline`, `/deals`, `/deals/:id`, `/contacts`, `/contacts/:id`, `/organizations`, `/organizations/:id`, and a not-found page. |
| `src/styles/tokens.css`, `global.css` | Brand and stage colors, the darker text shades, radii, shadow and spacing, as CSS variables. Each component has its own CSS module. |
| `src/api/client.ts` | The fetch wrapper. It throws an `ApiError` that carries the field errors. |
| `src/lib/format.ts` | Money, short money ("$1.2M"), dates, times, and dollars typed in a form turned into cents. |
| `src/lib/dates.ts` | Today's local date, comparing plain dates, and local date-times to and from UTC. |
| `src/components/` | The shared UI, with no CRM knowledge: `AppShell`, `IconRail`, `PageHeader`, `DataTable` (TanStack Table with server-side sort and paging), `SearchBox`, `Pagination`, `SlideOver` and `ConfirmDelete` (Radix Dialog), `EntityPicker` (Downshift), `EmptyState`, `Tag` (for "Late" and "Overdue"), and `ChartCard` (title, tooltip style, Table toggle). |
| `src/crm/organizations/` | `OrganizationsPage`, `OrganizationPage`, `OrganizationForm`, `api.ts` (types and query hooks), `schema.ts` (Zod). |
| `src/crm/contacts/` | `ContactsPage`, `ContactPage`, `ContactForm`, `StatusFilter`, `api.ts`, `schema.ts`. |
| `src/crm/deals/` | `DealsPage`, `DealPage`, `DealForm`, `StagePill`, `ProbabilityPill`, `api.ts`, `schema.ts`, and `stages.ts`: the stage list, labels, colors and usual probabilities, `isOpen` and `isLate`. |
| `src/crm/activities/` | `Timeline`, `ActivityForm`, `followUps.ts` (overdue, today, next 7 days), `search.ts` (contacts and deals for one picker), `api.ts`, `schema.ts`. |
| `src/crm/pipeline/` | `PipelinePage`, `Column`, `Card`, `api.ts`, and `board.ts`: board totals, moving a card in the cached board, undoing one failed move, and the card's neighbours for the move request. |
| `src/crm/dashboard/` | `DashboardPage`, `RevenueLine`, `WonLostBars`, `Funnel`, `StageBar`, `FollowUps`, `RecentActivity`, `api.ts`. |
| `src/test/setup.ts` | Testing Library matchers. Unit tests sit beside the code as `*.test.ts(x)`. |

Frontend libraries: `react`, `react-dom`, `react-router`, `@tanstack/react-query`, `@tanstack/react-table`, `@hello-pangea/dnd`, `recharts`, `react-hook-form`, `@hookform/resolvers`, `zod`, `date-fns`, `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono`, `@radix-ui/react-dialog`, `downshift`, `sonner`, `lucide-react`. Dev: `vite`, `@vitejs/plugin-react`, `typescript`, `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`. Install the current versions and check that each supports the React version installed.

**End to end, `e2e/`, and acceptance**

| File | What it holds |
|---|---|
| `e2e/fixtures.ts` | A `test` that fails on any console error, page error or request leaving localhost, and `resetData()`, which runs the seed command against the test database. |
| `e2e/helpers.ts` | Shared steps: open a section, fill a form, read a figure on screen as a number. |
| `e2e/*.spec.ts` | The specs listed under Proof. |
| `docs/acceptance/` | Screenshots and `report.md`, made in phase 9. |

## Order of work

Rules for every phase:

- Write each phase's tests alongside its code, and run them as you go.
- A phase is done when its tests and all earlier tests pass with `npm test`, and `docs/STATUS.md` says, in a line or two, where the build stands.
- The end of each phase is a commit point. The owner commits.

### Phase 1: skeleton and the three commands

1. Root `package.json` with these scripts:
   - `dev`: runs `dev:api` and `dev:web` with `concurrently`, named `api` and `web`, and stops both if either stops.
   - `dev:api`: `uv run uvicorn backend.main:app --host 127.0.0.1 --port 8000 --reload --reload-dir backend`.
   - `dev:web`: the frontend workspace's `dev`.
   - `seed`: `uv run python -m backend.seed`, so `npm run seed -- --large` passes `--large` through.
   - `test`: `test:api`, then `test:web`, then `test:e2e`, joined with `&&` so the first failure fails the run.
   - `test:api`: `uv run pytest`. `test:web`: the workspace's `test`. `test:e2e`: `playwright test`.
   - No `VAR=value` prefixes and no shell-only commands, so the scripts run the same on Windows.
2. `pyproject.toml`, `.python-version` and `uv.lock`.
3. Backend:
   - `main.py` with `GET /api/health`, plus `config.py` and `db.py`
   - an empty `crm` package whose router `main.py` already includes
4. Frontend:
   - a Vite React TypeScript app with the fonts loaded through Fontsource and the tokens in place
   - `App.tsx`'s routes rendering placeholders inside `AppShell`
   - the 92px icon rail from mockup 2, with the active item in a pale Sea Green pill
   - the `/api` forwarding
5. Test harness:
   - pytest checks the health endpoint, and Vitest has a first test.
   - `playwright.config.ts` uses `channel: 'chrome'`, `workers: 1`, base URL `http://localhost:5199`, and two `webServer` entries with `reuseExistingServer: false`, so a test run never touches the dev servers or the dev database:
     - API on port 8099, with `DATABASE_URL=sqlite:///backend/data/e2e.db` set through the entry's `env`. From phase 3 its command runs the seed first, then Uvicorn. Playwright starts these servers before global setup, so the seed sits in the command and not in global setup.
     - Web on port 5199, with `API_PORT=8099`.
   - `fixtures.ts` and `smoke.spec.ts`.

**Done when:** `npm run dev` serves the shell at `http://localhost:5173`, and `npm test` passes.

### Phase 2: records, rules and the records API (backend)

1. `crm/tables.py`, on the shared `MetaData`:
   - `organizations`: id, name, website, industry, notes, created_at, updated_at.
   - `contacts`: id, name, email, phone, job_title, organization_id (SET NULL), status, timestamps.
   - `deals`: id, name, organization_id (SET NULL), contact_id (SET NULL), stage, value_cents, probability, close_date, position (a real number), timestamps.
   - `activities`: id, type, contact_id (CASCADE), deal_id (CASCADE), description, happened_at, follow_up_date, done, from_stage, to_stage, timestamps.
   - Checks: exactly one of contact_id and deal_id; stage, status and type from their lists; probability 0 to 100; value 0 or more.
   - Indexes as in the spec.
   - `happened_at` and the timestamps are stored in UTC. `close_date` and `follow_up_date` are plain dates.
2. `db.py`:
   - For SQLite, it switches on foreign keys for every connection, through a `connect` event as in SQLAlchemy's SQLite documentation.
   - It creates `backend/data/` if it is missing.
   - The request dependency opens one transaction per request.
3. `clock.py`, and the error handler in `main.py`.
4. `crm/organizations.py` and `crm/contacts.py`, with their endpoints.
   - Email, when given, must match a simple `something@something.something` pattern.
5. `crm/deals.py`. These rules apply to create, update and move alike:
   - A new deal takes its stage's probability unless the request sets one, and goes to the top of its column (the lowest position in that stage minus 1024).
   - `change_stage()` handles any change of stage:
     - It sets the new stage's probability, unless the same request sets one.
     - A change to Won or Lost sets the close date to today, unless the same request sets one. The deal form fills in both fields when the stage is chosen, so it can send them.
     - It logs a `stage_change` activity ("Moved from Proposal to Negotiation") in the same transaction.
   - A stage change outside the board puts the deal at the top of its new column.
6. `crm/pipeline.py`, starting with `POST /deals/{id}/move` and `{stage, before_id, after_id}`. `before_id` is the card above the drop point and `after_id` the card below.
   - Both neighbours: the deal takes the midpoint of their positions. Only one: that neighbour's position ±1024. Neither: 0.
   - When the gap falls below 0.000001, the column is renumbered in steps of 1024 within the same transaction, and the position is worked out again.
   - A neighbour that isn't in the target stage is refused with a 422.
   - A change of stage goes through `deals.change_stage()`.
7. `crm/activities.py`:
   - "Done" needs a follow-up date.
   - Edits and deletes of a `stage_change` are refused.
   - Creating one by hand is refused.
8. `listing.py`:
   - `q` matches any of the spec's search fields as "contains", case-insensitive, with `%` and `_` in the search text escaped.
   - `sort` takes only a listed column, with `order` asc or desc.
   - `page`, and `page_size` (default 25, at most 100).
   - It returns `{items, total, page, page_size}`.
   - The CRM lists carry the linked names, such as a deal's organization and contact, and their derived figures: a deal's expected revenue, and an organization's contact count, open deals and open value.
9. Deleting:
   - Each record file has its delete-impact counts and its delete, in one transaction.
   - The foreign keys do the unlinking and the cascading.

**Done when:** the pytest files for organizations, contacts, deals, pipeline moves, deletes, activities and listing pass.

### Phase 3: timelines, board and dashboard data, and the sample data (backend)

1. Timelines in `crm/activities.py`, newest first by `happened_at`:
   - Contact: their own activities, plus those on deals where they are the main contact.
   - Deal: its own activities.
   - Organization: the activities of its contacts and its deals.
   - Each entry carries the contact or deal it belongs to, with id and name, for the link.
2. `GET /pipeline` in `crm/pipeline.py`: open deals, plus Won and Lost deals with a close date on or after 30 days ago, grouped by stage in position order. No totals: the browser works them out from the cards, so they change the moment a card drops.
3. `GET /dashboard` in `crm/dashboard.py`, with these rules:
   - **Open:** New to Negotiation. Each deal's expected revenue is value × probability, rounded to the cent.
   - **Figures:** open count, value and expected revenue; revenue won this calendar month and last; and the win rate, won ÷ (won + lost) for close dates in the last 90 days. The win rate is null when there are none.
   - **Stage bar:** count, value and expected revenue for each open stage.
   - **Monthly charts:** revenue won, and deals won and lost, for the 12 calendar months ending this month, by close date. A close date still to come isn't counted yet. A month with none shows zero.
   - **Funnel:**
     - It counts deals created in the last 12 months.
     - Each deal counts at every stage from New up to the furthest stage it has ever been in. "Been in" means its current stage, plus both ends of every stage change. Lost isn't a funnel stage.
     - Each band shows the total of the current values, and its share of the band before it.
   - **Follow-ups:** activities that have a follow-up date and aren't done, grouped as overdue (before today), today, and next 7 days (tomorrow to 7 days ahead).
   - **Recent activity:** the latest 20 entries of any type.
4. `crm/sample_data.py`: the counts in the spec's "Sample data" section.
   - Every deal past New has stage changes leading to its current stage, in date order, and before its close date if it is closed.
   - Some deals were created straight into a later stage, and some were lost from Proposal and from Negotiation, so the funnel has real cases to count.
   - `created_at` falls within the last 12 months, apart from a few older deals.
5. `crm/large_data.py`, with `random.Random(42)`:
   - 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities.
   - About 800 deals open, roughly 200 per column, about 60 won or lost in the last 30 days, and the rest closed over 24 months.
   - About 300 follow-ups not done, some of them overdue.
   - Rows go in as bulk inserts.
6. `seed.py`, and the startup step in `main.py`:
   - Check whether the database is new before anything touches it. For SQLite, that means the file doesn't exist yet.
   - If it is new, create the tables and run `reset()` with the sample data.
   - Otherwise create only any missing tables, so a user who deletes every record doesn't get the sample data back on restart.
7. The e2e API server's command becomes "seed, then Uvicorn".

**Done when:** the activities (timelines), pipeline, dashboard, seed and app tests pass. `npm run seed` and `npm run seed -- --large` work, and each prints its counts.

### Phase 4: the three tables

1. `api/client.ts`, the QueryClient in `main.tsx`, and an `api.ts` in each section's folder.
2. `DataTable`:
   - Search, sort, page and status live in the URL's query string, so refresh and the back button keep them.
   - Search waits 250 ms after typing stops.
   - Clicking a column heading sorts by it, and clicking again reverses the order.
   - Each row has Edit and Delete. Clicking elsewhere on a row opens the record.
3. `OrganizationsPage`, `ContactsPage` and `DealsPage`, with the spec's columns and default sorts:
   - Contacts has `StatusFilter` (All, Lead, Qualified, Customer).
   - Deals shows the "Late" `Tag` and the close date in `#C21F4A` for an open deal whose close date has passed (`isLate` in `crm/deals/stages.ts`).
4. Forms in a `SlideOver`, with React Hook Form and each folder's `schema.ts`:
   - `EntityPicker` searches organizations and contacts as you type.
   - In `DealForm`:
     - Choosing a stage fills in its probability, and Won or Lost also fills in today as the close date. Both can be typed over.
     - Picking a contact fills in an empty organization.
     - With an organization chosen, its contacts come first in the contact picker.
   - Field errors from the server show next to their field.
   - A short confirmation appears in the corner after a save.
5. `ConfirmDelete`:
   - It loads the delete impact and gives the numbers, such as "Delete Northwind Ltd? Its 4 contacts and 3 deals will be kept without an organization."
   - The Delete button is Raspberry.
   - Deleting from a record page goes back to its table.
6. Empty states that say what's missing and offer the action.

**Done when:** the Vitest tests for format, dates, stages, the schemas and the deal form pass, and so do the organizations, contacts and deals end-to-end specs.

### Phase 5: record pages, activities and timelines

1. Record pages:
   - `OrganizationPage`: details, its contacts, its deals, and its timeline.
   - `ContactPage`: details, a link to their organization, their deals, and their timeline.
   - `DealPage`: details with a "Late" tag if late, links to its organization and main contact, a stage selector that saves at once, and its timeline.
   - Every record page has Edit and Delete.
2. `crm/activities/Timeline`:
   - Each entry has an icon for its type, and stage changes are shown as read-only lines.
   - Notes, calls and emails have Edit, Delete and, when they have a follow-up, "Mark done".
   - Overdue follow-ups show the "Overdue" tag (`followUps.ts`).
3. `crm/activities/ActivityForm`, through "Log activity" on contact and deal pages:
   - type, description, when it happened (a local date and time, now by default, sent as UTC), and an optional follow-up date
   - the same form for editing
   - opened without a record, as from the dashboard, it starts with a picker of contacts and deals (`search.ts`)

**Done when:** the activities end-to-end spec passes, and so do the record-page checks in the organizations, contacts and deals specs.

### Phase 6: the pipeline

1. **Measure first, because this is the riskiest step.** Load the large data set and build a bare board with `@hello-pangea/dnd`: about 200 plain cards per column. Drag across and within columns, and record how long the board takes to render and how a drag feels.
   - If the first render or a drag is visibly slow, switch the columns to the library's virtual-list mode now, before the board gets styled.
   - Write the result in `docs/STATUS.md`.
2. The board in `crm/pipeline/`, as in mockup 2:
   - the header with the open count, total value and expected revenue, and "New deal"
   - a header panel tinted with its stage color for each `Column`: stage dot and name, count, value, expected revenue ("Last 30 days" for Won and Lost), and "Add deal"
   - each `Card` with the name, organization, value, a probability pill on open stages, and the close date with a calendar icon and a "Late" tag
   - while dragging, the card lifts and tilts slightly, its old place shows as a faint gap, and the landing place as a pale Sea Green slot
3. Dropping a card:
   - `board.ts` finds its neighbours from the drop index, then updates the cached board: stage, probability, order, and the totals worked out from the cards.
   - Then the app sends the move request.
   - If the request fails, the card goes back and a message says so.
   - Once it settles, every query is fetched again.
4. "Add deal" opens `DealForm` with that column's stage set. The new deal appears at the top of its column.
5. Cards move with the keyboard through the library's built-in support, with a visible focus ring. Clicking a card opens the deal.

**Done when:** the Vitest board tests and the pipeline end-to-end spec pass.

### Phase 7: the dashboard

1. `crm/dashboard/DashboardPage`, laid out as in mockup 2:
   - "Log activity" (`ActivityForm` with its contact-or-deal picker) and "New deal" (`DealForm`) in the header
   - a hero panel with the open pipeline value in large figures, the deal count, the expected revenue, and `StageBar` (plain markup), which opens the Pipeline when clicked
   - the revenue-won tile (with last month beside it) and the win-rate meter, stacked beside `RevenueLine`
   - `WonLostBars` beside `Funnel`
   - `FollowUps` beside `RecentActivity`
2. Charts with Recharts:
   - an area chart for revenue won: a darkened Sea Green line with a pale fill, the only gradient on the screen, and the latest month labelled
   - a grouped bar chart for deals won and lost, with a legend
   - a funnel chart with a label on each band
   - Each sits in the shared `ChartCard`, with a hover tooltip giving exact figures and a "Table" toggle. Short figures like "$1.2M" show the full amount in the tooltip.
3. `FollowUps`: overdue first, then today, then the next 7 days. Each has a link to its contact or deal and a checkbox that marks it done. Follow-ups and recent activity each show 8 entries, then "Show more".
4. The win rate shows "No closed deals in the last 90 days" when it is null.

**Done when:** the dashboard end-to-end spec passes.

### Phase 8: speed with the large data set

1. Run `npm run seed -- --large`, open every screen, and time it.
   - Fix slow screens with indexes and query shape first. Switch the pipeline to a virtual list only if phase 6 didn't, and only if it is still slow.
2. Add `speed.spec.ts` in the `large` project, which runs after the `app` project.

**Done when:** the speed spec passes, and the dev database is back to the sample data.

### Phase 9: finish and acceptance

1. Check every screen against the brand skill and mockup 2, including empty states, error messages and focus styles.
2. `docs/STATUS.md` lists, in a few lines:
   - the installs: Node 24 or later, uv, and Google Chrome for the tests
   - `npm install` once
   - `npm run dev`, then open `http://localhost:5173`
   - `npm run seed` and `npm run seed -- --large`
   - `npm test`
3. Fresh-start check: delete `backend/data/accountable.db`, run `npm run dev`, and the app opens with the sample data.
4. The acceptance walk-through from the spec:
   - Use every section and action in Chrome through the Playwright MCP server.
   - Save the screenshots and `report.md` in `docs/acceptance/`.
   - The owner then checks the app and accepts it.

**Done when:** `npm test` passes and the report lists no failures.

## Risks

Riskiest first.

1. **Dragging on a crowded board.** Several hundred draggable cards can make the first render or a drag slow. *What we do:* measure it at the start of phase 6 with the large data set, and switch to the library's virtual-list mode if needed. The speed spec keeps checking it.
2. **Card order.** Midpoint positions can run out of precision, and an optimistic update can disagree with the server. *What we do:*
   - renumber a column when its gap gets too small, tested with many drops into the same gap
   - work the neighbours and totals out in `board.ts` and test them
   - fetch the board again after every move
   - test a failed save, which must put the card back
3. **Numbers that look right but aren't.** The funnel, win rate and month buckets are easy to get subtly wrong. *What we do:* pytest checks every dashboard figure against a small data set whose answers are worked out by hand, including deals created at a later stage and deals lost at Proposal. An end-to-end test checks that the dashboard's open value matches the board's.
4. **"Today" and time zones.** The backend and the browser both use the computer's local date. Month edges and a test run that crosses midnight are the weak spots. *What we do:*
   - Backend tests fix the clock through `clock.py`, including the last and first day of a month.
   - `isLate` and the follow-up grouping take today as an argument.
   - Sample dates are relative to the day of the seed.
   - A test run that crosses midnight may fail once. That's accepted.
5. **Windows.** The build is tested on a Mac only. *What we do:*
   - no `VAR=value` in npm scripts (test environment variables go through Playwright's `env`)
   - no shell-only commands
   - paths built with `pathlib`, servers on 127.0.0.1, and `&&` only, which `cmd` also understands
   - This stays unproven until someone runs it on Windows.
6. **End-to-end tests that flake or run slowly.** *What we do:*
   - One worker and its own database and ports.
   - Each spec that changes data starts with `resetData()`. Running the seed through `uv` takes about a second, which is fine for nine files.
   - The speed budget is the spec's one second, so a much slower machine may fail it. The spec prints the measured times to make that easy to judge.
   - Chrome must be installed, and the run says so if it isn't.
7. **Validation in two places.** Each folder's `schema.ts` and the Pydantic models in `crm/schemas.py` can drift apart. *What we do:* the backend is the source of truth, and the forms show the server's field errors, so drift shows up as a clear message rather than bad data. Schema tests on both sides cover the same rules.
8. **Foreign keys in SQLite are off unless switched on for each connection.** Without them, unlinking and cascades silently don't happen. *What we do:* switch them on in a `connect` event and test SET NULL and CASCADE on a real file. The PRAGMA in that event is the only SQL text in the code: it sets up the connection and isn't a query, and it comes from SQLAlchemy's own SQLite recipe.
9. **Module boundaries wearing away.** A shared component that starts knowing about deals, or `crm` importing from a later module, undoes the structure. *What we do:* the rules under "How the code is organized". The phase 9 check also looks at the imports in `backend/*.py`, `src/components`, `src/lib` and `src/api`.
10. **Working offline.** A font or icon fetched from the web would break the "no internet" constraint. *What we do:* Fontsource and lucide-react are bundled, and the end-to-end fixture fails any request that leaves localhost.
11. **Ports already in use.** *What we do:* fixed ports with strict checks, so a clash fails with a clear message, and the tests use their own ports.
12. **Open concerns.** The spec's 12 concerns are still unanswered, and the plan follows its proposals. If the owner changes:
    - 1 or 2 (Won and Lost probability, close dates): `change_stage()`, `DealForm`, and the pipeline's 30-day filter
    - 3 or 4 (stage-change entries, funnel): `crm/activities.py`, the funnel in `crm/dashboard.py`, and the sample data's history
    - 5, 6 or 7 (paging, virtual board, fonts): phases 4, 6 and 8
    - 9 or 10 (colors): `tokens.css`, `crm/deals/stages.ts` and the dashboard charts
    - 11 (dates): `clock.py`, `lib/dates.ts`, `isLate` and `followUps.ts`
    - 12 (contact status): an extra rule in `change_stage()`

**What this could break:** nothing that exists today. The app is all new files, and the only edits are to `docs/STATUS.md` and `docs/spec.md`.

**Decided against:**

- Grouping code by kind (one tables file, one routers folder, one types file and one hooks file for everything). Every new feature would touch the same files, and parallel features would conflict in all of them.
- A package for each kind of record with its own tables, schemas, service and router files. That is four files per record where one does the job.
- Repository or service classes, a dependency-injection container, a generic CRUD base class, and `index.ts` files that only re-export.
- An ORM or a migration tool. The stack asks for SQLAlchemy Core, and the spec leaves migrations out of the MVP. The shared `MetaData` keeps the door open.
- A test-only endpoint that wipes the data. The tests reset through the seed command, so nothing in the app exists only for tests.
- A UI kit or Tailwind. The brand look is specific, so it is built with CSS modules and design tokens. Libraries are used only where behavior is hard to get right: dialogs, pickers, toasts, tables, drag and drop, and charts.
- Paging, search and sorting in the browser. They happen on the server, as concern 5 proposes.
- Board totals from the server. The browser works them out from the cards, so they change the moment a card drops.
- Parallel end-to-end workers. The tests run one at a time for now. The course offers a speed-up step later.
- A virtual board from the start. It comes in only if measurement shows it is needed.

## Proof

Every test below runs in `npm test`, which needs nothing else running and never touches the dev database.

### Backend unit tests (pytest, `backend/tests/`)

`conftest.py` gives each test a fresh SQLite file in a temporary folder through `DATABASE_URL`, a `TestClient`, a fixed clock (today is Jun 15, 2026), and small helpers that create records.

Shared:

- `test_app.py`:
  - the health endpoint answers
  - a request for a host name other than `localhost` or `127.0.0.1` is refused
  - validation errors come back as `{"errors": {...}}` with field messages (a deal value over the limit in dollars), and a missing record as a 404
  - a new database gets the sample data, and an emptied existing one stays empty on restart
  - data written through one app is read back by a new app on the same file
- `test_listing.py`, through the three CRM lists:
  - search across each table's fields, case-insensitive, with `%` and `_` taken literally
  - every sortable column in both directions, and an unknown column refused
  - 25 rows a page with the right total, and a page past the end comes back empty
- `test_seed.py`:
  - the sample counts and their mix: every stage, 4 late deals, about 6 follow-ups due and 4 overdue, won and lost deals in the last 30 days, and history for every deal past New
  - `reset()` empties the database first
  - the large data set has its counts and is the same on every run

The `crm` module, in `tests/crm/`:

- `test_organizations.py`, `test_contacts.py`:
  - create, read, update and delete
  - missing required fields and a bad email return field messages
  - contacts filter by status and organization
- `test_deals.py`:
  - create, read, update and delete, and filters by organization and contact
  - a new deal takes its stage's probability and goes to the top of its column
  - a probability typed by hand is kept
  - a stage change resets the probability, unless the same request sets one
  - Won and Lost set today's close date, unless the request sets one
  - moving back to an open stage keeps the close date
  - every stage change logs one entry with the old and new stage, and the deal goes to the top of its new column
- `test_pipeline.py`:
  - the board has open deals in position order, plus Won and Lost only with a close date on or after 30 days ago, with the day-30 and day-31 edges tested, and a future close date left out
  - a move between two cards, to the top, to the bottom and into an empty column keeps its order when read back
  - 40 drops into the same gap trigger renumbering, and the order stays right
  - a neighbour from another stage is refused, and so are neighbours in the wrong order (a stale board)
  - moving to another column changes the probability and logs a stage change, and moving within a column does neither
- `test_deletes.py`:
  - the impact counts
  - deleting an organization unlinks its contacts and deals
  - deleting a contact unlinks their deals and deletes their activities
  - deleting a deal deletes its activities
  - a deal's activities stay when its main contact is deleted
  - these run on a real file, which proves the foreign keys are on
- `test_activities.py`:
  - a note, call or email logged on a contact or deal, with exactly one of the two required
  - "done" refused without a follow-up date
  - edit and delete work
  - a stage change can't be created, edited or deleted by hand
  - timelines: a contact's includes the activities on deals where they are the main contact, and an organization's includes those of its contacts and deals
  - timelines are newest first, and each entry names the record it belongs to
- `test_dashboard.py`, on a hand-built data set with known answers:
  - each figure
  - this month and last month, including on the first and last day of a month
  - a win rate of null when there are no closed deals
  - 12 monthly buckets with zeros for empty months
  - the funnel, including deals created at a later stage, deals lost at Proposal, and deals older than 12 months left out
  - follow-up grouping at today, tomorrow, day 7, day 8 and yesterday
  - done follow-ups left out
  - the latest 20 entries of recent activity

### Frontend unit tests (Vitest, beside the code)

- `lib/format.test.ts`:
  - money with and without cents ("$12,500", "$12,500.50")
  - short money ("$1.2M", "$950K")
  - dates ("Dec 20, 2026") and times ("3:45 PM")
  - typed dollars turned into cents, including commas and bad input
- `lib/dates.test.ts`: comparing plain dates, and a local date-time to UTC and back.
- `crm/deals/stages.test.ts`: `isLate` for an open deal before today, not on today, and never for Won or Lost; the usual probability for each stage.
- `crm/activities/followUps.test.ts`: groups at yesterday, today, day 7 and day 8, with done ones left out.
- `crm/dashboard/FollowUps.test.tsx`: a follow-up that can't be marked done shows a message.
- `crm/activities/Timeline.test.tsx`: a failed delete leaves no message on the next delete dialog.
- `crm/pipeline/board.test.ts`:
  - open totals and expected revenue, which leave out Won and Lost
  - moving a card updates its stage, probability, order and every affected total
  - the neighbours for a drop at the top, middle and bottom, and into an empty column
  - an undo puts the board back exactly as it was, and undoing one failed move keeps a later one
- `crm/*/schema.test.ts`, one for each form: required fields, email format, value from 0 to $100,000,000,000, probability 0 to 100, and an activity needing a description.
- `crm/deals/DealForm.test.tsx`:
  - choosing a stage fills in its probability, and a typed probability is the one saved
  - choosing Won fills in today as the close date, and going back to an open stage before saving brings back the date it replaced, unless it was typed over
  - picking a contact fills in an empty organization and doesn't overwrite a chosen one
- `components/ChartCard.test.tsx`: the Table toggle shows the chart's numbers.
- `components/RecordPage.test.tsx`: a record page's contacts and deals page through every row, with no controls when they fit on one page.
- `components/RecordRoute.test.tsx`: only a whole number from 1 up opens a record's page; any other id shows "Page not found".

### End-to-end tests (Playwright Test, `e2e/`, installed Chrome)

Every test uses the fixture that fails on console errors, page errors and requests leaving localhost.

- `smoke.spec.ts`:
  - the app opens on the dashboard with sample data
  - each section opens from the rail with its own URL
  - refresh and the back button work
  - a record URL with an impossible id, such as `/deals/abc`, shows "Page not found" without asking the server
- `organizations.spec.ts`:
  - add, find by searching, sort by a column, edit, and delete
  - the dialog states the counts, and the contacts stay without an organization
  - every change survives a refresh
  - the organization page shows its contacts, deals and timeline
- `contacts.spec.ts`:
  - add a lead, filter by each status, change status, and delete
  - the delete dialog's counts, and the contact's deals kept without a main contact
  - the contact page shows the organization link, their deals, and a timeline that includes their deals' activities
- `deals.spec.ts`:
  - add a deal through the pickers (the contact fills in the organization)
  - choose a stage and its probability appears, type over it and it is kept
  - a late deal shows its tag in the table
  - edit, delete and refresh
  - the stage selector on the deal page logs "Moved from … to …"
- `activities.spec.ts`:
  - log a note with a follow-up on a contact, and a call on a deal
  - both show in the timeline newest first, and the deal's call also shows on its main contact's page
  - the follow-up shows on the dashboard as upcoming, an overdue one shows as overdue, and marking it done removes it
  - edit and delete
  - a stage-change entry offers no edit or delete
- `pipeline.spec.ts`:
  - dragging a card to another column changes the totals at once, and the deals table then shows its new stage and probability
  - dropping a card into the middle of another column, and higher in its own column, keeps it there after a refresh
  - the same move by keyboard
  - "Add deal" in a column starts a deal at that stage, at the top
  - a late card shows its tag
  - Won and Lost show a deal closed 20 days ago but not one closed 45 days ago
  - a failed save (the move request answered with a 500) puts the card back and shows a message
- `dashboard.spec.ts`:
  - the open value and expected revenue match the pipeline header
  - marking a deal Won raises revenue won this month and moves the win rate
  - a new follow-up appears in follow-ups
  - the line chart, bar chart, funnel and stage bar are present, show a tooltip on hover, and show their numbers with the Table toggle
  - clicking the stage bar opens the Pipeline
- `persistence.spec.ts`:
  - starts its own API on port 8098 with its own `DATABASE_URL`
  - creates an organization, stops and restarts the API, and the organization is still there
  - runs `npm run seed` against that database, and the organization is gone and the sample counts are back
- `speed.spec.ts` (project `large`, runs last):
  - loads the large data set
  - each screen shows its data in under a second, timed from navigation to the first row or card, with the times printed
  - a search and a sort answer in under a second, and a drag on a crowded column completes
  - resets to the sample data at the end

### Success criteria and their proof

| Criterion in `docs/intent.md` | Proof |
|---|---|
| 1. One command, lands on the dashboard with sample data | `smoke.spec.ts`, `test_app.py` (a new database gets the sample data), phase 9's fresh-start check |
| 2. Add, search, sort, edit, delete; kept after refresh and restart; reset | the organizations, contacts and deals specs; `persistence.spec.ts`; `test_listing.py`; `crm/test_deletes.py`; `test_seed.py` |
| 3. Status filter and linked records | `contacts.spec.ts`, `organizations.spec.ts`, `crm/test_contacts.py`, `crm/test_activities.py` |
| 4. Pipeline drag, positions, totals, add in column, late | `pipeline.spec.ts`, `crm/test_pipeline.py`, `crm/test_deals.py`, `board.test.ts` |
| 5. Timelines and follow-ups | `activities.spec.ts`, `crm/test_activities.py`, `followUps.test.ts` |
| 6. Dashboard figures match the data | `crm/test_dashboard.py`, `dashboard.spec.ts` |
| 7. Brand, sharp and stunning | the checks by eye below |
| 8. Used end to end in a real browser, no console errors | the console fixture on every spec, and the acceptance walk-through |
| 9. Quick with several thousand records | `speed.spec.ts` |

### Checks by eye (not automated)

- Each screen compared with mockup 2 and the brand skill, in phase 9 and again in the course's Test stage.
- The acceptance walk-through in `docs/acceptance/`, then the owner's own check.
