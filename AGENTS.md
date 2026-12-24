# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read first. A short summary of what the product is and does today, with an index of the area files
- `docs/specs/`: the spec in detail, one file per product area. Read only the ones the current change touches, and keep every one that the change affects up to date in the same change
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, with its `intent.md` and `plan.md`. Read only the current branch's folder; the others are history
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: how to standardize the source code
- `docs/IMPROVE.md`: follow it at Deploy, after the review fixes and before the merge

Keep Readme's and status docs concise.

## Mistakes to avoid

Each of these has happened more than once:

- **Docs left behind:** when you add or change behavior, including a limit, an error case or a fallback, describe it in its area's file in `docs/specs/` in the same piece of work, and in `docs/spec.md` if the summary or the index changes. Then search `docs/spec.md`, all of `docs/specs/` and the change's `plan.md` for every other line about it, so that they agree with each other and with the code.
- **Fixed in one place only:** when you fix a bug, look for the same mistake elsewhere, in both the frontend and the backend, and fix it there too. The same goes for a guard: put it on every path that needs it.
- **Only the calm case handled:** for everything you build, ask what happens when two people or two copies of the app do it at once, when a record is deleted meanwhile, when an answer comes late, and when an input is very long or has unusual letters or signs. Test the ones that can happen.

## Checks

Keep Docker running. The checks start PostgreSQL 17 on 127.0.0.1:5433 and use separate test databases.

`npm run check` runs every check and fails if any fails. Run it before calling a piece of work done. `npm run check:quick` skips the end-to-end tests; `npm run format` fixes the formatting of the frontend.

| Check        | Frontend   | Backend  | What it checks                                                                 |
| ------------ | ---------- | -------- | ------------------------------------------------------------------------------ |
| Format       | Prettier   |          | Consistent code style. Nothing checks Kotlin: follow the official Kotlin style |
| Lint         | ESLint     |          | Likely bugs                                                                    |
| Complexity   | ESLint     | JaCoCo   | At most 15 paths through a function                                            |
| Types        | tsc        | Kotlin   | Type errors. In Kotlin, a compiler warning counts as an error                  |
| Architecture |            | ArchUnit | The layers in `docs/STANDARDS.md`. Never go against these tests without asking |
| Unit tests   | Vitest     | JUnit    | Logic, at least 80% coverage                                                   |
| End to end   | Playwright |          | The app in a real browser                                                      |
| Secrets      | gitleaks   |          | API keys and tokens (the git-ignored `.env` is allowed)                        |

The backend's complexity, architecture and unit tests run together, as `npm run test:api`. `npm run gradle -- <task>` runs any Gradle task.

`npm test` runs the three test suites alone: backend, frontend, then end to end (needs Google Chrome). Fix what a check finds; don't weaken a rule without asking the owner.

Hooks: a git pre-commit hook (`lefthook.yml`) formats the staged files, then runs lint, types and gitleaks. In Claude Code, `npm run check:quick` runs when you finish a turn and sends a failure back once, you are reminded once if there are changes, committed or not, since `docs/STATUS.md` was last updated, and changes to `.env` are refused (`.claude/hooks/`). On GitHub, every push runs gitleaks and then `npm run check:quick` (`.github/workflows/ci.yml`). End-to-end tests run locally with `npm run check`.
