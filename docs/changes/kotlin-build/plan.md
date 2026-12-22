# Plan: rewrite the backend in Kotlin and Spring Boot

How to build what `intent.md` describes. The API, the rules, the sample data and the frontend stay as they are, and all Python tooling goes.

## Stack
- Java 25, Kotlin 2.4.21, Spring Boot 4.2.1 (Web MVC), Exposed 1.6.2, SQLite, and Gradle 9.9.4 with its wrapper, in `backend/`. A small trial project with these versions compiled without warnings and passed its tests.
- JUnit and MockMvc for tests, ArchUnit 1.5.1 for the architecture, JaCoCo for the 80% coverage and the complexity limit of 15 per method. Compiler warnings count as errors.
- No ktlint or detekt. An `.editorconfig` and a line in the standards ask for the official Kotlin style, which IntelliJ applies. The Format and Lint rows in `AGENTS.md` will say that the backend has no such check.

## Architecture
This text goes into `docs/STANDARDS.md`:

> **Clean architecture (backend).** Dependencies point inward: adapters → application → domain. Each business module (`crm`) and the `shared` code has these layers:
> - **`domain`**: records and business rules (stages, probabilities, card positions, dashboard figures). Plain Kotlin: no Spring, SQL or JSON.
> - **`application`**: the use cases, and the ports (interfaces) for what they need from outside. Knows only the domain, plus Spring's `@Service` and `@Transactional`.
> - **`adapter.inbound`**: what calls the app: `web` (controllers, request and response classes) and `cli` (the seed command). Calls use cases and holds no business rules.
> - **`adapter.outbound`**: what the app calls: `persistence` (Exposed tables and queries). Implements the ports.
>
> Inbound and outbound adapters never use each other. `shared` never uses a module. A port is the one abstraction allowed with a single usage.
>
> Kotlin code follows the official Kotlin coding conventions.
>
> **The ArchUnit tests are sacred: never change, weaken, skip or work around them without asking the user first. They are the guardrails that keep the code clean and maintainable.**

Inbound adapters call use cases directly, with no inbound interfaces.

## Input errors: everything in one response
- **What is listed:** missing fields, values of the wrong type, out of range or not among the options, a badly formed email, links to records that are gone, and rules across fields (exactly one of contact and deal; done only with a follow-up date). The same goes for the values in the address: ids, filters, sorting and paging.
- **Same shape as today:** a 422 with `{"errors": {field: message}}`, one plain-English message per field, and `form` when no single field is at fault. Nothing is saved unless the list is empty.
- **How:** a small reader in `shared` takes the request field by field and keeps either the value or a message. It also lets PATCH tell "left out" from "set to null". The use case then checks what could be read against the rules in the domain (required fields, limits, the email format), its links and the rules across fields, and adds its messages to the same list.
- **Why not Jackson's own problem collector:** in a trial it still stopped at the first list or object where text belonged, and at a number too big for its field.
- **New compared with today:** a link to a missing record is reported together with the other problems. Today it only shows once they are fixed, so the expected answer in one ported contact test gains `organization_id`.
- **Also different from today,** found by comparing the two backends: a few messages that came straight from a library, such as "Input should be a valid string", are now in plain English. "Happened at" needs a date and a time, where Python also took a date alone or a number of seconds. In the same way, a date takes no time, yes or no takes only `true` or `false`, and a number can't be `true`. A change to a missing record that also links to a deleted one lists the link first; the 404 comes once the request itself is fine.
- **Answered on their own:** a body that isn't readable JSON (one `form` message), a record that no longer exists (404), and a card dropped on a stale board.

## Steps
1. **Standards first:** add the text above to `docs/STANDARDS.md`, so the code is written against it.
2. **Skeleton beside the Python code:** Gradle, `/api/health`, localhost only, other host names refused. Warnings as errors, JUnit, JaCoCo and ArchUnit from the start, each seen to fail once.
3. **ArchUnit rules:** the layer directions, inbound and outbound kept apart, no framework in the domain, only the two annotations in application, Exposed only in `persistence`, web classes only in `web`, `shared` free of modules.
4. **Shared code:** the input reader and error list above, clock, database, and search, sorting and paging. A small column type keeps today's time format, so an existing database still opens.
5. **CRM, one record at a time through all layers:** organizations, contacts, deals, activities, pipeline, dashboard. Port the pytest tests first, and add tests that send several bad values at once. Rules mixed into the queries today move to the domain, with fast tests of their own.
6. **Seed, normal and `--large`:** ids restart at 1 after a reset, since the speed tests open `/organizations/1`. The large set keeps its counts and is repeatable, but its random values differ from Python's.
7. **Compare old and new:** both backends on copies of one database, with the same reads, writes and bad requests. The new one may list more input errors than the old, never fewer. Fix every other difference, apart from those listed under Input errors.
8. **Switch over:** `package.json`, `playwright.config.ts`, `e2e/persistence.spec.ts`, `lefthook.yml` (before a commit, Kotlin is compiled but not formatted), `ci.yml`, `.gitignore`, `eslint.config.mjs`. Seed and end-to-end tests run the built jar, so resets stay quick. `npm run dev` still reloads on a change.
9. **Delete Python:** `backend/**/*.py`, `pyproject.toml`, `uv.lock`, `.python-version`.
10. **Docs:** `AGENTS.md` (checks table, with a new Architecture row), `docs/TECH_STACK.md`, `docs/spec.md` (decision 8, data, architecture, input errors, libraries, tests), `docs/STATUS.md` (needs Java 25, not uv).

## Done when
- `npm run check` passes locally and on GitHub, including under 1s a screen on the large data set.
- The comparison in step 7 is clean, and the owner's existing database opens with its data.
- Every section has been used in Chrome, and the `reviewer` subagent has no Important findings.

## Risks
- With no formatter, style can drift between edits. The `reviewer` subagent checks the standards, but only by reading.
- `check:quick` runs after every Claude turn, and Gradle starts slower than uv. Measure it and report the time.
- Later course days assume Python (migrations, the Render setup), so those steps will need translating. Not part of this change.
