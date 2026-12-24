# Look and navigation

Navigation, the top bar and its menu, light and dark mode, and how every screen looks and reads.

## Decisions

- **9. Stage colors.** New Marigold, Qualified Cerulean, Proposal Coral, Negotiation Midnight, Won Sea Green, and Lost a grey mixed from Midnight (`#7D959D`). Raspberry is kept for alerts. This order passes the colour-blindness check and keeps Marigold and Coral, which are hard to tell apart, from being neighbours. It departs from the brand's order for side-by-side series so that neighbours stay distinct and Won reads as success. In dark mode, Negotiation is Sea Mist `#CDD8DB` and Lost a darker grey (`#6E8790`), since Midnight disappears on a dark background. The other four stay the same, and the dark set passes the same check.
- **10. Colored marks never stand alone.** In light mode, Sea Green, Marigold and Coral fall below 3:1 contrast on white. In dark mode, every stage color reaches 3:1 on a dark panel, but Cerulean (3.4:1) and the Lost grey (3.6:1) only just do. So in both modes every stage color comes with the stage name, every chart has labels, a tooltip and a table view, and text uses the shades listed under Look.
- **13. Light, dark and system.** The menu in the top bar sets the theme: Light, Dark or System. The app opens in light mode until another is chosen. System follows the device's own light or dark setting, and switches at once when that changes. The choice is saved in the browser, not the database, so it belongs to the browser and not the person: it is kept after a refresh, a restart and signing out, and the sign-in screen follows it. It isn't reset by `npm run seed`, and a choice made before the menu existed still counts. A page opens straight in the right mode, without showing the other first. If the browser refuses to save the choice, the mode still switches for that visit and the next page load opens in light mode. A second open tab keeps its choice until it is reloaded.

## Navigation

**Navigation.** A sidebar with the sections in the order they're used most: Dashboard, Pipeline, Deals, Contacts, Organizations. The app opens on the Dashboard. Each page has its own URL, so refresh and the back button work. A URL that matches no page, or a record id that can't exist, shows "Page not found".

**Top bar.** Every page starts with a bar above its header: the search box (see `docs/specs/search.md`) on the left, and a round button with the first letter of your email on the right. It scrolls with the page.

**Menu.** The button opens a small menu with your email, the theme (Light, Dark, System, with the chosen one marked) and "Sign out". Choosing a theme changes it at once and leaves the menu open. Escape or a click elsewhere closes the menu, and the keyboard reaches everything in it.

Signed out, there is no sidebar and no top bar, only the sign-in screen (see `docs/specs/sign-in.md`).

## Chosen mockup

The owner chose **mockup 2, Focus** (`docs/mockups/mockup-2-focus.html`, with its screenshot beside it) on Dec 20, 2026. The dashboard and the pipeline follow it, and the other screens use the same parts. Where the mockup and this spec differ, the spec wins. For example, the bar chart also has the "Table" toggle that the mockup leaves out.

What it sets:

- **Navigation:** a 92px icon rail in the panel color (white in light mode) with a short label under each icon. The active item sits in a pale Sea Green pill.
- **Page header:** the title, with the date or a count under it, on the left, and the actions on the right.
- **Dashboard:** see Layout in `docs/specs/dashboard.md`.
- **Pipeline:** see Layout in `docs/specs/pipeline.md`.

The mockup has no top bar, menu or sign-in screen. Layout, under Look, says how they look. It also shows light mode only. Dark mode uses the same layout with the dark colors under Look.

## Look

Following the brand skill, which takes priority over any general design guidance.

**Modes**
- Every color is a token, defined once with a light and a dark value. Screens never set colors of their own, so every screen, chart, dialog, slide-over panel, picker, tooltip and save confirmation follows the mode.
- Light mode looks exactly as it did before dark mode existed, apart from the top bar, the darker Raspberry behind white text (see Color), and three faint texts that now reach 4.5:1: the faded Lost cards, the hint text in fields and the unselected options of the contact status filter.
- Where this spec says pale Sea Green (the active nav pill, the drop slot on the pipeline), dark mode uses a dim Sea Green: Sea Green blended into the panel color.

**Surfaces**
- Light mode: page background `#F0F4F5`. Sidebar, panels, cards, tables, dialogs and the slide-over panel are white.
- Dark mode: page background `#04232E`. The same parts are `#0A3240`, a step lighter than the page so they stand out from it the way white panels do in light mode. They are never black.
- In dark mode, chart tooltips, picker lists, search results, the menu and save confirmations are another step lighter (`#163C49`), so they stand out from the panel under them. In light mode they are white.
- In dark mode, quiet buttons such as Cancel, and the chosen option of a toggle, are lighter still (`#2D505C`). In light mode they are white.
- Rounded corners: 12px panels, 10px cards.
- No outlines, no border on one edge of a panel, and no rule along the top of the page or under the page header. Depth comes from spacing and a very soft shadow. In dark mode, where a shadow hardly shows, the lighter panel color does that job.
- Table rows are set apart by spacing and a faint hover, not ruled lines.

**Type**
- Instrument Sans for everything.
- JetBrains Mono for money, figures, dates and percentages, so numbers line up.
- Instrument Serif only for an occasional accent line. The sign-in screen has one. The dashboard and the pipeline don't use it.

**Color**
- All text has at least 4.5:1 contrast with its background, in both modes.
- Text is Midnight `#073B4C` in light mode and Sea Mist `#CDD8DB` in dark mode (9.4:1 on a dark panel). Secondary text in dark mode is `#9BB3BA` (6.2:1).
- Sea Green `#06D6A0` with Midnight text (6.4:1) for the primary button in both modes, and for the active nav item (a pale Sea Green pill, dim in dark mode).
- Bright colors get darker shades for small text on white:
  - Sea Green `#037A58` (5.3:1)
  - Marigold `#8A5A00` (5.9:1)
  - Raspberry `#C21F4A` (5.9:1), for late dates and overdue follow-ups
- On a dark panel, Sea Green `#06D6A0` (7.2:1) and Marigold `#FFC145` (8.4:1) are bright enough for small text as they are. Raspberry gets a lighter shade, `#FF7A93` (5.5:1), for late dates and overdue follow-ups.
- The "Late" and "Overdue" tags and the Delete button in the confirmation dialog have white text on the darker Raspberry `#C21F4A` (5.9:1), in both modes. The brand Raspberry `#EF476F` gives white text only 3.6:1, so it isn't used behind text. Raspberry fills are used for nothing else.
- Stage colors as in decision 9, shown as a small dot or pill beside the stage name. The name is always in the text color (Midnight or Sea Mist), never in the stage color, and stage colors are never used as large fills. The one exception is the stage-color tint of each pipeline column's header (see Layout in `docs/specs/pipeline.md`): pale on white in light mode, a faint wash over the panel color in dark mode.
- Charts use the same stage colors as the mode. In light mode the revenue line is darkened Sea Green with a pale Sea Green fill under it; in dark mode it is Sea Green with a faint Sea Green fill. That fill is the only gradient on the screen. Won and Lost bars are Sea Green and the Lost grey. Gridlines, axis labels, tooltips and the lines between chart segments take the mode's colors.

**Layout**
- As in the chosen mockup: the icon rail with the Accountable mark at the top, the page header, and the dashboard and pipeline layouts in `docs/specs/dashboard.md` and `docs/specs/pipeline.md`.
- **Top bar:** it sits straight on the page background, with no panel of its own and no line under it. The search box looks like the ones above the tables. The menu's button is a pale Sea Green circle, dim in dark mode, with the letter in the text color (10.8:1 in light mode, 7.0:1 in dark). It stays quieter than the page's own Sea Green button.
- **Search results and the menu:** rounded panels that float over the page with the soft shadow, without an outline. The result under the pointer or chosen with the arrows has the faint hover color, which in dark mode is a step lighter than the list (`#1D4755`). The theme is a row of three buttons, like the Chart and Table toggle.
- **Sign-in screen:** one panel, 400px wide, in the middle of the page: the Accountable mark, the heading "Sign in to Accountable", the line "Your customers and sales in one place" in Instrument Serif, the two fields and a full-width Sea Green "Sign in" button. The button waits, and says "Signing in", while the check runs. Errors use the alert color for small text.

**Tone**
- Short labels in sentence case: "New deal", "Log activity", "Mark done". No exclamation marks, and money always with "$".
- Empty states say what's missing and offer the action, such as "No deals at this stage yet. Add deal".
- After a save, a short confirmation appears in the corner. Errors say in plain words what went wrong and what to do.
