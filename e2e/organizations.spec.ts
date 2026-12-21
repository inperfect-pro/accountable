import { expect, resetData, test } from "./fixtures";
import { row, save } from "./helpers";

test.beforeEach(() => resetData());

test("add, find, edit and delete an organization, and every change survives a refresh", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "New organization" }).click();
  await page.getByLabel("Name").fill("Zenith Labs");
  await page.getByLabel("Industry").fill("Biotech");
  await save(page);
  await expect(page.getByText("Organization saved")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search organizations" }).fill("zenith");
  await expect(page).toHaveURL(/q=zenith/);
  await expect(page.getByRole("row")).toHaveCount(2); // the headings and one match
  await page.reload();
  await expect(row(page, "Zenith Labs")).toContainText("Biotech");

  await page.getByRole("button", { name: "Edit Zenith Labs" }).click();
  await page.getByLabel("Industry").fill("Research");
  await save(page);
  await page.reload();
  await expect(row(page, "Zenith Labs")).toContainText("Research");

  await page.getByRole("button", { name: "Delete Zenith Labs" }).click();
  await expect(page.getByRole("dialog")).toContainText("It has no contacts or deals.");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No organizations match your search.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("No organizations match your search.")).toBeVisible();
});

test("sorting by a column is kept through a refresh", async ({ page }) => {
  await page.goto("/organizations");
  await expect(row(page, "Harbor Logistics")).toBeVisible();
  const contactCounts = () => page.locator("tbody tr td:nth-child(4)").allTextContents();

  await page.getByRole("button", { name: "Contacts", exact: true }).click();
  await expect(page.locator("th[aria-sort=ascending]")).toHaveText("Contacts");
  await expect
    .poll(async () => (await contactCounts()).map(Number))
    .toEqual((await contactCounts()).map(Number).sort((a, b) => a - b));

  await page.getByRole("button", { name: "Contacts", exact: true }).click();
  await page.reload();
  await expect(page.locator("th[aria-sort=descending]")).toHaveText("Contacts");
  const counts = (await contactCounts()).map(Number);
  expect(counts).toEqual([...counts].sort((a, b) => b - a));
  expect(counts[0]).toBeGreaterThan(counts.at(-1)!);
});

test("deleting states the counts and keeps the linked records", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Delete Harbor Logistics" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Its 2 contacts and 3 deals will be kept without an organization.",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(row(page, "Harbor Logistics")).toBeHidden();

  await page.goto("/contacts?q=Priya");
  await expect(row(page, "Priya Raman")).toBeVisible();
  await expect(row(page, "Priya Raman")).not.toContainText("Harbor Logistics");

  await page.goto("/deals?q=Warehouse+renewal");
  await expect(row(page, "Warehouse renewal")).toBeVisible();
  await expect(row(page, "Warehouse renewal")).not.toContainText("Harbor Logistics");
});

test("the organization page shows its contacts, deals and timeline", async ({ page }) => {
  await page.goto("/organizations?q=Harbor");
  await row(page, "Harbor Logistics").getByRole("cell").nth(1).click(); // anywhere on the row opens it

  await expect(page.getByRole("heading", { level: 1, name: "Harbor Logistics" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Contacts" }).getByRole("link", { name: "Priya Raman" })).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Deals" }).getByRole("link", { name: "Warehouse renewal" }),
  ).toBeVisible();
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText("Call back about renewal terms");

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL("/organizations");
});
