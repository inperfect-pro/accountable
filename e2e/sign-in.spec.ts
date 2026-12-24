import type { Page } from "@playwright/test";
import { expect, resetData, SIGNED_OUT, TEAMMATES, test } from "./fixtures";
import { row, signIn } from "./helpers";
import { OWN_APP, OWN_DATABASE_URL, start, stop } from "./server";

const { maya } = TEAMMATES;
const signInScreen = (page: Page) => page.getByRole("heading", { name: "Sign in to Accountable" });

test.describe("signed out", () => {
  test.use({ storageState: SIGNED_OUT });

  test("every address shows only the sign-in screen, and asks the API for nothing", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/api/")) asked.push(request.url());
    });

    for (const path of ["/", "/pipeline", "/deals/1", "/contacts", "/organizations/1", "/nowhere"]) {
      await page.goto(path);
      await expect(signInScreen(page)).toBeVisible();
      await expect(page.getByRole("navigation")).toHaveCount(0);
    }
    expect(asked).toEqual([]);
  });

  test("signing in opens the page that was asked for, and a refresh stays signed in", async ({ page }) => {
    await page.goto("/contacts?q=Priya");
    await signIn(page, maya.email);

    await expect(row(page, "Priya Raman")).toBeVisible();
    await expect(page).toHaveURL("/contacts?q=Priya");

    await page.reload();
    await expect(row(page, "Priya Raman")).toBeVisible();
  });

  test("a sample teammate is one click away", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: maya.email }).click();
    await page.getByRole("button", { name: "Sign in" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  });

  test("a wrong password says so and keeps the email", async ({ page, expectedErrors }) => {
    expectedErrors.push(/status of 400/);
    await page.goto("/");
    await signIn(page, maya.email, "not this one");

    await expect(page.getByRole("alert")).toHaveText("That email and password don't match. Try again.");
    await expect(page.getByLabel("Email")).toHaveValue(maya.email);
    await expect(signInScreen(page)).toBeVisible();
  });
});

test("a session that has ended asks to sign in again, then goes back to the same page", async ({
  page,
  expectedErrors,
}) => {
  expectedErrors.push(/status of 40[01]/);
  await page.goto("/contacts?q=Priya");
  await expect(row(page, "Priya Raman")).toBeVisible();

  // The server no longer knows the session: it refuses the token, and a new one too.
  await page.route("**/api/**", (route) => route.fulfill({ status: 401, json: { errors: { form: "" } } }));
  await page.route("**/auth/v1/token?grant_type=refresh_token", (route) =>
    route.fulfill({ status: 400, json: { code: "refresh_token_not_found", message: "Not found" } }),
  );
  await page.getByRole("button", { name: "New contact" }).first().click();
  await page.getByLabel("Name").fill("Nora Quinn");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("alert")).toHaveText("You've been signed out. Sign in again.");
  await page.unrouteAll();
  await signIn(page, maya.email);
  await expect(row(page, "Priya Raman")).toBeVisible();
  await expect(page).toHaveURL("/contacts?q=Priya");
});

test("signing out in one tab signs out the others", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
  const other = await context.newPage();
  await other.goto("/deals");
  await expect(other.getByRole("heading", { level: 1, name: "Deals" })).toBeVisible();

  // There is no button for it yet, so call the code behind it.
  await other.evaluate(async () => {
    const module = "/src/auth/session.ts";
    await (await import(/* @vite-ignore */ module)).signOut();
  });

  await expect(signInScreen(other)).toBeVisible();
  await expect(signInScreen(page)).toBeVisible();
});

test.describe("with an app of its own", () => {
  test.use({ storageState: SIGNED_OUT });
  test.beforeAll(() => resetData({ databaseUrl: OWN_DATABASE_URL }));
  test.afterEach(({ request }) => stop(request));

  test("a restart of the backend keeps the person signed in", async ({ page, request, expectedErrors }) => {
    // The page may still be loading its fonts when the server stops.
    expectedErrors.push(/ERR_CONNECTION_REFUSED/);
    await start(request);
    await page.goto(`${OWN_APP}/organizations`);
    await signIn(page, maya.email);
    await expect(page.getByRole("heading", { level: 1, name: "Organizations" })).toBeVisible();

    await stop(request);
    await start(request);
    await page.reload();

    await expect(page.getByRole("row").nth(1)).toBeVisible();
    await expect(signInScreen(page)).toHaveCount(0);
  });
});
