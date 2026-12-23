# Deals

The rules for every table, form and record page are in `docs/specs/records.md`, and the board is in `docs/specs/pipeline.md`.

## Decisions

- **1. Won and Lost probabilities.** Won is 100% and Lost 0%, beside New 5%, Qualified 20%, Proposal 40% and Negotiation 70%.
- **2. Close date of a won or lost deal.** Moving a deal to Won or Lost sets its close date to today. It can be edited afterwards. Moving it back to an open stage keeps the date, so the deal may show as late until the date is changed. In the deal form, choosing Won or Lost fills in today's date, and going back to an open stage before saving brings back the date it replaced, unless it was typed over.

## Record

| Record | Fields | Rules |
|---|---|---|
| Deal | name*, organization, main contact, stage* (default New), value* (US dollars, cents optional, 0 up to $100,000,000,000), probability* (0 to 100%), close date* (expected or actual), position in its column | Probability follows the stage, below. |

\* required. Every record also has created and updated times, who added and last changed it, and a version number.

## Rules

- **Probability:** a deal takes its stage's usual probability (decision 1) when it is created and whenever its stage changes, wherever the change is made. In the deal form, choosing a stage fills in its probability, which can then be typed over. The value saved is the one in the field, and a probability set by hand is kept until the stage changes.
- **Expected revenue** of a deal is value × probability. Totals and expected revenue count open deals only (every stage but Won and Lost).
- **Stage changes,** by dragging, the stage selector or the form, log a stage-change entry "Moved from Proposal to Negotiation", which shows in the deal's timeline and the dashboard's recent activity. A deal that changes stage outside the board goes to the top of its new column. A new deal also starts at the top of its column.

## Table

- Deals: name, organization, main contact, stage, value, probability, expected revenue, close date. Search covers name, organization and contact. Sorted by close date, soonest first. A late deal shows a "Late" tag and its close date in the alert color.

## Record page

- **Deal:** details with a "Late" tag if late, links to its organization and main contact, a stage selector and its timeline.
