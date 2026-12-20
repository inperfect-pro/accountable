# Status

- **Done:** agent setup; Plan (`docs/intent.md`); Design (`docs/spec.md` with 12 open concerns, mockup 2 Focus chosen); `docs/plan.md` written, nine phases, code grouped by business module (`crm`).
- **Build done** (all nine phases): the MVP runs; walk-through in `docs/acceptance/report.md`.
- **Speed:** with 1,000 organizations, 5,000 contacts and 2,000 deals each screen shows in under 0.6s. The board uses plain (not virtual) columns: a drag starts in about 0.2s.
- **Mockup check:** dashboard and pipeline now match mockup 2, apart from what the spec requires and the sample history figures (`docs/acceptance/mockup-comparison/`).
- **Pipeline headers:** each is tinted with its stage color; mockup 2 and the spec updated to match.
- **Tests:** `npm test` runs all three suites and fails if any test fails or one is left as `.only`.
- **Review fixes** (`docs/REVIEW.md`): Won and Lost leave out future close dates; record pages page their contacts and deals; the spec allows the 404 a missing record logs.
- **Next:** the owner checks the app.

## Run it

Needs Node 24 or later, uv, and Google Chrome (for the tests).

```
npm install        # once
npm run dev        # then open http://localhost:5173
npm run seed       # reset to the sample data (add -- --large for the large set)
npm test
```
