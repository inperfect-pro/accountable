import { expect, SIGNED_OUT, TEAMMATES, test } from "./fixtures";
import { openSection, signIn } from "./helpers";
import { API_PORT } from "./settings";

// The app as `npm start` and the live address serve it: the built frontend, from the backend, under
// its security headers. A script or style that they block is a console error, which fails the test.
test.use({ storageState: SIGNED_OUT, baseURL: `http://localhost:${API_PORT}` });

test("the built app works under its security headers, also after a refresh on a record's page", async ({ page }) => {
  const response = await page.goto("/deals");
  expect(response!.headers()["content-security-policy"]).toContain("default-src 'self'");
  await signIn(page, TEAMMATES.maya.email);

  await page.getByRole("row").nth(1).getByRole("link").first().click();
  await expect(page).toHaveURL(/\/deals\/\d+$/);
  const name = await page.getByRole("heading", { level: 1 }).textContent();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: name! })).toBeVisible();

  for (const section of ["Pipeline", "Contacts", "Organizations", "Dashboard"]) {
    await openSection(page, section);
    await expect(page.getByRole("heading", { level: 1, name: section })).toBeVisible();
  }
  await page.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("dialog", { name: "Log activity" })).toBeVisible();
});

test("an address that matches no page asks to sign in, then says so, also with a dot in it", async ({ page }) => {
  await page.goto("/report.pdf");
  await signIn(page, TEAMMATES.maya.email);

  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page).toHaveURL("/report.pdf");
});
