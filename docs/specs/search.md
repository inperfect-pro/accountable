# Search

The search box in the top bar, which finds any record by its name. Each table also has a search box of its own, which filters that table by more than the name (see `docs/specs/records.md`).

## Decisions

- **19. Case never matters in a search.** "harbor", "Harbor" and "HARBOR" find the same records, and so do "łukasz" and "Łukasz". Accents do matter: "lukasz" doesn't find "Łukasz". A name is always found as it is written, whatever its letters, such as "İpek". This holds for the top bar, the tables and the pickers. `%` and `_` stand for themselves.

## The search box

- It is in the top bar on every page, with the hint "Find an organization, contact or deal".
- Results show as you type, a quarter of a second after the last letter, in a list under the box, in three groups: Organizations, Contacts and Deals. A group without results is left out.
- A record is found when its name contains the text, ignoring spaces before and after it. Names that start with the text come first, then the others, each in alphabetical order.
- A contact shows its organization beside its name, and a deal its organization and stage, so that two records with the same name can be told apart.
- Each group shows at most 5 records. When more match, the group says so: "First 5 of 12. Keep typing to narrow it down."
- Choosing a result opens its page, closes the list and empties the box. The up and down arrows move through the results, Enter opens the chosen one and Escape closes the list. Leaving the box also closes the list, and opens nothing.
- When nothing matches, the list says "Nothing found for" and the text. When the search fails, it says "Search didn't work. Try again."

## API

| Endpoint | Purpose |
|---|---|
| `GET /search?q=` | The first 5 organizations, contacts and deals whose name contains `q`, and how many match of each. An empty `q` finds nothing. Each group is `{items, total}`, and each item has `id`, `name`, `organization_name` and `stage`, with null for what that kind of record doesn't have. |
