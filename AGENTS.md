# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

Keep Readme's and status docs concise.

## Tests

`npm test` runs every test: backend (pytest), frontend (Vitest), then end to end (Playwright, needs Google Chrome). It stops at the first suite that fails and exits non-zero. Run it before calling a piece of work done.
