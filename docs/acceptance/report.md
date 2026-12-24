# Acceptance walk-through

Dec 20, 2026. Chrome at 1440x900 through the Playwright MCP server, on a database created by `npm run dev`.

**No failures.** The only console errors were two 404s from deliberately opening a deal that doesn't exist. No requests left the computer.

| Section | Check | Result |
|---|---|---|
| Organizations | Saving an empty form shows field errors | Pass |
| Organizations | Add | Pass |
| Organizations | Search with no match shows an empty state | Pass |
| Organizations | Search and edit | Pass |
| Organizations | Sort by a column | Pass |
| Contacts | Add a lead linked to an organization | Pass |
| Contacts | Filter by status | Pass |
| Contacts | Change status | Pass |
| Contacts | Open the record page and its organization link | Pass |
| Deals | Add through the pickers; the contact fills in the organization | Pass |
| Deals | Search, open and change the stage on the deal page | Pass |
| Activities | Log a call with a follow-up | Pass |
| Activities | Edit it and mark the follow-up done | Pass |
| Activities | Delete an entry | Pass |
| Pipeline | Add a deal in a column | Pass |
| Pipeline | Drag a card to another column, kept after a refresh | Pass |
| Pipeline | Move a card with the keyboard, with a visible focus ring | Pass |
| Pipeline | Open a deal from its card | Pass |
| Dashboard | Tooltip and table on all four charts | Pass |
| Dashboard | Log an activity and start a deal from the header | Pass |
| Dashboard | Mark a follow-up done; show more | Pass |
| Dashboard | Stage bar opens the pipeline | Pass |
| Navigation | Back button and refresh | Pass |
| Deletes | Delete a deal, a contact and an organization | Pass |
| Errors | A missing record says so | Pass |

## Fixed during the screen check

- The latest revenue figure on the line chart was crossed by the line.
- "Late" tags and dates lost their colors on organization and contact pages.
- The contact status filter's track didn't show against the page.
- Pressing Enter while moving a card with the keyboard left the board.
- With no data, the revenue axis repeated "$0" and the sales funnel was a blank space.

## Screenshots

Screens: [dashboard](dashboard.png), [pipeline](pipeline.png), [deals](deals.png), [contacts](contacts.png), [organizations](organizations.png), [organization](organization-record.png), [contact](contact-record.png), [deal](deal-record.png).

Details: [form errors](form-errors.png), [no search results](empty-search.png), [deal form](deal-form.png), [dragging](pipeline-dragging.png), [keyboard focus](focus-ring.png), [chart tooltip](chart-tooltip.png), [delete dialog](delete-confirm.png), [missing record](missing-record.png).

With an empty database: [dashboard](empty-dashboard.png), [pipeline](empty-pipeline.png), [deals](empty-deals.png), [contacts](empty-contacts.png), [organizations](empty-organizations.png). No console errors.

The pipeline screenshots (board, dragging, keyboard focus, empty, and the mockup comparison) were re-taken on fresh sample data after the Won and Lost headers changed to "Last 30 days" and the column headers took their stage colors. No console errors.

## Dark mode

Dec 21, 2026. Chrome at 1440x900 on fresh sample data, in both modes, by hand through the Playwright MCP server and with a script that opened every screen below.

**No failures.** No console errors, and nothing left white in dark mode.

| Check, in both modes | Result |
|---|---|
| The toggle by mouse and keyboard; the choice kept after a reload and through every action | Pass |
| No white frame when a page is reloaded in dark mode | Pass |
| Sections, record pages, forms, pickers, delete dialog, chart tooltips and tables, save confirmations, error messages, empty states | Pass |
| Add an organization, a contact and a deal; filter; drag a card by mouse and keyboard; change a stage; log and finish a follow-up; delete | Pass |
| Every text on these screens, as painted, has at least 4.5:1 contrast | Pass |
| Light mode compared pixel by pixel with the version before | Only the toggle, the "Late" and "Overdue" tags, the Delete button and the three faint texts differ |

Fixed during the check: the axis labels, the hovered month's line and box, and the dot on the revenue line kept the chart library's own colors in dark mode.

Not checked by eye: the browser's own date picker and dropdown lists when open, which screenshots don't show. The browser is told to draw them dark.

The dark screenshots have the same names, in [dark/](dark/): start with the [dashboard](dark/dashboard.png), the [pipeline](dark/pipeline.png) and the [deal form](dark/deal-form.png).

## Sign-in, search and the user menu

Dec 24, 2026. Chrome at 1440x900 on fresh sample data, in both modes, with a script that worked through the app as two sample teammates, and by looking at its screenshots. The `ui-check` subagent then went through the app on its own, at 1280px wide.

**No failures left.** The only console errors were the ones the spec allows: a refused password, a record changed by someone else, and a deal that doesn't exist. No requests left the computer.

| Check, in both modes | Result |
|---|---|
| Signed out, a page shows the sign-in screen, and opens after signing in | Pass |
| An empty form and a wrong password each say so | Pass |
| The menu shows the email and the chosen theme; signing out, then in as someone else | Pass |
| Search by part of a name, in capitals and lower case, with the mouse and the keyboard; nothing found | Pass |
| Record pages and timelines say who added what | Pass |
| Two people edit one contact: the second save is refused, keeps what was typed and can load the latest version | Pass |
| Add an organization and a deal; the delete dialog; drag a card with the mouse and move one with the keyboard; charts; empty states | Pass |

Fixed during the check:

- In a long list of search results, the arrow keys could move to a result that was out of sight.
- A long email hid the date in "Added by".

The image for Render, run on this computer with a tenth of a processor, 512 MB and an encrypted test database: it starts in 48 seconds, or 68 on a new database, and uses about 200 MB. It answers only at its own address over HTTPS, refuses sample teammates, doesn't run as root, and names each setting that is missing.

On Supabase: `npm start` made the tables and the sample data, and the publishable key alone gets nothing from any table.

New screenshots, with dark ones of the same names in [dark/](dark/): [sign-in](sign-in.png), [refused password](sign-in-refused.png), [menu](menu.png), [search results](search-results.png), [nothing found](search-nothing-found.png), [changed record](changed-record.png). All the others were re-taken, since the top bar is on every screen, except the mockup comparison.

Still to do: your own check of the app with your real account, and the first deploy on Render.
