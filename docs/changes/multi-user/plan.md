# Plan: sign-in, search and a user menu

How to build what `intent.md` agrees and `docs/spec.md` describes. Decision numbers are the spec's.

**The approach**

- **Two modes.** The Spring profile `local` means Postgres on this computer and sample teammates. `npm run dev`, `npm run seed` and the tests set it. Without it the app is the shared one: it needs the three Supabase settings and never accepts a sample teammate. A forgotten setting therefore fails safe.
- **One sign-in path in the browser.** In `local`, the backend answers the few Supabase Auth requests that the browser makes (`/auth/v1/token` and `/auth/v1/logout`). The same browser code then runs in development, in the tests and on Render.
- **The person is passed on, never looked up.** The web layer turns the token into a `Person`, and each use case that saves takes it as a parameter. The use cases still know nothing about tokens, and the sample data can save as any teammate.
- **Locking in the database.** Every update and delete says "where the version is still 7". If no row matches, the answer is a 409.

## Files that change

Each part owns its files, and no file is in two parts. A part that needs a change in another part's file asks that part for it.

**New dependencies**

- **PostgreSQL JDBC** replaces SQLite JDBC. It is the driver Postgres needs.
- **Flyway** (`spring-boot-starter-flyway`, `flyway-database-postgresql`): migrations, as decided.
- **Spring Security's resource server** (`spring-boot-starter-security-oauth2-resource-server`): checks signatures, fetches and renews the project's public keys, and sends the security headers. This isn't code to write by hand.
- **`@supabase/auth-js`:** keeps the session, renews the token before it runs out and signs out all tabs. It is the sign-in part of `supabase-js`, without the database client we never use.
- **Nothing new** for the menu (Radix Dialog, already here), the search list (Downshift, already here) or reading `.env` (Node does it).

**Part 1: Running it** (the build, the scripts and the hosting: only the files listed here)

- `compose.yaml` (new): Postgres on `127.0.0.1:5433`, with a volume, the same major version and sort order as the Supabase project.
- `scripts/database.mjs` (new): starts Postgres and waits for it, or says "Start Docker Desktop, then try again."
- `scripts/start.mjs` (new): builds the frontend and the backend, then runs the app as Render does.
- `package.json`: `start`, `clear-samples` and `db:up`. `dev`, `seed` and the test commands start Postgres first.
- `frontend/package.json`, `package-lock.json`: `@supabase/auth-js`.
- `frontend/vite.config.ts`: also forwards `/auth`, `/health` and `/config.json`.
- `backend/build.gradle.kts`: the dependencies, and the built frontend inside the jar.
- `Dockerfile`, `.dockerignore`, `render.yaml` (new, in phase 4), `.github/workflows/ci.yml` (only if Postgres needs a step of its own).

**Part 2: Backend, shared code** (`accountable/shared`, `App.kt`, `resources`, and the tests `ApiTest.kt`, `ArchitectureTest.kt` and `shared/`)

- `resources/db/migration/V1__tables.sql` (new): `users` and the four record tables, with `created_by`, `updated_by` and `version`, every index and check.
- `resources/db/migration/V2__only_the_backend.sql` (new): row-level security, and no rights for `anon` and `authenticated`, now or later. It skips roles that don't exist.
- `resources/application.properties`, plus `application-local.properties` and `application-render.properties` (new). `resources/supabase-ca.crt` (new): Supabase's public certificate.
- `persistence/`: `DatabaseSetup.kt` (Postgres address, encryption, a small pool; no password in any message), `Columns.kt` (real times and ids, `version`), `SqlStorage.kt` (new means: no users yet), `Queries.kt` (search in any case), `Users.kt` and `SqlPeople.kt` (new).
- `domain/`: `Person.kt` (new), and in `Problems.kt` a `Stale` error.
- `application/`: `People.kt` (new: finds or saves the person behind a token), `SampleTeammates.kt` (new), `SampleDataReset.kt` (also counts and clears samples).
- `web/`: `Security.kt` (what needs a token, the headers), `TokenCheck.kt`, `SignedIn.kt` (gives controllers the `Person`), `SampleSignIn.kt` (only in `local`), `ConfigController.kt`, `MeController.kt`, all new. `ErrorResponses.kt` (401, 409, 503), `HealthController.kt` (moves to `/health`), `HostFilter.kt` (Render's host name).
- `web/BuiltFiles.kt` (new): serves the built frontend. Page addresses get the app, and browsers keep the files whose names change with each build.
- `cli/SampleDataCommands.kt` and `App.kt`: `clear-samples`, which `DatabaseSetup.kt` keeps from migrating, and refusing to seed another computer's database.
- `ArchitectureTest.kt`: one line in "only persistence knows the database" adds `org.postgresql..` and `org.flywaydb..` to the packages the rule covers, which makes it stricter. You approved this on 2026-12-23. After the first test exceeded a second, you also approved loading the same production classes once in JUnit suite setup. Every rule and its coverage stay in place.
- Tests: `ApiTest.kt`, `shared/AppTest.kt`, `shared/ListingTest.kt`, and new `TestDatabase.kt`, `SignInTest.kt`, `MigrationsTest.kt`, `SettingsTest.kt`. `python-database.sql` goes.

**Part 3: Backend, records** (`accountable/crm`, main and test)

- `domain/Records.kt`, `application/{Organizations,Contacts,Deals,Activities,Pipeline,Stores}.kt`: who added and changed, and versions.
- `application/{CrmSampleData,SampleRecords,LargeData}.kt`: records added by the three teammates. `ClearSamples.kt` (new): what goes and what stays.
- `application/Search.kt`, `persistence/SqlSearchStore.kt`, `web/SearchController.kt` (new, phase 2).
- `persistence/`: `Tables.kt`, `Writing.kt` and the five stores. `web/`: the five record and pipeline controllers, `Requests.kt`, `Responses.kt`. There is one new route, `GET /activities/{id}`, for "Load the latest version".
- Tests: the existing files in `crm/`, and new `AuthorsTest.kt`, `VersionsTest.kt`, `ClearSamplesTest.kt`, `SearchTest.kt`.

**Part 4: Frontend, sign-in and the frame** (`auth/`, `api/`, `styles/`, `test/`, the top-level files, and the frame's components)

- `auth/` (new): `session.ts`, `SignInGate.tsx`, `SignInPage.tsx` with its styles, and their tests.
- `api/client.ts`: sends the token, and reports a 401 as a session that ended. `main.tsx`, `App.tsx`, `queryClient.ts`, `test/app.tsx`.
- `components/`: `TopBar.tsx` (new, phase 2), `UserMenu.tsx` and `theme.ts` (new, phase 3), `AppShell.tsx`, `IconRail.tsx`. `ModeToggle.tsx` and its test go in phase 3.
- `index.html` and `public/theme.js` (new): the start-up script moves to a file, so that the security headers can forbid inline scripts. `startMode.test.ts` follows it.

**Part 5: Frontend, records** (`crm/`, `lib/`, and the record components)

- `components/Form.tsx` ("Load the latest version"), `useVersionedForm.ts` and `AddedBy.tsx` (new), `RecordPage.tsx`, `ConfirmDelete.tsx`.
- `crm/{organizations,contacts,deals,activities}/`: `api.ts`, the forms, the pages, the delete dialogs and `Timeline.tsx`.
- `crm/pipeline/{api,board}.ts` and `crm/dashboard/{FollowUps,RecentActivity}.tsx`.
- `crm/search/` (new, phase 2): `RecordSearch.tsx`, `api.ts`, styles and tests. `App.tsx` hands it to the top bar, so shared code still never imports from a module.

**Part 6: End-to-end tests** (`e2e/`, `playwright.config.ts`)

- `settings.ts`, `fixtures.ts` (every page starts signed in as Maya), `helpers.ts`, `persistence.spec.ts`, `smoke.spec.ts`. The other specs should need few changes.
- New: `sign-in.spec.ts`, `team.spec.ts`, `built-app.spec.ts`, `search.spec.ts`, `menu.spec.ts`. `dark-mode.spec.ts` uses the menu.

**Part 7: Docs and guides**

- `docs/specs/` where the build adds a detail: the new route, the two `/auth` addresses in development, and `/health` for any host name.
- `docs/STATUS.md` (Docker, `npm start`, the Supabase and Render steps), `AGENTS.md` (Docker for the checks), `docs/acceptance/`.
- `.claude/agents/ui-check.md` and its copy in `.codex/agents/`: sign in as a sample teammate, and read the area files.

## Order of work

Each step ends with `npm run check:quick`, and each phase with `npm run check` and a stop for you to look and commit.

**Phase 1: sign-in and the database**

1. **Postgres replaces SQLite** (parts 1, 2, 3), with nothing new on screen. Compose, Flyway, the columns, the ArchUnit rule, and every existing test on Postgres. Look up the Supabase project's Postgres version and sort order first, through its read-only MCP server.
2. **Try Render's limits early.** Run the jar in a stock Java container held to 0.1 CPU and 512 MB, and measure the start and the memory. If it takes more than about 3 minutes or runs out of memory, stop and show you the options before building on it.
   - **Measured on December 23, 2026,** with Postgres beside it: the plain jar took 222s on a new database and 159s on an existing one, with 247 MB. Unpacked, with Java's start-up cache (`-XX:AOTCache`), it took 82s. With `-XX:TieredStopAtLevel=1 -Xmx256m` as well, it took 35s and 192 MB. You agreed on December 24, 2026 that the image in step 10 is built that way.
   - **Measured again with the finished image,** in the `render` mode with an encrypted database: 48s on an existing database, 68s on a new one, and about 200 MB.
3. **Backend sign-in** (part 2): token check, people, sample sign-in, `/me`, `/config.json`, security headers. `ApiTest` signs in from here on.
4. **Backend records** (part 3): who added and changed, versions and 409s, unlinking that raises versions, moves that take turns, sample data by teammate, and `clear-samples`.
5. **Frontend** (parts 4 and 5, side by side, once step 4 has fixed the shape of the API): the sign-in screen and token; then "Added by", versions in forms, and "Load the latest version".
6. **End-to-end tests** (part 6): sign-in, two teammates, and the built app.
7. **First run against Supabase.** You enter the settings and add your account, then say go. `npm start` creates the tables and the sample data there. Until this moment V1 and V2 may still be edited; afterwards every change is a new migration.

**Phase 2: search**

8. Backend search (part 3), then `RecordSearch` (part 5) and the top bar (part 4), then `search.spec.ts` (part 6).

**Phase 3: the user menu**

9. `theme.ts` with system, `UserMenu` with the email, the theme and "Sign out", and the old toggle removed (part 4). Then `menu.spec.ts` and `dark-mode.spec.ts` (part 6). Until this phase there is no button to sign out, only the code behind it.

**Phase 4: Render and acceptance**

10. `Dockerfile` and `render.yaml` (part 1), built and run on this computer under Render's limits.
11. Docs (part 7), then the app used in Chrome in both modes, the report in `docs/acceptance/`, and the `ui-check` and `reviewer` subagents.
12. After you merge, Render deploys from `main`. You create the service and enter the three settings, and then we check the live address.

## Risks

**I need from you**

- **Before step 7:** the connection address of Supabase's session pooler (port 5432; the direct one needs IPv6), Supabase's certificate file from its dashboard, an account for you, and the four settings in `platform.md` under Security.
- **The project must sign tokens with a public key pair** (ES256), not the older shared secret. You can see which under JWT signing keys in Supabase. With the shared secret, the backend would refuse everyone.

**Could change the plan**

- **Render's free plan may be too slow for Spring Boot.** Step 2 measures it first. If it is slow, Java's start-up cache and a smaller memory setup come before any other option.
- **Flyway locked its history table** during the step 1 migration test. The table now lives in a private schema and gets row-level security after migration.
- **Postgres is slower in tests than SQLite in memory.** The large sample data test already takes 1.2s, over your limit. It splits in two: the generator is checked in memory, and saving is checked with a tenth of the records. The speed tests still load the full set. The main ArchUnit test took 0.88s, so if it passes a second I'll come to you rather than edit it.

**To get right**

- **Sorting changes slightly.** Postgres sorts by language rules, SQLite by character. Some expected orders in the tests may change, and I'll list each one.
- **Two quick drags of one card** would clash with each other, since the first raises the version. Moves are sent one after another, each with the version from the one before.
- **An open form must keep its version,** even when the page behind it reloads. Otherwise a teammate's change would be overwritten without a word.
- **Unlinking must raise versions.** Postgres clears links by itself without touching the version, so the code clears them first.
- **The sample sign-in must never reach Render.** It exists only in `local`, and tests start the app without that profile and check that both its address and its tokens are refused.
- **Security headers can break the page.** Some libraries add their styles while running, so inline styles stay allowed and inline scripts don't. `built-app.spec.ts` fails on any console error.
- **`npm start` changes real data.** So do its migrations. Neither the tests nor the hooks ever run it.
- **Render's health check may use another host name,** so `/health` answers any.
- **Docker must be running** for the check after each of my turns. If it isn't, the check fails with the message above, not with a stack trace.

## Proof

**Unit tests, backend**

- `SignInTest`: every `/api` route, found from the app's own list, refuses a missing token, and one that is expired, forged, anonymous, without an email or from another project. The publishable key is refused. A person is saved once, and a changed email is updated. A key server inside the test stands in for Supabase.
- `SettingsTest`: each missing or malformed setting is named, no message or log holds the password, the app without `local` has no sample sign-in, and `dev` and `seed` refuse another computer's database.
- `MigrationsTest`: a new database, a second run, a failing migration that leaves nothing behind, and the same columns in the code and the database. Row-level security is on for every table, and the `anon` and `authenticated` roles can neither read nor write.
- `AuthorsTest`: every way to save sets who added and who changed, a request can't set either, and unlinking or renumbering changes neither.
- `VersionsTest`: an old or missing version is refused for edits, marking done, deleting and stage moves. Of two saves at the same moment, one wins. Unlinking raises the version, and a move within a column doesn't.
- `DeletesTest`: linking to a record while a teammate deletes it is refused as gone, for every kind of link.
- `ClearSamplesTest`: untouched samples go. Those that a person changed, or that a kept record belongs to, stay with their activities. Any answer but "yes" changes nothing.
- `SearchTest`: part of a name in any case, "łukasz" and "Łukasz", `%` and `_`, names that start with the text first, 5 of each with the full count, and an empty search.
- `AppTest`: page addresses get the app, unknown `/api` addresses don't, host names, and the security headers.
- All 185 existing tests, on Postgres. Only the ones about SQLite files and the old Python database go.

**Unit tests, frontend**

- `session`, `SignInGate`, `SignInPage`: empty fields, a wrong password, no connection (also when a stored session has to be renewed), the asked-for page after signing in, a session that ends, signing out in every tab, and the loaded records forgotten.
- `client`: the token goes with each request, and never to another address.
- `Form` and the four record forms: a refused save keeps what was typed, "Load the latest version" replaces it, and the version stays the one the form opened with.
- `AddedBy`, `Timeline`, `RecentActivity`, `FollowUps`: who added it. `pipeline/api`: two quick moves of one card.
- `RecordSearch`: groups, "First 5 of 12", the keyboard, nothing found, and a failure.
- `theme`, `UserMenu`, `startMode`: the three choices, a device that switches, an older saved choice, a browser that won't save, and closing with Escape.

**End-to-end tests**

- `sign-in.spec`: signed out, every address shows the sign-in screen, and signing in opens the page that was asked for. A wrong password, a session that ends, and staying signed in after a refresh and a backend restart.
- `team.spec`: Maya and Tom in two windows. Each one's records show their email, and the second of two edits to a record is refused without losing what was typed.
- `search.spec`: an organization, a contact and a deal found by part of a name, in capitals and in lower case, with mouse and keyboard.
- `menu.spec` and `dark-mode.spec`: the three themes, kept after a reload and after signing out, System following the device, and signing out then in as someone else.
- `built-app.spec`: the jar with the built frontend. A refresh on a record's page works, with no console errors under the security headers.
- The existing specs, signed in, including the speed limits on the large data set. The fixture still fails any test in which a request leaves this computer.

**Checked at the end of each phase**

- `npm run check` with the Supabase settings in place and without them, which covers criterion 1.
- The time of every unit test, read from the test reports. Any over a second is fixed, not excused.

**By hand, against Supabase**

- `npm start` with your real account: sign in, search, add and change a record, sign out (criterion 6).
- With the publishable key alone, ask Supabase for each table and get nothing (criterion 8).
- `npm run clear-samples`: answer "no" first. Whether to answer "yes" is up to you.
- On Render: the start time after it has slept, the sign-in, and today's date in Warsaw.
