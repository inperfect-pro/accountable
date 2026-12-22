# Sample data

Filled in when the database is new, and again by `npm run seed`, which empties the database first. Dates are set relative to today, so the data always looks current. About:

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

Names, companies and notes are realistic and in plain business English. Deal values range from about $2,000 to $120,000.

`npm run seed -- --large` loads the large data set from decision 5 instead. It is generated with a fixed random seed, so every run gives the same data.
