import type { Locator, Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";
import { pick, row, save } from "./helpers";

test.beforeEach(() => resetData());

const column = (page: Page, stage: string) => page.getByRole("region", { name: stage, exact: true });
const names = (page: Page, stage: string) => column(page, stage).locator("h3");
const card = (page: Page, name: string) => page.locator("article").filter({ has: page.getByText(name, { exact: true }) });
const figure = (page: Page, name: string) => page.getByRole("group", { name }).locator("b");

/** Drags a card with the mouse and drops it just above `before`, or into the empty part of a column. */
async function drag(page: Page, name: string, target: Locator) {
  const from = (await card(page, name).boundingBox())!;
  const to = (await target.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2, from.y + 35, { steps: 3 });
  await page.mouse.move(to.x + to.width / 2, to.y + 30, { steps: 20 });
  await page.waitForTimeout(300); // the cards make room
  await page.mouse.up();
}

/** Waits for the move to be saved before looking again after a refresh. */
const saved = (page: Page) => page.waitForResponse((response) => response.url().includes("/move"));

test("dragging a card to another column changes the totals and the deal", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(figure(page, "Total value")).toHaveText("$771,000");
  await expect(figure(page, "Expected revenue")).toHaveText("$319,650");
  await expect(column(page, "New")).toContainText("$96,000");

  const response = saved(page);
  await drag(page, "Route analytics add-on", card(page, "Expansion to 4 sites"));

  await expect(column(page, "New")).toContainText("$64,800");
  await expect(column(page, "Proposal")).toContainText("$269,200");
  await expect(figure(page, "Total value")).toHaveText("$771,000");
  await expect(figure(page, "Expected revenue")).toHaveText("$330,570");
  await expect(card(page, "Route analytics add-on")).toContainText("40%");
  await response;

  await page.goto("/deals?q=Route+analytics");
  await expect(row(page, "Route analytics add-on")).toContainText("Proposal");
  await expect(row(page, "Route analytics add-on")).toContainText("40%");
});

test("a card stays where it is dropped, in another column and in its own", async ({ page }) => {
  await page.goto("/pipeline");

  let response = saved(page);
  await drag(page, "Asset library", card(page, "Claims dashboard"));
  const negotiation = ["Fleet tracking rollout", "Asset library", "Claims dashboard", "Warehouse renewal", "Studio management suite"];
  await expect(names(page, "Negotiation")).toHaveText(negotiation);
  await response;
  await page.reload();
  await expect(names(page, "Negotiation")).toHaveText(negotiation);

  response = saved(page);
  await drag(page, "Staff scheduling", card(page, "Patient intake kiosks"));
  const newDeals = ["Route analytics add-on", "Staff scheduling", "Patient intake kiosks", "Loyalty program"];
  await expect(names(page, "New")).toHaveText(newDeals);
  await response;
  await page.reload();
  await expect(names(page, "New")).toHaveText(newDeals);
});

test("a card can be moved with the keyboard", async ({ page }) => {
  await page.goto("/pipeline");
  await card(page, "Route analytics add-on").focus();
  const response = saved(page);
  for (const key of ["Space", "ArrowRight", "ArrowDown", "Space"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(250); // the library animates each step
  }

  await response;
  await page.reload();
  await expect(names(page, "Qualified").nth(1)).toHaveText("Route analytics add-on");
  await expect(names(page, "New")).not.toContainText(["Route analytics add-on"]);
});

test("a deal added in a column starts at that stage, at the top", async ({ page }) => {
  await page.goto("/pipeline");
  await column(page, "Qualified").getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByLabel("Stage")).toHaveValue("qualified");
  await expect(page.getByLabel("Probability (%)")).toHaveValue("20");
  await page.getByLabel("Name").fill("Depot sensors");
  await pick(page, "Organization", "Fleet", /Fleetwise/);
  await page.getByLabel("Value ($)").fill("9000");
  await page.getByLabel("Close date").fill("2030-01-15");
  await save(page);

  await expect(names(page, "Qualified").first()).toHaveText("Depot sensors");
  await expect(column(page, "Qualified")).toContainText("$181,500");
});

test("a late card shows its tag, and clicking a card opens the deal", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(card(page, "Renewal 2027").getByText("Late")).toBeVisible();
  await expect(card(page, "CRM migration").getByText("Late")).toBeHidden();

  await card(page, "CRM migration").click();
  await expect(page.getByRole("heading", { level: 1, name: "CRM migration" })).toBeVisible();
});

test("Won and Lost show only deals closed in the last 30 days", async ({ page, request }) => {
  const daysAgo = (days: number) => {
    const day = new Date();
    day.setDate(day.getDate() - days);
    return day.toLocaleDateString("sv"); // YYYY-MM-DD, local
  };
  for (const stage of ["won", "lost"]) {
    for (const days of [20, 45]) {
      const data = { name: `${stage} ${days} days ago`, stage, value_cents: 100, close_date: daysAgo(days) };
      expect((await request.post("/api/deals", { data })).status()).toBe(201);
    }
  }

  await page.goto("/pipeline");
  for (const [stage, label] of [["won", "Won"], ["lost", "Lost"]]) {
    await expect(column(page, label)).toContainText(`${stage} 20 days ago`);
    await expect(column(page, label)).not.toContainText(`${stage} 45 days ago`);
  }
});

test("a move that can't be saved puts the card back and says so", async ({ page, expectedErrors }) => {
  expectedErrors.push(/status of 500/);
  await page.route("**/api/deals/*/move", (route) => route.fulfill({ status: 500, body: "" }));
  await page.goto("/pipeline");

  await drag(page, "Route analytics add-on", card(page, "Expansion to 4 sites"));

  await expect(page.getByText("The move wasn't saved.")).toBeVisible();
  await expect(names(page, "New").first()).toHaveText("Route analytics add-on");
  await expect(column(page, "New")).toContainText("$96,000");
  await expect(figure(page, "Expected revenue")).toHaveText("$319,650");
});

test("pressing Enter while moving a card with the keyboard doesn't leave the board", async ({ page }) => {
  await page.goto("/pipeline");
  await card(page, "Route analytics add-on").focus();
  for (const key of ["Space", "ArrowRight", "Enter"]) {
    await page.keyboard.press(key);
    await page.waitForTimeout(250);
  }
  await expect(page).toHaveURL("/pipeline");

  const response = saved(page);
  await page.keyboard.press("Space");
  await response;
  await expect(names(page, "Qualified")).toContainText(["Route analytics add-on"]);
});

test("Enter on a card that isn't being moved opens the deal", async ({ page }) => {
  await page.goto("/pipeline");
  await card(page, "CRM migration").focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "CRM migration" })).toBeVisible();
});
