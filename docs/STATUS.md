# Status

What's done, in short. The details are in `docs/spec.md`, each change's folder in `docs/changes/`, and git.

- **MVP** (`docs/changes/mvp/`): the sales CRM is built, follows mockup 2 (Focus), and has been through five rounds of review.
- **Dark mode** (`docs/changes/dark-mode/`): built, checked screen by screen in both modes (`docs/acceptance/report.md`) and reviewed, with nothing Important found and two nits open. Every color is a token in `frontend/src/styles/tokens.css`.
- **Speed:** with the large data set each screen shows in under 0.6s, and a drag starts in about 0.2s.
- **Harness:** `npm run check`, a git pre-commit hook, Claude Code hooks and GitHub Actions, described in `AGENTS.md`. The speed tests allow 2s a screen on CI (1s locally), since the runner is 2-3x slower than a laptop.
- **Harness improved after dark mode** (`docs/IMPROVE.md`): a hook reminds Claude Code to update this file, and `AGENTS.md` lists mistakes to avoid.
- **Subagents** (`.claude/agents/`): `reviewer` reviews a branch against `docs/REVIEW.md`, with a hook that limits its shell to reading; `ui-check` checks the running app in the browser against the brand and the spec. Neither has had a run yet.
- **Next:** the owner checks the app and merges `dark-mode`.

## Run it

Needs Node 24 or later, uv, and for the checks Google Chrome and gitleaks (`brew install gitleaks`).

```
npm install        # once
npm run dev        # then open http://localhost:5173
npm run seed       # reset to the sample data (add -- --large for the large set)
npm run check      # every check; check:quick skips end to end
npm run format     # fix the formatting
```
