# Plan: dark mode

How to build the dark mode agreed in `intent.md` and described in `docs/spec.md` (decisions 9, 10 and 13, Chosen mockup, and Look), in five phases.

**The approach**

- `<html data-mode="dark">` switches the mode. Without the attribute, the app is in light mode.
- `tokens.css` holds every color: light values in `:root`, dark values in `:root[data-mode="dark"]`. No other file sets a color or checks the mode. The charts already take their colors from tokens, so they switch without being drawn again.
- The choice is saved in `localStorage` under `accountable-mode`, as `dark` or `light`. A short script in the `<head>` of `index.html` reads it before anything is drawn.
- No new dependencies, and no backend changes.

**Faint text in light mode**

Three texts in light mode are below the 4.5:1 that the spec asks for. The owner chose to fix them in this change (decision 5 in `intent.md`):

| Text in light mode | Today | After | How |
|---|---|---|---|
| Organization and date on the faded Lost cards | 2.5:1 | 4.6:1 | The cards fade less, so Lost stands out less from the other columns |
| The hint "Type to search" in the pickers | 4.1:1 | 4.7:1 | Hint text takes `--ink-soft`. The hint in the search boxes changes with it. |
| The unselected options of the contact status filter | 4.2:1 | 4.7:1 | A slightly darker text color |

## Files that change

**New files**

| File | What it holds |
|---|---|
| `frontend/src/components/ModeToggle.tsx` | The toggle, and the only code that changes the mode. Exports `ModeToggle` and `MODE_KEY`. It starts from the attribute on `<html>`; a click sets the attribute and saves the choice. |
| `frontend/src/components/ModeToggle.test.tsx` | Its unit tests. |
| `frontend/src/startMode.test.ts` | Runs the script from `index.html` against saved, missing and broken values. |
| `frontend/src/styles/tokens.test.ts` | Checks contrast in both modes, and that no color is set outside `tokens.css`. |
| `e2e/dark-mode.spec.ts` | The end-to-end tests. |
| `docs/changes/dark-mode/*.png` | `dashboard-light`, `dashboard-dark`, `pipeline-light` and `pipeline-dark`. |
| `docs/acceptance/dark/*.png` | Every screen checked in dark mode, with the same file names as the light ones. |

**The app**

| File | Change |
|---|---|
| `frontend/src/styles/tokens.css` | The tokens below, with their dark values and `color-scheme: dark`, which also turns scrollbars, date pickers and dropdown lists dark. |
| `frontend/index.html` | The start-up script, then `tokens.css` and `global.css` as `<link>` stylesheets. |
| `frontend/src/main.tsx` | Drops those two imports. The save confirmations take their colors from tokens, through the `style` of `Toaster`. |
| `frontend/src/components/IconRail.tsx`, `IconRail.module.css` | `ModeToggle` pinned to the bottom of the rail, below the "Sections" nav, sharing the `.item` style. The mark uses `--on-sea-green`. |
| `frontend/src/styles/global.css` | Primary, quiet and danger buttons, and the hint text in fields, use tokens. |
| `Tag`, `ConfirmDelete`, `SlideOver`, `Segmented`, `SearchBox`, `TablePage`, `ChartCard` and `EntityPicker` (`.module.css`, in `components/`) | Fixed colors, and surfaces that need their own dark value, become tokens. |
| `Column`, `Card` and `PipelinePage` (`.module.css`, in `crm/pipeline/`) | The same, plus the strength of the header tint and the fading of Lost cards. |
| `crm/dashboard/Funnel.tsx`, `RevenueLine.tsx`, `WonLostBars.tsx` | The two `#fff` strokes become `var(--surface)`. The colors that Recharts sets itself (axis labels, the hovered month's line, box and dot) become tokens too; found while building. |
| `components/IconRail.test.tsx` | The toggle is there, outside the "Sections" nav. |

**Docs**

- `docs/spec.md`: already lists the light mode fixes. Phase 2 adds two lines under Surfaces, for the lighter step of tooltips, picker lists and save confirmations, and of quiet buttons (see the token table). The rest already describes dark mode.
- `docs/acceptance/report.md` and `docs/STATUS.md`: updated in phase 5.
- `docs/BRAND.md` and the brand skill: no change. The design commit already updated them.

**Tokens**

These exist today and get a dark value:

| Token | Light (as today) | Dark |
|---|---|---|
| `--page` | `#f0f4f5` | `#04232e` |
| `--surface` | `#ffffff` | `#0a3240` |
| `--field` | `#eef3f4` | `#1a3f4c` |
| `--hover` | `#f5f8f9` | `#143a48` |
| `--sea-green-pale` | `#ddf8ef` | `#09494d` |
| `--gridline` | `#e3eaec` | `#214653` |
| `--ink` | Midnight | `#cdd8db` |
| `--ink-soft` | `#4e727d` | `#9bb3ba` |
| `--sea-green-ink` | `#037a58` | `#06d6a0` |
| `--marigold-ink` | `#8a5a00` | `#ffc145` |
| `--raspberry-ink` | `#c21f4a` | `#ff7a93` |
| `--stage-negotiation` | Midnight | `#cdd8db` |
| `--stage-lost` | `#7d959d` | `#6e8790` |

These are new. Their light values are the ones written into the components today, except `--alert`, `--track-ink` and `--lost-opacity`:

| Token | Light | Dark | Used for |
|---|---|---|---|
| `--on-sea-green` | Midnight | Midnight | Text on the primary button, and the mark |
| `--alert` | `#c21f4a` | `#c21f4a` | Behind the "Late" and "Overdue" tags and the Delete button. Replaces `--raspberry`, which nothing else uses. |
| `--on-alert` | `#ffffff` | `#ffffff` | Text on `--alert` |
| `--raised` | `#ffffff` | `#2d505c` | Quiet buttons, the selected segment of a toggle, and "Add deal" on hover |
| `--floating` | `#ffffff` | `#163c49` | Chart tooltips, picker lists and save confirmations |
| `--toast-ink`, `--toast-border` | `#171717`, `#ededed` (Sonner's own) | `#cdd8db`, `#163c49` | Save confirmations |
| `--track` | `rgba(7, 59, 76, 0.07)` | `rgba(205, 216, 219, 0.07)` | The status filter's track on the page |
| `--track-ink` | `#436a76` | `#9bb3ba` | The filter's unselected options |
| `--gap` | `rgba(7, 59, 76, 0.05)` | `rgba(205, 216, 219, 0.06)` | The old place of a dragged card |
| `--on-tint` | `rgba(255, 255, 255, 0.7)` | `rgba(4, 35, 46, 0.45)` | The count and "Add deal" on a column header |
| `--overlay` | `rgba(7, 59, 76, 0.25)` | `rgba(2, 17, 23, 0.6)` | Behind dialogs and the slide-over panel |
| `--shadow-rgb` | `7, 59, 76` | `1, 10, 14` | The color of every shadow, so each keeps its own opacity |
| `--tint-scale` | `1` | `0.6` | Multiplies the strength of each column header's tint |
| `--lost-opacity` | `0.94` (`0.62` today) | `0.85` | The faded Lost cards |
| `--axis-ink` | `#666666` (Recharts' own) | `#9bb3ba` | The labels on the chart axes |
| `--chart-cursor` | `#cccccc` (Recharts' own) | `#4a6a76` | The line or box on the hovered month of a chart |

`--raised` and `--floating` are there because white on white is told apart by its shadow, which hardly shows in dark mode. Without them, a Cancel button would disappear into its dialog, and a tooltip into its chart.

## Order of work

Rules for every phase:

- Write the tests first, and see them fail.
- A phase is done when `npm run check:quick` passes. Phases 4 and 5 need the full `npm run check`.
- The end of each phase is a commit point. The owner commits.

### Phase 1: every color becomes a token, still in light mode

1. Before changing anything, reset the sample data and take light screenshots at 1440x900 as the "before" set: all five sections, a record page of each kind, a deal form with a picker open, the delete dialog, a chart tooltip, a save confirmation and a card being dragged. Keep them in the scratchpad, outside the repo.
2. In `tokens.test.ts`, write the check that no color is set outside `tokens.css`. It fails and lists today's fixed colors.
3. Add the new tokens with their light values, and use them in the files above. Remove `--raspberry`.
4. Take the same screenshots again on the same day, since the sample dates follow today, and compare them pixel by pixel. Only the "Late" and "Overdue" tags, the Delete button and the three faint texts may differ.

**Done when** the color check passes and the comparison shows nothing else.

### Phase 2: the dark values

1. In `tokens.test.ts`, write the contrast checks listed under Proof. The dark ones fail.
2. Add the `:root[data-mode="dark"]` block with the values above and `color-scheme: dark`.
3. Set the attribute by hand in the browser's developer tools and look through every screen. If a value looks wrong, change it in `tokens.css` and in the table above, and keep the checks passing.
4. Update the Surfaces lines in `docs/spec.md`.

**Done when** the contrast checks pass in both modes.

### Phase 3: the toggle and the saved choice

1. Write `ModeToggle.test.tsx`, `startMode.test.ts` and the new check in `IconRail.test.tsx`.
2. Build `ModeToggle`: a `<button type="button">` with a moon and "Dark" in light mode, and a sun and "Light" in dark mode. Its accessible name is "Switch to dark mode" or "Switch to light mode". If the browser refuses to save, the mode still switches for that visit.
3. Put it at the bottom of `IconRail`.
4. Add the start-up script to `index.html`. Only the exact value `dark` turns dark mode on, and an error counts as light.
5. Move `tokens.css` and `global.css` from `main.tsx` to `<link>` tags in `index.html`. In `npm run dev`, Vite otherwise adds them only once the scripts run, and the page is white until then.
6. Run `npm run build --workspace frontend` once, to see that the links also work in a production build.

**Done when** the toggle works on every page, and a reload in dark mode shows no white.

### Phase 4: end-to-end tests

1. Write `e2e/dark-mode.spec.ts` with the tests under Proof.
2. Run `npm run check`.

**Done when** every check passes, with the existing specs unchanged.

### Phase 5: acceptance

1. Go through the app in Chrome through the Playwright MCP server, in both modes: every section, record page, form, dialog, picker, chart tooltip and table view, save confirmation, error message, empty state, and a card dragged by mouse and by keyboard. Look for console errors, text that is hard to read and anything still white.
2. Compare light mode with the "before" set once more. Now the toggle may differ too.
3. Save the dark screenshots in `docs/acceptance/dark/`, retake the light ones that changed, and add a dark mode section to `report.md`.
4. Save the dashboard and the pipeline in both modes in `docs/changes/dark-mode/`.
5. Update `docs/STATUS.md`, then run `npm run check` a last time.

**Done when** the three success criteria in `intent.md` are met. The owner then checks the app.

## Risks

Riskiest first.

1. **Light mode changes by accident.** About 15 stylesheets are edited, and a small shift is easy to miss. *What we do:* phase 1 changes light mode only in the places listed in `intent.md`, and the before and after screenshots are compared pixel by pixel. This is a one-off check: screenshots kept as tests would break daily, because the sample data moves with the date.
2. **A flash of white on opening.** *What we do:* the start-up script and the two `<link>` stylesheets run before the first paint. A small trial project with the same Vite and Chrome showed the dark page while the app's own script was still held back. An end-to-end test does the same on the real app.
3. **Text that passes on a panel but not elsewhere.** Hovered rows, tinted headers, the highlighted picker option and faded cards each have their own background. At today's strength, for example, the New header's tint would leave its text at 4.3:1 in dark mode. *What we do:* the contrast test covers those pairs too, not only text on panels.
4. **Negotiation and Won are close for some color-blind people.** The dark stage colors pass the color-blindness check, but Won beside Negotiation scores 8.2 against a minimum of 8 (the closest pair in light mode scores 13.3). *What we do:* use the spec's colors as they are, always with the stage name (decision 10). Changing either color means running the check again.
5. **Colors that come from a library or the browser.** Sonner's own dark theme is black, which the spec rules out. *What we do:* keep Sonner on one theme and give it our tokens. `color-scheme` covers scrollbars, date pickers and dropdown lists, which only the check by eye in phase 5 can judge.
6. **The storage key is written twice,** in `index.html` and in `ModeToggle.tsx`, because the script must run before any module loads. *What we do:* `startMode.test.ts` runs the script with the `MODE_KEY` that the toggle exports, so a mismatch fails.
7. **Two tabs open at once.** Switching one tab leaves the other as it is until it is reloaded. The spec doesn't ask for more, so this is accepted.

## Proof

`npm run check` passes, with no rule weakened and unit coverage still at 80% or more.

### Unit tests (Vitest)

**`styles/tokens.test.ts`**

- In both modes, these have at least 4.5:1:
  - `--ink` on the page, panel, field, hover, pale Sea Green, raised and floating colors, and on each of the six tinted column headers
  - `--ink-soft` on the page, panel, field, hover, pale Sea Green and floating colors
  - `--sea-green-ink`, `--marigold-ink` and `--raspberry-ink` on the panel and hover colors
  - `--on-sea-green` on Sea Green, `--on-alert` on `--alert`, and `--toast-ink` on `--floating`
- In both modes, the same holds for the three texts listed at the top: the text of a faded Lost card, hint text on a field and on a panel, and the status filter's unselected options.
- In dark mode, every stage color has at least 3:1 on a panel.
- No stylesheet or component outside `tokens.css` sets a color of its own (hex, `rgb`, `hsl` or `white`). `rgba(var(--shadow-rgb), …)` is allowed (with commas: Chrome paints the newer `rgb(… / …)` syntax one or two levels differently).

**`components/ModeToggle.test.tsx`**

- In light mode it shows "Dark" and is named "Switch to dark mode".
- A click turns dark mode on, saves `dark` and changes the label to "Light". A second click goes back and saves `light`.
- It shows "Light" from the start when the page opened in dark mode.
- It still switches when saving throws an error.

**`startMode.test.ts`**

- A saved `dark`, under `MODE_KEY`, sets the attribute before the app runs.
- Nothing saved, `light` or an unknown value leaves light mode.
- An error from `localStorage` leaves light mode and isn't thrown.

**`components/IconRail.test.tsx`**

- The toggle is on the rail, outside the "Sections" nav.

### End-to-end tests (Playwright), in `e2e/dark-mode.spec.ts`

Every test also fails on any console error, through the existing fixture.

1. **The toggle works and is remembered.** Switch to dark, and the page background is `rgb(4, 35, 46)`. Reload, and it is still dark. Switch back, reload, and it is light. This is success criterion 2.
2. **It is on every page.** In dark mode, open the five sections, a record of each kind and a "Page not found" page. Each one is dark and has the toggle.
3. **Light is the default.** With the device set to dark and nothing saved, the app opens in light mode.
4. **No flash.** With dark saved and `main.tsx` held back, the background is already dark.
5. **Everything follows the mode.** In dark mode, the panels, the slide-over panel and the delete dialog are `rgb(10, 50, 64)`. A chart tooltip, a picker list and a save confirmation are `rgb(22, 60, 73)`.
6. **The darker Raspberry.** The "Late" tag, the "Overdue" tag and the dialog's Delete button are `rgb(194, 31, 74)` in both modes.
7. **The choice outlives the data.** Dark mode is still on after `npm run seed` and a reload.

The existing specs run unchanged in light mode, which shows that nothing else broke.

### By hand

- The pixel comparison of light mode, before and after (phases 1 and 5).
- The walk-through in both modes, with screenshots and `report.md` in `docs/acceptance/`.
- The dashboard and the pipeline in both modes in `docs/changes/dark-mode/`. This is success criterion 3.
