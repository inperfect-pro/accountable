# Status

- **Done:** agent setup; Plan (`docs/changes/mvp/intent.md`); Design (`docs/spec.md` with 12 open concerns, mockup 2 Focus chosen); `docs/changes/mvp/plan.md` written, nine phases, code grouped by business module (`crm`).
- **Build done** (all nine phases): the MVP runs; walk-through in `docs/acceptance/report.md`.
- **Speed:** with 1,000 organizations, 5,000 contacts and 2,000 deals each screen shows in under 0.6s. The board uses plain (not virtual) columns: a drag starts in about 0.2s.
- **Mockup check:** dashboard and pipeline now match mockup 2, apart from what the spec requires and the sample history figures (`docs/acceptance/mockup-comparison/`).
- **Pipeline headers:** each is tinted with its stage color; mockup 2 and the spec updated to match.
- **Tests:** `npm test` runs all three suites and fails if any test fails or one is left as `.only`.
- **Review fixes** (`docs/REVIEW.md`), four rounds: Won and Lost leave out future close dates; record pages page their lists; the API refuses other host names; failed "Mark done" and deletes say so once, in the right place; impossible record URLs show "Page not found"; a deal value over $100,000,000,000 is refused in dollars; Won and Lost headers read "Last 30 days" (spec, plan, mockup 2); the deal form restores a close date replaced by Won or Lost; future close dates stay out of revenue won; a failed card move puts back only that card; a move whose neighbours are in the wrong order is refused; plan and spec agree on the tinted column headers.
- **Docs reorganized:** `docs/spec.md` describes the whole product as it stands; each change has `docs/changes/<branch name>/` with its intent and plan (the MVP's is `mvp/`).
- **Next:** the owner checks the app.

## Run it

Needs Node 24 or later, uv, and Google Chrome (for the tests).

```
npm install        # once
npm run dev        # then open http://localhost:5173
npm run seed       # reset to the sample data (add -- --large for the large set)
npm test
```
