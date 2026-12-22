# Testing and acceptance

## Acceptance

Passing tests is necessary but not enough. Before a change that the user can see is called done:

1. The agent runs the app and uses every section and action the change touches in Chrome, the way a salesperson would, through the Playwright MCP server. A change to how screens look is checked in both modes.
2. It saves a screenshot of every screen it checked in `docs/acceptance/`, beside a short `report.md` that lists what was checked, what passed and what didn't.
3. The owner then checks the app themselves and accepts it.

## Tests

- **Backend (JUnit, ArchUnit):**
  - the layers and what each may use
  - the business rules on their own, without a database
  - probability rules, moving deals and positions
  - unlinking and cascades on delete
  - timelines, including deal activities on the main contact's page
  - the 30-day filter for Won and Lost
  - every dashboard figure, checked against known data
  - search, sorting, paging and validation errors, including several at once
- **Frontend (Vitest):**
  - the money, date, late and overdue helpers
  - form validation
  - pipeline totals updating when a card moves
  - the mode toggle and saving the choice
- **End to end (Playwright Test, installed Chrome):**
  - every section and action in this spec, from a fresh start on the sample data
  - drag and drop followed by a refresh
  - switching to dark mode and back, and the mode kept after a reload
  - data kept after a restart, and the reset command
  - no console errors on any screen
  - screen-open times with the large data set
  - the tests start the app themselves, on their own database
