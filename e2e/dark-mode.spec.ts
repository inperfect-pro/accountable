import type { Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";
import { chooseTheme, menuButton, openSection, row, save } from "./helpers";

test.beforeEach(() => resetData());

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const DARK_PANEL = "rgb(10, 50, 64)";
const DARK_FLOATING = "rgb(22, 60, 73)";
const ALERT = "rgb(194, 31, 74)";

const expectPage = (page: Page, color: string) =>
  expect(page.locator("body"), page.url()).toHaveCSS("background-color", color);

/** Opens a record from its section's table. */
async function openRecord(page: Page, section: string, name: string) {
  await page.goto(`/${section}?q=${encodeURIComponent(name)}`);
  await row(page, name).getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

test("the menu switches the theme, and the choice is kept after a reload", async ({ page }) => {
  await page.goto("/");
  await expectPage(page, LIGHT_PAGE);

  for (const [theme, color] of [
    ["Dark", DARK_PAGE],
    ["Light", LIGHT_PAGE],
  ] as const) {
    await chooseTheme(page, theme);
    await expectPage(page, color);
    await page.reload();
    await expect(menuButton(page)).toBeVisible();
    await expectPage(page, color);
  }
});

test("every page is dark and has the menu", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  const expectDark = async () => {
    await expectPage(page, DARK_PAGE);
    await expect(menuButton(page), page.url()).toBeInViewport({ ratio: 1 });
  };

  for (const name of ["Pipeline", "Deals", "Contacts", "Organizations", "Dashboard"]) {
    await openSection(page, name);
    await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
    await expectDark();
  }
  for (const [section, name] of [
    ["organizations", "Harbor Logistics"],
    ["contacts", "Priya Raman"],
    ["deals", "Renewal 2027"],
  ]) {
    await openRecord(page, section, name);
    await expectDark();
  }
  await page.goto("/nowhere");
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expectDark();
});

test.describe("on a device set to dark", () => {
  test.use({ colorScheme: "dark" });

  test("the app still opens in light mode until dark mode is chosen", async ({ page }) => {
    await page.goto("/");
    await expect(menuButton(page)).toBeVisible();
    await expectPage(page, LIGHT_PAGE);
  });

  test("System follows the device, at once when it changes and after a reload", async ({ page }) => {
    await page.goto("/");
    await chooseTheme(page, "System");
    await expectPage(page, DARK_PAGE);

    await page.emulateMedia({ colorScheme: "light" });
    await expectPage(page, LIGHT_PAGE);
    await page.reload();
    await expect(menuButton(page)).toBeVisible();
    await expectPage(page, LIGHT_PAGE);

    await page.emulateMedia({ colorScheme: "dark" });
    await expectPage(page, DARK_PAGE);
  });
});

test("a page opens straight in dark mode, before the app itself has loaded", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");

  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/src/main.tsx*", async (route) => {
    await held;
    await route.continue();
  });
  await page.reload({ waitUntil: "commit" });

  await expect(page.locator("#root")).toBeAttached();
  await expectPage(page, DARK_PAGE);
  await expect(page.locator("#root")).toBeEmpty();

  release();
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  await expectPage(page, DARK_PAGE);
});

test("panels, charts, dialogs, pickers and messages follow the mode", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");

  const revenue = page.getByRole("region", { name: "Revenue won", exact: true });
  await expect(revenue).toHaveCSS("background-color", DARK_PANEL);
  await expect(revenue.locator("text").filter({ hasText: "Jan" })).toHaveCSS("fill", "rgb(155, 179, 186)");
  await revenue.locator(".recharts-area-curve").hover({ force: true });
  await expect(revenue.getByRole("tooltip")).toHaveCSS("background-color", DARK_FLOATING);

  await openSection(page, "Organizations");
  await page.getByRole("button", { name: "Delete Harbor Logistics" }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("background-color", DARK_PANEL);
  await page.getByRole("button", { name: "Cancel" }).click();

  await openSection(page, "Deals");
  await page.getByRole("button", { name: "New deal" }).click();
  await expect(page.getByRole("dialog")).toHaveCSS("background-color", DARK_PANEL);
  await page.getByLabel("Name").fill("Night shift rota");
  await page.getByLabel("Value ($)").fill("9000");
  await page.getByLabel("Close date").fill("2030-01-15");
  await page.getByRole("combobox", { name: "Organization" }).fill("Harbor");
  await expect(page.getByRole("listbox")).toHaveCSS("background-color", DARK_FLOATING);
  await page.getByRole("option", { name: "Harbor Logistics" }).click();
  await save(page);
  const message = page.getByRole("listitem").filter({ hasText: "Deal saved" });
  await expect(message).toHaveCSS("background-color", DARK_FLOATING);
});

test("the Late and Overdue tags and the Delete button are the darker Raspberry in both modes", async ({ page }) => {
  await openRecord(page, "contacts", "Priya Raman");

  for (const theme of ["Light", "Dark"] as const) {
    await chooseTheme(page, theme);
    for (const tag of ["Late", "Overdue"]) {
      await expect(page.getByText(tag, { exact: true })).toHaveCSS("background-color", ALERT);
    }
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Delete" })).toHaveCSS("background-color", ALERT);
    await dialog.getByRole("button", { name: "Cancel" }).click();
  }
});

test("the choice outlives the data: resetting the sample data keeps dark mode", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");

  resetData();
  await page.reload();

  await expect(menuButton(page)).toBeVisible();
  await expectPage(page, DARK_PAGE);
});
