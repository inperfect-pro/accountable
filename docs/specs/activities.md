# Activities

Notes, calls, emails and stage changes, with their follow-ups and timelines. The dashboard's lists of follow-ups and recent activity are in `docs/specs/dashboard.md`.

## Decisions

- **3. Stage-change entries.** Besides note, call and email, there is a fourth activity type, `stage_change`, created only by the app. It can't be edited or deleted by hand, and it is deleted with its deal.

## Record

| Record | Fields | Rules |
|---|---|---|
| Activity | type* (note, call, email, stage_change), contact *or* deal (exactly one), description*, happened at* (date and time, default now), follow-up date, done | Done only applies with a follow-up date. A stage_change also records the old and the new stage. |

\* required. Every record also has created and updated times.

## Logging and timelines

- Contact and deal pages have "Log activity": type, description, when it happened (default now), and an optional follow-up date. The dashboard has it too (see Layout in `docs/specs/dashboard.md`), and there the form first asks for the contact or deal, through a searchable picker.
- Timeline entries can be edited, deleted and, with a follow-up, marked done. Stage changes are the exception, as in decision 3. Timelines are newest first, by when it happened.

## API

| Endpoint | Purpose |
|---|---|
| `POST /activities`<br>`PATCH, DELETE /activities/{id}` | Log, edit (including done) and delete. Refused for stage_change. |
