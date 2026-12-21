- Keep aplication layers clean.
- Do not use abstractions until they are needed (at least two usages, the more the better)


Run every check with `npm run check`:

| Check      | Frontend   | Backend     | What it checks               |
|------------|------------|-------------|------------------------------|
| Format     | Prettier   | ruff format | Consistent code style        |
| Lint       | ESLint     | ruff check  | Likely bugs and complexity   |
| Types      | tsc        | ty          | Type errors                  |
| Unit tests | Vitest     | pytest      | Logic, at least 80% coverage |
| End to end | Playwright |             | The app in a real browser    |
| Secrets.   | gitleaks   |             | API keys and tokens          |