import { expect, resetData, test } from "./fixtures";
import { pick, row, save } from "./helpers";

test.beforeEach(() => resetData());

test("add a deal through the pickers, edit it and delete it", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "New deal" }).click();
  await page.getByLabel("Name").fill("Solar monitoring");
  await pick(page, "Main contact", "Yusuf", /Yusuf Demir/);
  await expect(page.getByRole("combobox", { name: "Organization" })).toHaveValue("Lumen Energy");

  await page.getByLabel("Stage").selectOption("Proposal");
  await expect(page.getByLabel("Probability (%)")).toHaveValue("40");
  await page.getByLabel("Probability (%)").fill("45");
  await page.getByLabel("Value ($)").fill("12,000.50");
  await page.getByLabel("Close date").fill("2030-03-15");
  await save(page);
  await expect(page.getByText("Deal saved")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search deals" }).fill("Solar");
  await expect(page).toHaveURL(/q=Solar/);
  await page.reload();
  const deal = row(page, "Solar monitoring");
  for (const text of ["Lumen Energy", "Yusuf Demir", "Proposal", "$12,000.50", "45%", "$5,400.23", "Mar 15, 2030"]) {
    await expect(deal).toContainText(text);
  }

  await page.getByRole("button", { name: "Edit Solar monitoring" }).click();
  await page.getByLabel("Value ($)").fill("20000");
  await save(page);
  await page.reload();
  await expect(deal).toContainText("$20,000");
  await expect(deal).toContainText("45%");

  await page.getByRole("button", { name: "Delete Solar monitoring" }).click();
  await expect(page.getByRole("dialog")).toContainText("It has no activities.");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No deals match your search.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("No deals match your search.")).toBeVisible();
});

test("a late deal shows its tag, and a closed one never does", async ({ page }) => {
  await page.goto("/deals?q=Renewal+2027");
  await expect(row(page, "Renewal 2027").getByText("Late")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search deals" }).fill("Document portal");
  await expect(row(page, "Document portal")).toBeVisible();
  await expect(row(page, "Document portal").getByText("Late")).toBeHidden();
});

test("the stage selector on the deal page saves at once and logs the change", async ({ page }) => {
  await page.goto("/deals?q=Renewal+2027");
  await row(page, "Renewal 2027").getByRole("link", { name: "Renewal 2027" }).click();
  const details = page.getByRole("region", { name: "Details" });
  await expect(details).toContainText("Late");
  await expect(details.getByRole("link", { name: "Northfield Analytics" })).toBeVisible();
  await expect(details.getByRole("link", { name: "Jonah Price" })).toBeVisible();

  await details.getByLabel("Stage").selectOption("Proposal");
  await expect(details).toContainText("40%");
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText("Moved from Qualified to Proposal");
  await page.reload();
  await expect(details.getByLabel("Stage")).toHaveValue("proposal");

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL("/deals");
});
