# Pipeline

The board of deals by stage. The rules for a deal's stage, probability and close date are in `docs/specs/deals.md`.

## Decisions

- **6. A crowded pipeline.** Every card is rendered, with light markup, in plain (not virtual) columns. With the large data set a drag starts in about 0.2s. If that changes, the drag-and-drop library's virtual-list mode is the fallback.

## The board

- Six columns in stage order. Above the board: the count, total value and expected revenue of all open deals. Each open column's header shows its stage, count, total value and expected revenue. The Won and Lost headers show count and value, labelled "Last 30 days".
- A card shows the deal name, organization, value and close date. A late card shows a "Late" tag and its close date in the alert color.
- Dragging a card to another column changes its stage and probability, logs the stage change and saves its position. Dragging within a column saves the new position. A card stays exactly where it is dropped, also after a refresh. All totals change the moment a card is dropped.
- If saving a move fails, only that card goes back and a message says so. If the deal or the cards around the drop have changed since the board was loaded, the move is refused and the message asks for a refresh (decision 18 in `docs/specs/records.md`). That is also what happens when a teammate has just moved the same cards: two moves at the same moment take turns, and the second is checked against the board as the first left it. The cards above and below the drop must still be next to each other, or still at the top or bottom of the column, so two cards never end up in one place. A card that a teammate has only moved within its column can still be moved: its version is the same, and the last drop counts.
- Each column has "Add deal", which opens the deal form with that stage set.
- Won and Lost show only deals whose close date is in the last 30 days, up to today. Older closed deals are still in the Deals table.
- Clicking a card opens the deal.
- Cards can also be moved with the keyboard.

## Layout

Set by the chosen mockup (see `docs/specs/look.md`):

- total value and expected revenue as two figures in the header, next to "New deal"
- each column starts with a header panel tinted with its stage color: stage dot and name, count, total value, expected revenue (or "Last 30 days" for Won and Lost), and an "Add deal" button
- cards show the deal name, organization, value, a probability pill (open stages only), and the close date with a calendar icon and a "Late" tag
- while a card is dragged, it lifts and tilts slightly, its old place shows as a faint gap and the place it will land as a pale Sea Green slot

## Card position

- **Card position:** a number within its stage. A card dropped between two others takes the midpoint of their positions. When the gap gets too small, that column is renumbered. One request sets stage and position together.

## API

| Endpoint | Purpose |
|---|---|
| `GET /pipeline` | Open deals, plus Won and Lost from the last 30 days, grouped by stage and in position order. The browser works out the totals from the cards, so they change the moment a card drops. |
| `POST /deals/{id}/move` | Takes `{stage, before_id, after_id, version}`. Sets stage, probability and position, and logs the stage change. Refused if the deal has a newer version, or if the neighbours are no longer next to each other on the board. A null neighbour means the top or the bottom of the column. |
