import type { Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";

test.beforeAll(() => resetData());

const box = (page: Page) => page.getByRole("combobox", { name: "Find an organization, contact or deal" });
const list = (page: Page) => page.getByRole("listbox", { name: "Search results" });
const result = (page: Page, group: string, name: RegExp) =>
  list(page).getByRole("group", { name: group }).getByRole("option", { name });

for (const [group, texts, name, path] of [
  ["Organizations", ["harbor log", "HARBOR LOG"], "Harbor Logistics", /\/organizations\/\d+$/],
  ["Contacts", ["riya ram", "RIYA RAM"], "Priya Raman", /\/contacts\/\d+$/],
  ["Deals", ["house renew", "House Renew"], "Warehouse renewal", /\/deals\/\d+$/],
] as const) {
  test(`${group.toLowerCase()} are found by part of a name in any case, with the mouse`, async ({ page }) => {
    await page.goto("/");
    for (const text of texts) {
      await box(page).fill(text);
      await expect(result(page, group, new RegExp(name))).toBeVisible();
    }
    await result(page, group, new RegExp(name)).click();

    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(box(page)).toHaveValue("");
    await expect(list(page).getByRole("option")).toHaveCount(0);
  });
}

test("the keyboard chooses a result, and Escape closes the list", async ({ page }) => {
  await page.goto("/pipeline");
  await box(page).click();
  await page.keyboard.type("priya");
  await expect(result(page, "Contacts", /Priya Raman/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list(page).getByRole("option")).toHaveCount(0);

  await box(page).fill("priya raman");
  await expect(list(page).getByRole("option")).toHaveCount(1);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");

  await expect(page.getByRole("heading", { level: 1, name: "Priya Raman" })).toBeVisible();
});

test("the arrows keep the chosen result in sight in a long list", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");
  await box(page).fill("a");
  const options = list(page).getByRole("option");
  await expect(options.nth(14)).toBeAttached();

  await page.keyboard.press("ArrowUp");
  await expect(options.last()).toHaveAttribute("aria-selected", "true");
  await expect(options.last()).toBeInViewport({ ratio: 1 });

  await page.keyboard.press("ArrowDown");
  await expect(options.first()).toBeInViewport({ ratio: 1 });
});

test("the box is on every page, and says when nothing is found", async ({ page }) => {
  for (const path of ["/", "/pipeline", "/deals", "/deals/1", "/contacts", "/organizations", "/nowhere"]) {
    await page.goto(path);
    await expect(box(page)).toBeVisible();
  }
  await box(page).fill("no such thing");
  await expect(page.getByText("Nothing found for no such thing")).toBeVisible();
});
