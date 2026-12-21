import { expect, resetData, test } from "./fixtures";
import { pick, row, save } from "./helpers";

test.beforeEach(() => resetData());

test("add a lead, filter by status, change the status", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "New contact" }).click();
  await page.getByLabel("Name").fill("Quentin Moss");
  await pick(page, "Organization", "Lumen", /Lumen Energy/);
  await page.getByLabel("Email").fill("quentin@lumenenergy.example");
  await save(page);

  await page.getByRole("searchbox", { name: "Search contacts" }).fill("Quentin");
  await expect(row(page, "Quentin Moss")).toContainText("Lumen Energy");

  const filter = page.getByRole("group", { name: "Status" });
  const found = async (status: string, visible: boolean) => {
    await filter.getByRole("button", { name: status }).click();
    await expect(filter.getByRole("button", { name: status })).toHaveAttribute("aria-pressed", "true");
    await expect(row(page, "Quentin Moss")).toBeVisible({ visible });
  };
  await found("Lead", true);
  await found("Qualified", false);
  await found("Customer", false);
  await found("All", true);

  await page.getByRole("button", { name: "Edit Quentin Moss" }).click();
  await page.getByRole("dialog").getByLabel("Status").selectOption("Customer");
  await save(page);
  await found("Customer", true);
  await page.reload();
  await expect(row(page, "Quentin Moss")).toContainText("Customer");
});

test("every status filter shows only its contacts", async ({ page }) => {
  await page.goto("/contacts");
  for (const [status, count] of [
    ["Lead", "20 contacts"],
    ["Qualified", "12 contacts"],
    ["Customer", "13 contacts"],
    ["All", "45 contacts"],
  ]) {
    await page.getByRole("group", { name: "Status" }).getByRole("button", { name: status }).click();
    await expect(page.getByText(count, { exact: true })).toBeVisible();
  }
});

test("a bad email is reported next to the field", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "New contact" }).click();
  await page.getByLabel("Email").fill("quentin@lumen");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByText("Enter an email address like name@company.com.")).toBeVisible();
  await expect(page.getByText("This field is required.")).toBeVisible();
});

test("deleting states the counts and keeps their deals without a main contact", async ({ page }) => {
  await page.goto("/contacts?q=Priya");
  await page.getByRole("button", { name: "Delete Priya Raman" }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "2 deals will be kept without a main contact. Their 2 activities will be deleted.",
  );
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No contacts match your search.")).toBeVisible();

  await page.goto("/deals?q=Warehouse+renewal");
  await page.reload();
  await expect(row(page, "Warehouse renewal")).toContainText("Harbor Logistics");
  await expect(row(page, "Warehouse renewal")).not.toContainText("Priya Raman");
});

test("the contact page shows their organization, deals and a timeline with their deals", async ({ page }) => {
  await page.goto("/contacts?q=Priya");
  await row(page, "Priya Raman").getByRole("link", { name: "Priya Raman" }).click();

  await expect(
    page.getByRole("region", { name: "Details" }).getByRole("link", { name: "Harbor Logistics" }),
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Deals" }).getByRole("link", { name: "Warehouse renewal" }),
  ).toBeVisible();
  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline).toContainText("Call back about renewal terms");
  await expect(timeline).toContainText("Moved from Proposal to Negotiation"); // from their deal

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL("/contacts");
  await expect(page.getByText("44 contacts")).toBeVisible();
});
