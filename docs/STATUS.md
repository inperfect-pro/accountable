# Status

What's done, in short. The details are in `docs/spec.md` and `docs/specs/`, each change's folder in `docs/changes/`, and git.

- **MVP** (`docs/changes/mvp/`): the sales CRM is built, follows mockup 2 (Focus), and has been through five rounds of review.
- **Dark mode** (`docs/changes/dark-mode/`): built, checked screen by screen in both modes (`docs/acceptance/report.md`) and reviewed; its two open nits (a gap in the spec, a gap in the color check) are now fixed. Every color is a token in `frontend/src/styles/tokens.css`.
- **Speed:** with the large data set each screen shows in under 0.7s, and a drag starts in about 0.2s.
- **Harness:** `npm run check`, a git pre-commit hook, Claude Code hooks and GitHub Actions, described in `AGENTS.md`. GitHub Actions runs `npm run check:quick` on every push. End-to-end tests run locally, with a 1s limit per screen in the speed tests.
- **Harness improved after dark mode** (`docs/IMPROVE.md`): a hook reminds Claude Code to update this file, and `AGENTS.md` lists mistakes to avoid.
- **Subagents** (`.claude/agents/`): `reviewer` reviews a branch against `docs/REVIEW.md`, with a hook that limits its shell to reading; `ui-check` checks the running app in the browser against the brand and the spec. Their first run found the bugs below.
- **Codex CLI:** imported the project configuration, hooks and subagents into `.codex/` and the brand skill into `.agents/skills/`.
- **Fixed after that run:** pipeline cards no longer show through an open panel, the activity form's When field shows its whole time, and the two Stop hooks no longer miss new files, committed work or edits made after a reminder.
- **Kotlin backend** (`docs/changes/kotlin-build/`): Kotlin and Spring Boot replace Python, with a clean architecture that ArchUnit enforces. It answered the same as the old backend in a side-by-side comparison, and now lists every problem with a request at once. The four findings of its full code review are fixed.
- **Spec split by area:** `docs/spec.md` is now a summary with an index, and the detail is in `docs/specs/`, with the wording unchanged.
- **Multi-user, in progress** (`docs/changes/multi-user/`): local development and tests use PostgreSQL 17 in Docker with Flyway migrations. The old SQLite file stays untouched. Phase 1 is done: sign-in, sample teammates, who added each record, and refused edits to a changed record. `npm start` has made the tables and the sample data on Supabase, so V1 and V2 are final. Phase 2 is done: the search box in the top bar. Phase 3 is done: the user menu with the email, the theme (light, dark or system) and "Sign out", in place of the dark mode button. Phase 4 is built: `Dockerfile` and `render.yaml`, tried on this computer under Render's limits, with the walk-through in `docs/acceptance/report.md`. The findings of `ui-check` and `reviewer` are fixed, including those of a second full review: linking to a record that a teammate is just deleting, and opening a page while Supabase can't be reached. So are those of a third: text too long for an index, a deleted record that stayed on screen, built files that browsers couldn't keep, and `clear-samples` migrating before its question. So are those of an independent review (`docs/INDEPENDENT_REVIEW.md`): a late refusal signing out the next person, two cards dropped into one place, old forms with a deleted link, searches for letters such as İ, two first starts at once, and page addresses with a dot. Still to do: the merge, then the first deploy (below).

## Run it

Needs Node 24 or later, Java 25, Docker Desktop running, and for the checks Google Chrome and gitleaks (`brew install gitleaks`).

```
npm install        # once
npm run dev        # then open http://localhost:5173, with sample teammates
npm start          # the shared app on Supabase, at http://localhost:8000
npm run seed       # reset to the sample data (add -- --large for the large set)
npm run check      # every check; check:quick skips end to end
npm run format     # fix the formatting
```

`npm start` needs `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env`. The settings to make in Supabase are under Security in `docs/specs/platform.md`.

## Put it on Render

Once, after `render.yaml` is on `main`:

1. In Render, choose New, then Blueprint, and pick this repository.
2. Enter the same three settings as in `.env`.
3. Wait for the first deploy, then open the onrender.com address and sign in.

After that, every push to `main` whose GitHub checks pass is deployed by itself.
