# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Add each mistake to the table below, or add this change to its row if it's already there.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. If a written rule was already there and didn't work, don't reword it: make it a check. See a new check fail before you trust it.
3. Remove anything out of date. Start with docs/STATUS.md, which grows with every change, and with rules in AGENTS.md that a check now covers.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Mistakes so far

| Mistake | Seen in | What was done |
| --- | --- | --- |
| `docs/STATUS.md` not updated, though AGENTS.md asks for it | mvp, harness | Check: `.claude/hooks/status-reminder.mjs` |
| The spec or plan disagrees with the build, or leaves behavior out | mvp (review rounds 2, 3 and 5), dark-mode | Rule in AGENTS.md |
| A bug fixed in one place and left in another: future close dates, on the board and then in the revenue figures | mvp (rounds 1 and 4) | Rule in AGENTS.md |
| A failed save shows no message, an old one or the wrong board | mvp (rounds 1 to 4) | Suggested for docs/STANDARDS.md; the person decides: "Every save handles failure: say what went wrong, clear old errors, undo only what failed, and test it." |
| The hook that protects the secrets file refuses commands that only mention its name | harness, dark-mode | Asked the person, since it loosens a rule |
| A library's built-in colors missed when colors became tokens | dark-mode | Tests in `RevenueLine.test.tsx` and `WonLostBars.test.tsx` |
| Screenshots in `docs/acceptance/` not retaken after the screen changed | mvp (round 3) | Nothing yet: seen once |
