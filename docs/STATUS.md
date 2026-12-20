# Status

- **Done:** agent setup; Plan (`docs/intent.md`); Design (`docs/spec.md` with 12 open concerns, mockup 2 Focus chosen); `docs/plan.md` written, nine phases, code grouped by business module (`crm`).
- **Build done** (all nine phases): the MVP runs; walk-through in `docs/acceptance/report.md`.
- **Speed:** with 1,000 organizations, 5,000 contacts and 2,000 deals each screen shows in under 0.6s. The board uses plain (not virtual) columns: a drag starts in about 0.2s.
- **Next:** the owner checks the app and commits.

## Run it

Needs Node 24 or later, uv, and Google Chrome (for the tests).

```
npm install        # once
npm run dev        # then open http://localhost:5173
npm run seed       # reset to the sample data (add -- --large for the large set)
npm test
```
