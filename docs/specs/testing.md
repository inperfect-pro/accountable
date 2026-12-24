# Testing and acceptance

## Acceptance

Passing tests is necessary but not enough. Before a change that the user can see is called done:

1. The agent runs the app and uses every section and action the change touches in Chrome, the way a salesperson would, through the Playwright MCP server. A change to how screens look is checked in both modes.
2. It saves a screenshot of every screen it checked in `docs/acceptance/`, beside a short `report.md` that lists what was checked, what passed and what didn't.
3. The owner then checks the app themselves and accepts it.

## Tests

- **The tests run on Postgres,** the same version as everywhere else, in databases of their own beside the local one. They need Docker running, and start Postgres themselves. GitHub does the same.
- **No test touches Supabase** or needs a connection, a secret or a real password, with or without a `.env`. The backend tests sign their own tokens. The end-to-end tests and the ui-check agent sign in as a sample teammate.
- **Every unit test runs in under a second** on the owner's computer, backend and frontend, because GitHub's machines are much slower. Starting Postgres comes before the tests and isn't part of any of them.
- What only Supabase can show is checked by hand before a merge that affects it: `npm start`, signing in with a real account, adding and changing a record, the settings under Security in `docs/specs/platform.md`, and that the publishable key alone gets nothing from any table.

What the tests cover:

- **Backend (JUnit, ArchUnit):**
  - the layers and what each may use
  - the business rules on their own, without a database
  - probability rules, moving deals and positions
  - unlinking and cascades on delete
  - timelines, including deal activities on the main contact's page
  - the 30-day filter for Won and Lost
  - every dashboard figure, checked against known data
  - search, sorting, paging and validation errors, including several at once
  - search in any case, including letters such as Ł and İ
  - every `/api` route refusing a missing, expired, forged, anonymous or foreign token
  - who added and who last changed a record, on every way to save one, and a request that tries to set them
  - refusing an edit, a stage move and a delete made from an older version, or without one, and two saves at the same moment
  - refusing the second of two drops into one place, and a drop beside cards that are no longer neighbours
  - two first starts at once loading the sample data once
  - refusing a link to a record that a teammate is deleting at that moment
  - migrations on a new database, and run twice
  - row-level security on every table, so a table added without it fails
  - refusing missing settings, and refusing to seed a database that isn't on this computer
  - what clearing the sample data deletes and keeps, and that it never migrates
  - the longest text that an indexed field takes, and every text in an index refusing a longer one
  - the security headers, what browsers may keep, and no address or password in messages and logs
- **Frontend (Vitest):**
  - the money, date, late and overdue helpers
  - form validation
  - pipeline totals updating when a card moves
  - the theme choice, saving it, and following the device
  - signing in and out, a session that ends, and one that can't be renewed for want of a connection, and a late refusal that leaves the next person signed in
  - a record that a teammate deletes while its page is open, with and without an open form
  - a refused save keeping what was typed, and loading the latest version
- **End to end (Playwright Test, installed Chrome):**
  - every section and action in this spec, from a fresh start on the sample data
  - drag and drop followed by a refresh
  - the sign-in screen on every address when signed out, and the asked-for page after signing in
  - signing out, and signing in as someone else
  - two teammates working on the same records, each shown as the one who added theirs, and the second of two edits to one record refused
  - finding an organization, a contact and a deal from the top bar
  - switching between light, dark and system, and the choice kept after a reload
  - data kept after a restart, and the reset command
  - no console errors on any screen
  - screen-open times with the large data set
  - the tests start the app themselves, on their own database
