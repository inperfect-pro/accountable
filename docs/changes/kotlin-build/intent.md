# Intent: a Kotlin backend

## Problem

The backend is written in Python with FastAPI. The owner wants it in Kotlin with Spring Boot, with an architecture that is clean and checked automatically.

## Proposed outcome

The same app on a Kotlin and Spring Boot backend, with no Python left in it. The one change in behavior: when a request has bad input, the response lists everything wrong with it at once.

## Constraints

- The API, the business rules, the sample data and the look stay as they are.
- An existing `backend/data/accountable.db` opens with its data, and `DATABASE_URL` keeps its form.
- Python-only tools are replaced by what is standard for Kotlin, where there is a good counterpart.
- Every doc that describes the Python backend is updated.

## Decisions

Settled with the owner on Dec 22, 2026.

1. **Kotlin 2.4.21,** the version Spring Boot 4.2.1 manages, not the newer 2.5.
2. **No ktlint and no detekt.** Nothing checks or fixes the formatting of Kotlin code.
3. **Clean architecture.** Dependencies point inward, and adapters are split into inbound and outbound. ArchUnit tests enforce it, and nobody goes against them without asking the owner.
4. **Exposed (its SQL DSL),** not Spring Data JPA.
5. **Ports are an exception** to "no abstractions until two usages".
6. **The application layer may use Spring's `@Service` and `@Transactional`,** and nothing else from Spring.
7. **Every problem with the input is reported in one response,** so that the client and the backend go back and forth less.

## Not in this change

- New features, changes to the screens, or a migration tool.
- `README.md`, `course/`, `community_contributions/` and the folders of past changes.

## Success criteria

1. `npm run check` passes locally and on GitHub, with no end-to-end expectation loosened.
2. The old and new backends give the same answers to the same requests, apart from decision 7.
3. The ArchUnit tests pass, and each rule has been seen to fail on code that breaks it.
4. No Python file or tool is left in the app.
