import { expect, test } from "vitest";
import { page, stubServer } from "../../test/app";
import { searchOrganizations } from "./search";

test("finds organizations by what was typed, as a picker's id and name", async () => {
  const calls = stubServer({
    "GET /organizations": page([
      {
        id: 1,
        name: "Atlas Dental Group",
        website: null,
        industry: "Healthcare",
        notes: null,
        contact_count: 3,
        open_deal_count: 2,
        open_value_cents: 4_850_000,
      },
    ]),
  });

  expect(await searchOrganizations("atl")).toEqual([{ id: 1, name: "Atlas Dental Group" }]);
  expect(calls[0].search.get("q")).toBe("atl");
});
