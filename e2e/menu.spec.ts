import { expect, resetData, TEAMMATES, test } from "./fixtures";
import { chooseTheme, menu, menuButton, row, signIn, signOut } from "./helpers";

test.beforeAll(() => resetData());

const { maya, tom } = TEAMMATES;

test("the menu shows who is signed in, and closes with Escape or a click elsewhere", async ({ page }) => {
  await page.goto("/deals");
  await expect(menuButton(page)).toHaveText("M");

  await menuButton(page).click();
  await expect(menu(page).getByText(maya.email)).toBeVisible();
  await expect(menu(page).getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(menu(page)).toHaveCount(0);

  await menuButton(page).click();
  await page.getByRole("heading", { level: 1, name: "Deals" }).click();
  await expect(menu(page)).toHaveCount(0);
});

test("the keyboard opens the menu and reaches everything in it", async ({ page }) => {
  await page.goto("/");
  await menuButton(page).focus();
  await page.keyboard.press("Enter");

  await expect(menu(page).getByRole("button", { name: "Light" })).toBeFocused();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(menu(page).getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(menu(page).getByRole("button", { name: "Sign out" })).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(page.getByRole("heading", { name: "Sign in to Accountable" })).toBeVisible();
});

test("signing out keeps the theme, and someone else can sign in", async ({ page }) => {
  await page.goto("/contacts?q=Priya");
  await expect(row(page, "Priya Raman")).toBeVisible();
  await chooseTheme(page, "Dark");

  await signOut(page);

  await expect(page.getByRole("heading", { name: "Sign in to Accountable" })).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await expect(menuButton(page)).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");
  await page.reload();
  await expect(page.getByRole("heading", { name: "Sign in to Accountable" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "dark");

  await signIn(page, tom.email);
  await expect(menuButton(page)).toHaveText("T");
  await menuButton(page).click();
  await expect(menu(page).getByText(tom.email)).toBeVisible();
  await expect(menu(page).getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
});
