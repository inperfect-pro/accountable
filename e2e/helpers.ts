import type { Page } from "@playwright/test";

export async function openSection(page: Page, name: string) {
  await page.getByRole("navigation").getByRole("link", { name }).click();
}

/** The table row of the record with this name. */
export function row(page: Page, name: string) {
  return page.getByRole("row").filter({ has: page.getByRole("link", { name, exact: true }) });
}

/** Types in a searchable picker and chooses from its list. */
export async function pick(page: Page, label: string, text: string, option: RegExp) {
  await page.getByRole("combobox", { name: label }).fill(text);
  await page.getByRole("option", { name: option }).click();
}

export async function save(page: Page) {
  await page.getByRole("button", { name: "Save" }).click();
  // The panel closes once the change is saved.
  await page.getByRole("dialog").waitFor({ state: "hidden" });
}

export async function signIn(page: Page, email: string, password = "sample teammate") {
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

/** The round button at the top right, and what it opens. */
export const menuButton = (page: Page) => page.getByRole("button", { name: /^Menu for / });
export const menu = (page: Page) => page.getByRole("dialog", { name: /@/ });

export async function chooseTheme(page: Page, theme: "Light" | "Dark" | "System") {
  await menuButton(page).click();
  await menu(page).getByRole("button", { name: theme }).click();
  await page.keyboard.press("Escape");
  await menu(page).waitFor({ state: "hidden" });
}

export async function signOut(page: Page) {
  await menuButton(page).click();
  await menu(page).getByRole("button", { name: "Sign out" }).click();
}
