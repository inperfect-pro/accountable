# Organizations

The rules for every table, form and record page are in `docs/specs/records.md`.

## Record

| Record | Fields | Rules |
|---|---|---|
| Organization | name*, website, industry, notes | Has many contacts and deals. |

\* required. Every record also has created and updated times, who added and last changed it, and a version number.

## Table

- Organizations: name, industry, website, contacts, open deals, open value. Search covers name, industry and website. Sorted by name.

## Record page

- **Organization:** details, its contacts, its deals, and a timeline of the activities of its contacts and deals.
