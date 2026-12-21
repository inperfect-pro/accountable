import { afterEach, expect, test, vi } from "vitest";
import { page, stubServer } from "../../test/app";
import { searchRecords } from "./search";

afterEach(() => {
  vi.unstubAllGlobals();
});

test("finds contacts and deals for one picker, contacts first", async () => {
  const calls = stubServer({
    "GET /contacts": page([{ id: 7, name: "Nora Quinn", organization_id: 1, organization_name: "Atlas Dental Group" }]),
    "GET /deals": page([{ id: 3, name: "Renewal" }]),
  });

  const results = await searchRecords("re");

  expect(results).toEqual([
    { id: "contact-7", name: "Nora Quinn", hint: "Contact", record: { kind: "contact", id: 7, name: "Nora Quinn" } },
    { id: "deal-3", name: "Renewal", hint: "Deal", record: { kind: "deal", id: 3, name: "Renewal" } },
  ]);
  const contacts = calls.find((call) => call.path === "/contacts")!;
  const deals = calls.find((call) => call.path === "/deals")!;
  expect(Object.fromEntries(contacts.search)).toEqual({ q: "re", page_size: "10" });
  expect(Object.fromEntries(deals.search)).toEqual({ q: "re", page_size: "10", sort: "name" });
});

test("finds nothing when neither has a match", async () => {
  stubServer({ "GET /contacts": page([]), "GET /deals": page([]) });

  await expect(searchRecords("zzz")).resolves.toEqual([]);
});
