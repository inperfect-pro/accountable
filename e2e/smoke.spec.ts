import { expect, test } from "./fixtures";
import { openSection } from "./helpers";

const sections = [
  ["Pipeline", "/pipeline"],
  ["Deals", "/deals"],
  ["Contacts", "/contacts"],
  ["Organizations", "/organizations"],
  ["Dashboard", "/"],
] as const;

test("the app opens on the dashboard and each section has its own URL", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  // A new database has the sample data.
  await expect(page.getByRole("region", { name: "Open pipeline", exact: true })).toContainText("18 open deals");

  for (const [name, path] of sections) {
    await openSection(page, name);
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
  }
});

test("refresh and the back button keep the section", async ({ page }) => {
  await page.goto("/");
  await openSection(page, "Deals");
  await openSection(page, "Contacts");

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL("/deals");
  await expect(page.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();
});

test("a record URL with an id no record can have shows Page not found, with no errors", async ({ page }) => {
  const asked: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.startsWith("/api/")) asked.push(request.url());
  });

  for (const path of ["/deals/abc", "/contacts/0", "/organizations/1.5"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  }
  // Nothing was asked of the server, so nothing came back as an error.
  expect(asked).toEqual([]);
});
