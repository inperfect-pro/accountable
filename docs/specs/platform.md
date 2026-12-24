# Platform

How Accountable runs and is built: commands, settings, data, security, hosting, speed, architecture, libraries, database and API conventions.

## Decisions

- **5. Speed with several thousand records.** Tables page, search and sort on the server, 25 rows a page. `npm run seed -- --large` loads about 1,000 organizations, 5,000 contacts, 2,000 deals and 20,000 activities, so the speed can be tried by hand, and the tests use the same data set.
- **7. Internet only for the shared app.** `npm run dev`, `npm run seed` and the tests work without a connection, once the first run has downloaded what they need. The app on Supabase needs one. The three fonts are bundled through the Fontsource npm packages, and signing in is the only thing a page asks of another address.
- **8. One command for someone non-technical.** Node.js, Java 25 and Docker Desktop are installed once, then `npm install` once and `npm run dev` from then on, with Docker running. The first run downloads Gradle, the backend's libraries and Postgres by itself. If Docker isn't running, the command says "Start Docker Desktop, then try again." `docs/STATUS.md` says how.
- **16. Two ways to run it.** `npm run dev` is for this computer: Postgres in Docker, sample teammates and no Supabase. `npm start` builds the app and runs it the way Render does, on the data the team shares. Both use the same version of Postgres and the same migrations. Only `npm start` and `npm run clear-samples` read `.env`. `npm run dev` and `npm run seed` refuse any database that isn't on this computer, so neither can change the shared data by mistake.
- **21. Only the backend reaches the tables.** Supabase can serve tables straight to a browser. Accountable never uses that, so it is shut off three times over: in Supabase's settings, by taking away the rights to the tables, and by row-level security. See Security.

## Non-functional

- **Commands:** `npm run dev` starts Postgres and both servers, and prints the address to open. `npm run seed` resets the local data. `npm start` builds the app, runs it against Supabase and prints the address to open. `npm run clear-samples` clears the sample data from Supabase (see `docs/specs/sample-data.md`). `npm test` runs every test, and needs only Docker running. All five work on Mac, Linux and Windows.
- **Browser:** the current Google Chrome is the supported browser. Light mode by default, with a dark mode and one that follows the device (decision 13). Layouts are for laptop and desktop screens, 1280px wide and up.
- **Settings:** the shared app needs three: `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. `npm start` and `npm run clear-samples` read them from `.env`, which git ignores, and Render from the service's own settings. One that is already set in the shell wins over `.env`. If any is missing or badly formed, the app refuses to start and names each one.
- **Who can reach it:** on this computer, `npm run dev` and `npm start` listen on localhost only, and refuse a request addressed to any host name but `localhost` and `127.0.0.1`. On Render, the app answers at its onrender.com address, over HTTPS, and refuses other host names. The health check at `/health` accepts any host name in both modes.
- **Shared data:** kept in Postgres on Supabase. `DATABASE_URL` holds its address, in the form `postgresql://user:password@host:5432/postgres`, and the connection is always encrypted, with the server's certificate checked. The address contains a password, so messages and logs never show it. If the database can't be reached, the app says "Can't reach the database. Try again in a minute." (a 503) and never falls back to local or sample data.
- **Local data:** kept in Postgres in Docker, described by `compose.yaml` at the root of the project. It is the same major version as the Supabase project. `npm run dev`, `npm run seed` and the tests start it when it isn't running, and it stays running afterwards. It answers only on this computer, on port 5433, so it doesn't get in the way of another Postgres. Its data is in a Docker volume, and is still there after a restart. `DATABASE_URL`, set in the shell, overrides it for `npm run dev` and `npm run seed`. They refuse to start, and say why, when that address isn't on this computer. The tests use their own databases, even when `DATABASE_URL` is set.
- **Migrations:** Flyway makes and changes the tables, with numbered SQL files. They run when the app starts, before it answers anything. Each runs once on each database, and existing records are kept. If one fails, the app doesn't start, says which one, and leaves the database as it was before it. A migration that has run is never edited: the app refuses to start if one was. Flyway's command that empties a database is switched off. `npm run clear-samples` never runs migrations: on a database that still needs one, it stops and says to run `npm start` first. Only a new database gets the sample data: one that has been emptied stays empty. When two instances start on a new database at once, only the first loads it.
- **Language and formats:** the interface and sample data are in English. Dates like "Dec 20, 2026", times like "3:45 PM", money like "$12,500", with cents shown only when they aren't zero. Large figures on the dashboard may be shortened ("$1.2M"), with the full amount in the tooltip.
- **Speed:** with the large data set on this computer, every screen shows its data in under a second on a typical laptop, and search, sorting and dragging respond with no visible delay. The shared app adds the trip to Render and Supabase, and has no set limit.
- **Quality:** there are no errors in the browser console on any screen, in either mode. There are four exceptions, where a server refuses something and Chrome logs that as an error: opening a record that doesn't exist (404), a wrong email or password, a session that has ended (401), and a change to a record that has changed since it was loaded (409).

## Security

- **The tables:** row-level security is on for every table, Flyway's own included, with no policies. The roles that Supabase gives to browsers (`anon` and `authenticated`) have no rights to any table, now or added later. Migrations do both, and a migration that adds a table turns on row-level security for it. The backend connects as the tables' owner.
- **Settings in Supabase,** made by hand once: the Data API is off, sign-ups and anonymous sign-ins are off, passwords need at least 12 characters, and the database refuses connections that aren't encrypted. Supabase checks new passwords against known leaks only on its paid plans, so that stays off.
- **In the browser:** the app's pages may load scripts, style sheets and fonts only from the app itself, as files of their own. Scripts written into a page are blocked, while styles are allowed there, since some libraries add theirs while running. The pages may contact only the app and the Supabase project, and can't be shown inside another site. On Render, browsers are told to always use HTTPS. The backend refuses requests from other sites' pages.
- **Secrets:** the database address is the only one. It is in `.env` or in Render's settings, never in git, a message, a log or the browser. The password of the local Postgres is not a secret, since it answers only on this computer.
- **The container** on Render doesn't run as the root user, and the app can't change its own files.

## Hosting

- The app runs on Render's free plan as one web service. Spring Boot serves the built frontend and the API from one address. Every address gets the app, so that refresh and links work and the app itself can say "Page not found". The exceptions are the files it is built from, `/health`, `/config.json`, and what is under `/api`, `/auth` and `/assets`, where an address with nothing at it is a 404. Browsers keep the built scripts, styles and fonts (`/assets`) for a year, since their names change whenever they do. They keep nothing else.
- `render.yaml` describes the service, including its region (Frankfurt, the one nearest the Supabase project, which is in Ireland) and the team's time zone (`TZ`, set to Europe/Warsaw). The three settings are entered in Render, and the file only names them.
- Render has no Java runtime of its own, so it builds and runs the app from a `Dockerfile`. `npm start` makes the same build on this computer without Docker. `.dockerignore` lets only the files the build needs into it, so no settings or secrets end up in the image.
- The free plan gives the app a tenth of a processor and 512 MB. To start quickly there, the image holds a start-up cache: while it is built, the app runs once on a Postgres that is thrown away, and Java saves what it loaded. Java also uses only its quick compiler and at most 256 MB for the app's objects. The build fails if the cache can't be used.
- A push to `main` is deployed once its checks on GitHub pass. Visitors move to the new version when its `/health` answers.
- On the free plan, the app sleeps after 15 minutes without a visit. The next visit wakes it, which takes about a minute or more (the app's own start took 48 seconds under the same limits on this computer, and 68 on a new database), and Render shows its own waiting page until then. Nothing is lost, since nothing is kept on Render.

## Architecture

```
frontend/ (React, Vite, TypeScript)  --JSON over HTTP, with a token-->  backend/ (Spring Boot, Kotlin)
frontend/  --email and password-->  Supabase Auth
backend/   --Exposed-->  Postgres, on Supabase or in Docker on this computer
backend/   --public keys, to check tokens-->  Supabase Auth
```

- The root `package.json` holds the scripts and has `frontend/` as an npm workspace. `backend/` is a Gradle project with its own wrapper, which the npm scripts call.
- In development, Vite serves the frontend and forwards `/api`, `/auth`, `/health` and `/config.json` to the backend, so the browser talks to one address. With `npm start` and on Render, the backend serves the frontend itself.
- The backend uses Exposed's SQL DSL with no raw SQL. The one exception is the migrations, which are SQL files. Requests to the database run side by side, and only changes to card positions take turns.
- **Errors** come back as 4xx with `{"errors": {field: message}}`, in plain English, so a form can show each message next to its field. `form` stands for the request as a whole.
- **Every problem with a request is listed in one response** (422), so that nobody has to fix them one at a time: missing fields, wrong types, values out of range or not among the options, texts that are too long, badly formed emails, texts with the one character that Postgres can't hold (NUL), links to records that are gone, and rules across fields. The same goes for ids, filters, sorting and paging in the address. A link to a record that a teammate is deleting at that moment waits for the delete, and is then refused as gone. Each field has one message, a rule across fields says nothing about a field that is already refused, and nothing is saved unless the list is empty.
- Six errors come on their own: a request without a valid token (401, before anything else), a database or sign-in keys that can't be reached (503), a body that isn't a JSON object, a record that no longer exists (404, once the request itself is fine), a record that has changed since it was loaded (409), and a card dropped on a stale board.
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
| Backend | Spring Boot (Web MVC), Exposed, PostgreSQL JDBC |
| Migrations | Flyway |
| Access tokens | Spring Security OAuth2 resource server |
| Running both servers | concurrently |

## Database

- **Tables:** `organizations`, `contacts`, `deals`, `activities` and `users`. `users` holds each person's Supabase id and email, saved at their first request and brought up to date when the email changes. The other four link to it twice, for who added and who last changed the record, and each has a `version` number. Flyway keeps its list of migrations in the private `accountable_history` schema. Its history table gets row-level security after migration, once Flyway releases its lock. Users are never deleted.
- **Foreign keys:** from contacts and deals with `ON DELETE SET NULL`; from activities with `ON DELETE CASCADE`.
- **Indexes:** on every foreign key and sortable column, and on `deals(stage, position)`, `deals(close_date)` and `activities(follow_up_date, done)`.
- **Row-level security:** on for every table (see Security).
- **Card position:** see `docs/specs/pipeline.md`.

## API

All under `/api`, JSON in and out. Every route needs a signed-in person (see `docs/specs/sign-in.md`). The endpoints are in the area files: `sign-in.md`, `search.md`, `records.md`, `activities.md`, `pipeline.md` and `dashboard.md`.
