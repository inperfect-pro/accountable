# Status

- **Done:** agent setup; Plan (`docs/changes/mvp/intent.md`); Design (`docs/spec.md` with 12 open concerns, mockup 2 Focus chosen); `docs/changes/mvp/plan.md` written, nine phases, code grouped by business module (`crm`).
- **Build done** (all nine phases): the MVP runs; walk-through in `docs/acceptance/report.md`.
- **Speed:** with 1,000 organizations, 5,000 contacts and 2,000 deals each screen shows in under 0.6s. The board uses plain (not virtual) columns: a drag starts in about 0.2s.
- **Mockup check:** dashboard and pipeline now match mockup 2, apart from what the spec requires and the sample history figures (`docs/acceptance/mockup-comparison/`).
- **Pipeline headers:** each is tinted with its stage color; mockup 2 and the spec updated to match.
- **Tests:** `npm test` runs all three suites and fails if any test fails or one is left as `.only`.
- **Review fixes** (`docs/REVIEW.md`), four rounds: Won and Lost leave out future close dates; record pages page their lists; the API refuses other host names; failed "Mark done" and deletes say so once, in the right place; impossible record URLs show "Page not found"; a deal value over $100,000,000,000 is refused in dollars; Won and Lost headers read "Last 30 days" (spec, plan, mockup 2); the deal form restores a close date replaced by Won or Lost; future close dates stay out of revenue won; a failed card move puts back only that card; a move whose neighbours are in the wrong order is refused; plan and spec agree on the tinted column headers.
- **Docs reorganized:** `docs/spec.md` describes the whole product as it stands; each change has `docs/changes/<branch name>/` with its intent and plan (the MVP's is `mvp/`).
- **Checks:** `npm run check` runs format, lint (complexity 15), types, secrets, and every test with at least 80% unit coverage; `check:quick` skips end to end. Its new tests found two bugs, now fixed: deleting the last row of the last page goes back one page, not to page 1; a picker's error is read out by screen readers.
- **Hooks:** lefthook pre-commit (format staged files, lint, types, gitleaks); Claude Code runs `check:quick` at the end of each turn and refuses changes to `.env`.
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) scans for secrets, then runs `npm run check` on every push; a failed run uploads the Playwright report. The speed tests allow 2s a screen on CI (1s locally), since the runner is 2-3x slower than a laptop. gitleaks lists each finding (rule, file, line, commit) with the secret hidden.
- **Improve the harness:** `docs/IMPROVE.md` is followed at Deploy, after the review fixes and before the merge, to turn repeated mistakes into rules or checks.
- **Dark mode built** (`docs/changes/dark-mode/`): a toggle at the bottom of the rail, remembered in the browser. Every color is a token with a light and a dark value in `frontend/src/styles/tokens.css`; tests check the contrast in both modes and refuse a color set anywhere else. Light mode is unchanged apart from the darker Raspberry behind white text and three faint texts made readable. Checked screen by screen in both modes (`docs/acceptance/report.md`).
- **Next:** the owner checks the app.

## Run it

Needs Node 24 or later, uv, and for the checks Google Chrome and gitleaks (`brew install gitleaks`).

```
npm install        # once
npm run dev        # then open http://localhost:5173
npm run seed       # reset to the sample data (add -- --large for the large set)
npm run check      # every check; check:quick skips end to end
npm run format     # fix the formatting
```
