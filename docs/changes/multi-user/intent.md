# Intent: sign-in, search and a user menu

## Problem

Accountable runs on one computer for one person. A team can't share it, nobody signs in, and there's no quick way to find a record.

## Proposed outcome

A small team shares one Accountable on the web. Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it. When two people edit the same record, neither overwrites the other without knowing. A search box in the top bar finds any organization, contact or deal. A menu in the top bar holds the theme, light, dark or system, and signing out.

## Constraints

- The data lives in Postgres on Supabase, still through Exposed's SQL DSL. Local work and the tests use Postgres too, in Docker, each with a database of its own. SQLite goes.
- Sign-in uses Supabase Auth with an email and password. The browser holds only the publishable key. The backend checks the token on every request and takes the user from it, never from the request.
- There's no sign-up page. People are added in Supabase's dashboard.
- The settings live in .env as DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
- Each organization, contact, deal and activity records who added it and who last changed it.
- Flyway makes and changes the tables, with numbered migrations.
- Edits use optimistic locking: a change to a record that someone else has changed in the meantime is refused.
- Every security setting that Supabase and Render offer on their free plans, and that this app needs, is on.
- The end-to-end tests and ui-check sign in without anyone's real password and never touch Supabase. CI needs no secrets.
- Search ignores case.
- The theme moves from the dark mode button into the menu. System follows the device's setting.
- The shared Accountable needs an internet connection, for Supabase. The tests, `npm run dev` and `npm run seed` need Docker instead, and work without a connection once everything is downloaded.
- The app deploys to Render's free plan as one web service: Spring Boot serves the built frontend and the API, migrations run when it starts, and it answers at its onrender.com address. A render.yaml describes it, with the Supabase settings entered in Render, not written in the file.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Decisions

Settled with the owner on Dec 22 and 23, 2026.

1. **The backend stays Kotlin,** with Spring Boot, Exposed and the clean architecture in `docs/STANDARDS.md`.
2. **Development stays local, on Postgres in Docker Compose,** so that it runs on what production runs on. `npm run dev` and `npm run seed` use that database, with made-up teammates to sign in as, and ignore the Supabase settings. Only `npm start`, which builds the app and runs it the way Render does, and `npm run clear-samples` (decision 6) use Supabase. Seeding can't reach the shared data.
3. **People are shown by their email,** on records and in the menu. The menu's button shows its first letter. Nobody types a name in, and none is worked out.
4. **The tests use Postgres too.** SQLite is gone completely, so there is one set of migrations. GitHub starts its own Postgres, without secrets.
5. **Optimistic locking.** Each record has a version number. A save made from an older version is refused, and what was typed stays in the form.
6. **Clearing the sample data** from Supabase is a command, `npm run clear-samples`, that asks first. It keeps anything a real person has changed or added to.
7. **The team's time zone** is Europe/Warsaw.

## Not in this change

- Roles and permissions: everyone can do everything.
- Moving the data in the old local SQLite file to Postgres, here or on Supabase. Both start with the sample data, and the file is left where it is.
- Signing in with Google, magic links or a password reset.

## Success criteria

1. npm run check passes and never touches Supabase, with or without the settings in .env.
2. Signed out, every page shows the sign-in screen and every API route refuses. Signed in, everything works as before.
3. Every record and activity shows who added it.
4. Search finds an organization, a contact and a deal by part of a name, in any case.
5. The menu's theme choice is remembered, and System follows the device's setting.
6. The built app runs on this computer the way Render runs it, signed in against Supabase.
7. When two people edit the same record, the second save is refused with a clear message, and nothing typed is lost.
8. With the publishable key alone, nobody can read or change any table.
