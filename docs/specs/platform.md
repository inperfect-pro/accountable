# Platform

How Accountable runs and is built: commands, data, speed, architecture, libraries, database and API conventions.

## Decisions

- **5. Speed with several thousand records.** Tables page, search and sort on the server, 25 rows a page. `npm run seed -- --large` loads about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities, so the speed can be tried by hand, and the tests use the same data set.
- **7. No internet.** The three fonts are bundled through the Fontsource npm packages.
- **8. One command for someone non-technical.** Node.js and Java 25 are installed once, then `npm install` once and `npm run dev` from then on. The first run downloads Gradle and the backend's libraries by itself. `docs/STATUS.md` says how.

## Non-functional

- **Commands:** `npm run dev` starts both servers and prints the address to open. `npm run seed` resets the data. `npm test` runs every test and needs nothing else running. All three work on Mac, Linux and Windows.
- **Browser:** the current Google Chrome is the supported browser. Light mode by default, with a dark mode (decision 13). Layouts are for laptop and desktop screens, 1280px wide and up.
- **Offline and local:** it works with no internet connection. Both servers listen on this computer only (localhost), and the API refuses a request addressed to any host name but `localhost` and `127.0.0.1`.
- **Data:** kept in one SQLite file, `backend/data/accountable.db`, which git ignores. `DATABASE_URL` overrides it, in the form `sqlite:///path/to/file.db`, without options. The app refuses to start, and says why, when `DATABASE_URL` has another form, or when it isn't set and the app is started outside the project's main folder. The tests use their own database, even when `DATABASE_URL` is set. Tables are created when the app starts and the file is new. There is no migration tool yet.
- **Language and formats:** the interface and sample data are in English. Dates like "Dec 20, 2026", times like "3:45 PM", money like "$12,500", with cents shown only when they aren't zero. Large figures on the dashboard may be shortened ("$1.2M"), with the full amount in the tooltip.
- **Speed:** with the large data set, every screen shows its data in under a second on a typical laptop, and search, sorting and dragging respond with no visible delay.
- **Quality:** there are no errors in the browser console on any screen, in either mode. The one exception is opening a record that doesn't exist: the server answers 404, and Chrome logs that as an error.

## Architecture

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

## Libraries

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

## Database

- **Tables:** `organizations`, `contacts`, `deals` and `activities`.
- **Foreign keys:** from contacts and deals with `ON DELETE SET NULL`; from activities with `ON DELETE CASCADE`. On SQLite, foreign keys are switched on for every connection.
- **Indexes:** on every foreign key and sortable column, and on `deals(stage, position)`, `deals(close_date)` and `activities(follow_up_date, done)`.
- **Card position:** see `docs/specs/pipeline.md`.

## API

All under `/api`, JSON in and out. The endpoints are in the area files: `records.md`, `activities.md`, `pipeline.md` and `dashboard.md`.
