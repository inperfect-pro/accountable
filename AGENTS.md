# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: read first. What the product is and does today
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, with its `intent.md` and `plan.md`. Read only the current branch's folder; the others are history
- `docs/TECH_STACK.md`: the stack
- `docs/BRAND.md`: the look, for UI work
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: how to standardize the source code

Update `docs/STATUS.md` when you finish a piece of work

Keep Readme's and status docs concise.

## Tests

`npm test` runs every test: backend (pytest), frontend (Vitest), then end to end (Playwright, needs Google Chrome). It stops at the first suite that fails and exits non-zero. Run it before calling a piece of work done.
