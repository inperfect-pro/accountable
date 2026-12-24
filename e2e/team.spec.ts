import { expect, resetData, TEAMMATES, test } from "./fixtures";
import { row, save } from "./helpers";

test.beforeEach(() => resetData());

test("each teammate's records show who added them, to both", async ({ page, tomsPage }) => {
  for (const [person, name, email] of [
    [page, "Maya's Bakery", TEAMMATES.maya.email],
    [tomsPage, "Tom's Garage", TEAMMATES.tom.email],
  ] as const) {
    await person.goto("/organizations");
    await person.getByRole("button", { name: "New organization" }).click();
    await person.getByLabel("Name").fill(name);
    await save(person);

    for (const reader of [page, tomsPage]) {
      await reader.goto(`/organizations?q=${encodeURIComponent(name)}`);
      await row(reader, name).getByRole("link", { name }).click();
      await expect(reader.getByRole("region", { name: "Details" })).toContainText(`Added by ${email}`);
    }
  }
});

test("the second of two edits is refused, keeps what was typed, and can load the first", async ({
  page,
  tomsPage,
  expectedErrors,
}) => {
  expectedErrors.push(/status of 409/);
  for (const person of [page, tomsPage]) {
    await person.goto("/contacts?q=Priya");
    await row(person, "Priya Raman").getByRole("link", { name: "Priya Raman" }).click();
    await person.getByRole("button", { name: "Edit", exact: true }).click();
  }

  await tomsPage.getByLabel("Job title").fill("Chief of Staff");
  await save(tomsPage);
  await page.getByLabel("Job title").fill("Head of Operations");
  await page.getByRole("button", { name: "Save" }).click();

  const form = page.getByRole("dialog");
  await expect(form.getByRole("alert")).toContainText("This record has changed");
  await expect(form.getByLabel("Job title")).toHaveValue("Head of Operations");

  await form.getByRole("button", { name: "Load the latest version" }).click();
  await expect(form.getByLabel("Job title")).toHaveValue("Chief of Staff");
  await form.getByLabel("Job title").fill("Head of Operations");
  await save(page);
  await expect(page.getByText(/Head of Operations/).first()).toBeVisible();
});
