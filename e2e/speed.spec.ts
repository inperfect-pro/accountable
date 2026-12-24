import type { Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";

// Criterion 9: with several thousand records every screen still opens in under a second.
// The spec sets that "on a typical laptop"; a shared CI runner is 2-3x slower, so it gets twice the time.
const BUDGET = process.env.CI ? 2000 : 1000;

test.describe.configure({ mode: "serial" });
test.beforeAll(() => resetData({ large: true }));
test.afterAll(() => resetData());

async function timed(label: string, action: () => Promise<unknown>, shown: () => Promise<unknown>) {
  const start = Date.now();
  await action();
  await shown();
  const taken = Date.now() - start;
  console.log(`${label}: ${taken} ms`);
  expect.soft(taken, label).toBeLessThan(BUDGET);
}

const firstRow = (page: Page) => page.locator("tbody tr").first().waitFor();

test("every screen shows its data in under a second", async ({ page }) => {
  const screens: [string, string, () => Promise<unknown>][] = [
    ["Dashboard", "/", () => page.getByRole("checkbox").first().waitFor()],
    ["Pipeline", "/pipeline", () => page.locator("article").nth(800).waitFor()],
    ["Deals", "/deals", () => firstRow(page)],
    ["Contacts", "/contacts", () => firstRow(page)],
    ["Organizations", "/organizations", () => firstRow(page)],
    ["Organization page", "/organizations/1", () => page.getByRole("list", { name: "Timeline" }).waitFor()],
    ["Contact page", "/contacts/1", () => page.getByRole("region", { name: "Details" }).waitFor()],
    ["Deal page", "/deals/1", () => page.getByRole("region", { name: "Details" }).waitFor()],
  ];
  for (const [name, path, shown] of screens) await timed(name, () => page.goto(path), shown);
});

test("search and sorting answer in under a second", async ({ page }) => {
  await page.goto("/contacts");
  await firstRow(page);

  await timed(
    "Search 5,000 contacts",
    () => page.getByRole("searchbox").fill("Priya"),
    () => expect(page.getByText(/of \d{2,3}$/)).toBeVisible(),
  );
  await timed(
    "Search every record from the top bar",
    () => page.getByRole("combobox", { name: "Find an organization" }).fill("Priya"),
    () => page.getByRole("option").first().waitFor(),
  );
  await page.keyboard.press("Escape"); // the list covers the table
  await timed(
    "Sort contacts by organization",
    () => page.getByRole("button", { name: "Organization", exact: true }).click(),
    () => expect(page.locator("th[aria-sort]")).toHaveText("Organization"),
  );

  await page.goto("/organizations");
  await firstRow(page);
  await timed(
    "Sort organizations by open value",
    () => page.getByRole("button", { name: "Open value" }).click(),
    () => expect(page.locator("th[aria-sort]")).toHaveText("Open value"),
  );
});

test("a card can be dragged on a crowded board", async ({ page }) => {
  await page.goto("/pipeline");
  const cards = (stage: string) => page.getByRole("region", { name: stage, exact: true }).locator("article");
  await cards("Negotiation").nth(190).waitFor();
  const name = await cards("New").nth(0).locator("h3").innerText();
  const from = (await cards("New").nth(0).boundingBox())!;
  const to = (await cards("Qualified").nth(1).boundingBox())!;

  // The drag has to complete. Its time is printed for the record and includes a deliberate pause.
  const start = Date.now();
  await page.mouse.move(from.x + 40, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + 40, from.y + 35, { steps: 3 });
  await page.mouse.move(to.x + 40, to.y + 30, { steps: 10 });
  await page.waitForTimeout(250); // the cards make room
  await page.mouse.up();
  await expect(
    cards("Qualified")
      .locator("h3")
      .filter({ hasText: new RegExp(`^${name}$`) }),
  ).toBeVisible();
  console.log(`Drag on a crowded column: ${Date.now() - start} ms`);
});
