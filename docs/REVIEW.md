# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong. Look for each of the mistakes to avoid in AGENTS.md: they have happened before.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the spec is `docs/spec.md`, a summary with an index, and the area files in `docs/specs/`. Read the summary and every area file the change touches. The change does what they and the change's `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra.
- **Described in the spec:** flag any code whose behavior the area files in `docs/specs/` don't describe, any area file the change affects but leaves out of date, and a summary or index in `docs/spec.md` that no longer matches them.
- **Coding standards in docs/STANDARDS.md:** make sure they are followed

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.