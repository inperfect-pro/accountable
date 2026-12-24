# Dashboard

Logging an activity is in `docs/specs/activities.md`.

## Decisions

- **4. The funnel uses stage history.** "How much value reaches each stage" counts a deal now in Negotiation, or lost there, as having reached New, Qualified and Proposal. It is worked out from the stage-change entries. A deal created at a later stage counts as having passed the earlier ones.

## What it shows

- **Four figures:** open pipeline value, expected revenue, revenue won this month (with last month's figure beside it), and the win rate over the last 90 days (won ÷ won and lost, by close date). Where each one sits is set by the chosen mockup.
- **Line chart:** revenue won by month over the last 12 months, with the latest month labelled.
- **Bar chart:** deals won and lost by month over the last 12 months, side by side on one axis, with a legend.
- **Funnel:** for deals created in the last 12 months, the value that reached each stage from New to Won (decision 4). A tapered funnel, one band per stage, each labelled with its stage, value and its share of the previous stage.
- **Pipeline by stage:** one horizontal bar of the open stages, each segment sized by value and labelled. Clicking it opens the Pipeline.
- **Follow-ups:** overdue first, then due today and in the next 7 days. Each one shows its contact or deal with a link, and a checkbox marks it done. A follow-up stays until it is marked done. Once ticked, it can't be ticked again while that is saved. The list holds the whole team's follow-ups, and each one shows who added it.
- **Recent activity:** the latest 20 entries of any type, stage changes included, each linking to its contact or deal and showing who added it.
- Every chart has a hover tooltip with exact figures and a "Table" toggle that shows its numbers.
- Follow-ups and recent activity show 8 entries, then "Show more".
- Figures come from the current data, so a deal marked Won or a new follow-up shows as soon as the dashboard is opened.

## Layout

Set by the chosen mockup (see `docs/specs/look.md`):

- **Dashboard,** with "Log activity" and "New deal" in its header, then top to bottom:
  - a hero panel with the open pipeline value in large figures, the number of deals and the expected revenue, next to the pipeline-by-stage bar with each open stage's value, count and expected revenue under it
  - revenue won this month and the win rate (with a meter), stacked beside the revenue line chart
  - the deals won and lost bar chart beside the tapered funnel
  - follow-ups beside recent activity

## API

| Endpoint | Purpose |
|---|---|
| `GET /dashboard` | Every dashboard figure in one response. |
