This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Java 25 / Kotlin 2.4 for the backend, using Spring Boot 4 and Gradle, in `backend/`. Kotlin stays at the version Spring Boot manages. Gradle needs no installing: its wrapper downloads it and checks it against the checksum in `gradle-wrapper.properties`, which changes with the version
3. Postgres for the data, in the same major version everywhere: on Supabase for the shared app, and in Docker Compose (`compose.yaml`) for development and the tests
4. Supabase Auth for sign-in, with an email and password
5. Render's free plan for hosting, as one web service built from a `Dockerfile` and described by `render.yaml`

The frontend gets its data from the backend's JSON API. The backend reads and writes Postgres through Exposed (its SQL DSL) with no raw SQL, and fills the database with the sample data when it is new. Flyway makes and changes the tables, with numbered SQL files that run when the app starts. Those files are the only raw SQL.

The browser uses Supabase only to sign in. It sends its token to the backend, which checks it on every request, and only the backend reaches the tables.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

There are two ways to run it. For development, it runs on one computer, with Postgres in Docker, made-up teammates to sign in as and no Supabase. The shared app runs on Render, with Supabase. `docs/specs/platform.md` has the settings, the security and the hosting in full.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts Postgres, the backend and the frontend together
- `npm start` builds the app and runs it the way Render does, against Supabase
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the local database to the sample data, and never touches Supabase
- `npm run clear-samples` clears the sample data from Supabase, after asking

All but `npm start` and `npm run clear-samples` need Docker running, and start Postgres themselves.

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using JUnit and Spring's MockMvc, with ArchUnit for the architecture and JaCoCo for coverage and complexity
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs only Docker running.

The tests run on Postgres in Docker, in databases of their own, so running them never changes your data. They never touch Supabase and need no secrets, and GitHub runs the unit tests the same way.
