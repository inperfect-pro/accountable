# Sample data

Filled in when the database is new, on this computer and on Supabase. `npm run seed` empties the local database and fills it in again. It never touches Supabase (decision 16). Dates are set relative to today, so the data always looks current. About:

- 15 organizations across at least 6 industries
- 45 contacts: about 20 leads, 12 qualified and 13 customers
- 40 deals:
  - some at every open stage
  - about 14 won and 8 lost over the last 12 months, some of each in the last 30 days
  - several open deals closing in the months ahead
  - 4 running late
- 120 activities:
  - stage-change history for every deal past New
  - about 6 follow-ups due in the next 7 days and 4 overdue

The records are added by the three sample teammates (see `docs/specs/sign-in.md`), some by each. On Supabase their emails show in the same way, but they can't sign in there.

Names, companies and notes are realistic and in plain business English. Deal values range from about $2,000 to $120,000.

`npm run seed -- --large` loads the large data set from decision 5 instead. It is generated with a fixed random seed, so every run gives the same data.

## Clearing it from the shared database

`npm run clear-samples` deletes the sample data from the database on Supabase, so that the team can start with its own records. It runs on this computer, with the settings in `.env`.

- It first says how many organizations, contacts, deals and activities it will delete and how many it will keep, and waits for "yes". Any other answer changes nothing. Nor does the command itself before the question: if the database still needs a migration, it stops and says to run `npm start` first. If the selection changes while you decide, the command cancels and asks you to run it again.
- It deletes only records that a sample teammate added. It never deletes one that a real person added.
- A sample record that a real person has changed is kept. So is one that a real person's record, or another kept record, belongs to: the contact or deal of an activity, the organization of a contact or deal, and the main contact of a deal. A kept record keeps its activities, so the dashboard's figures for it stay right.
- Everything goes at once or, if something fails, not at all. It can't be undone.
- With nothing left to clear, it says so. The sample data doesn't come back when the app starts again.
