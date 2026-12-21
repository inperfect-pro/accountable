# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle, the darker Raspberry behind white text (decision 4) and three faint texts made readable (decision 5).
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

Settled with the owner on Dec 21, 2026.

1. **Panels in dark mode.** The page is `#04232E`. Panels and cards are a dark surface a step lighter than the page (around `#0A3240`), so they stand out from it the way white panels do in light mode. They are not black. BRAND.md and the brand skill are updated to match.
2. **Where the toggle sits.** At the bottom of the icon rail: a moon or sun icon with a short label under it ("Dark" or "Light"), styled like the nav items.
3. **Stage colors in dark mode.** Negotiation uses Sea Mist `#CDD8DB` in place of Midnight. Lost moves to a mid grey that stays distinct from it. The dark-mode stage colors pass the same color-blindness check as decision 9 in spec.md.
4. **White text on Raspberry.** White text on Raspberry `#EF476F` is only 3.6:1, below the 4.5:1 that small text needs, in light mode too. The "Late" and "Overdue" tags and the Delete button in the confirmation dialog move to the darker Raspberry `#C21F4A` (5.9:1) in both modes.
5. **Faint text in light mode.** Three texts in light mode are below 4.5:1 today: the faded Lost cards on the pipeline (2.5:1), the hint text in the pickers (4.1:1) and the unselected options of the contact status filter (4.2:1). They are made readable in light mode too, as part of this change.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
