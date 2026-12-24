# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. The branch's "review fixes" commits show the findings of earlier sessions. Add each mistake to the table below, or add this change to its row if it's already there.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. If a written rule was already there and didn't work, don't reword it: make it a check. If no tool can check it, have the reviewer look for it, through docs/REVIEW.md. See a new check fail before you trust it. If a check would also fail on good work, such as on a slow moment of the computer, ask the person instead.
3. Remove anything out of date. Start with docs/STATUS.md, which grows with every change, and with rules in AGENTS.md that a check now covers. Look for links to files that are gone.
4. Improve this file, so that the next round makes a better change. Keep this as the last step.

## Mistakes so far

| Mistake | Seen in | What was done |
| --- | --- | --- |
| `docs/STATUS.md` not updated, though AGENTS.md asks for it | mvp, harness | Check: `.claude/hooks/status-reminder.mjs` |
| The spec or plan disagrees with the build, or leaves behavior out | mvp (review rounds 2, 3 and 5), dark-mode, multi-user (inline styles, a deleted record's page, `clear-samples`, addresses with a dot) | Rule in AGENTS.md, which wasn't enough. No tool can compare the two, so the reviewer looks for it, and each broken promise now has a test |
| A bug fixed or a guard added in one place and left out in another: future close dates, on the board and then in the revenue figures; the check for who is signed in, on one of three paths | mvp (rounds 1 and 4), multi-user | Rule in AGENTS.md, which wasn't enough. The reviewer now looks for it, through docs/REVIEW.md |
| A failed save shows no message, an old one or the wrong board | mvp (rounds 1 to 4) | Suggested for docs/STANDARDS.md; the person decides: "Every save handles failure: say what went wrong, clear old errors, undo only what failed, and test it." |
| The hook that protects the secrets file refuses commands that only mention its name | harness, dark-mode, multi-user | Asked the person, since it loosens a rule. Asked again |
| A library's built-in colors missed when colors became tokens | dark-mode | Tests in `RevenueLine.test.tsx` and `WonLostBars.test.tsx` |
| Screenshots in `docs/acceptance/` not retaken after the screen changed | mvp (round 3) | Nothing yet: seen once |
| Two things at once not handled: a link to a record that is being deleted, two drops into one place, an old form with a deleted link, two first starts, a late answer that signs out the next person | multi-user (three reviews) | Rule in AGENTS.md, which the reviewer looks for. Each case has a test |
| An unusual input fails: text too long for an index, İ and ΟΣ in a search, an address with a dot | multi-user (two reviews) | Check for the length: `FieldRulesTest` tries every text in an index. For the rest, the same rule in AGENTS.md |
| A review misses Important bugs that the next one finds | multi-user (four reviews, new ones each time) | Suggested to the person: after a large change, a second review by another model or tool |
| A unit test takes over a second, though the limit is in `docs/specs/testing.md` | multi-user (the large sample data, ArchUnit, a slow first test) | Asked the person: a check at one second would sometimes fail on good work, since the slowest test takes 0.93 to 0.96s |
| A made-up key in a test looks real to gitleaks | multi-user | Nothing yet: seen once, and the check caught it. Use the made-up key from `SignInTest.kt` |
