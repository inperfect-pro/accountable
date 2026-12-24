# Status

What's done, in short. The details are in `docs/spec.md` and `docs/specs/`, each change's folder in `docs/changes/`, and git.

- **MVP** (`docs/changes/mvp/`): the sales CRM is built, follows mockup 2 (Focus), and has been through five rounds of review.
- **Dark mode** (`docs/changes/dark-mode/`): built, checked screen by screen in both modes (`docs/acceptance/report.md`) and reviewed; its two open nits (a gap in the spec, a gap in the color check) are now fixed. Every color is a token in `frontend/src/styles/tokens.css`.
- **Speed:** with the large data set each screen shows in under 0.7s, and a drag starts in about 0.2s.
- **Harness:** `npm run check`, a git pre-commit hook, Claude Code hooks and GitHub Actions, described in `AGENTS.md`. The subagents `reviewer` and `ui-check` are in `.claude/agents/`, and Codex CLI has copies of it all in `.codex/` and `.agents/skills/`. `docs/IMPROVE.md` lists the mistakes so far and what was done about each.
- **Kotlin backend** (`docs/changes/kotlin-build/`): Kotlin and Spring Boot replace Python, with a clean architecture that ArchUnit enforces.
- **Multi-user** (`docs/changes/multi-user/`): built, not merged yet. Sign-in, who added each record, refused edits to a changed record, search in the top bar, the user menu, and Postgres in place of SQLite. The findings of `ui-check` and of four reviews are fixed. The tables and the sample data are on Supabase, so V1 and V2 are final. The image for Render is tried on this computer (`docs/acceptance/report.md`).
- **Still to do:** the owner's own check with a real account, the merge, then the first deploy (below).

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
