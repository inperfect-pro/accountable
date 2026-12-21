import type { Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";
import { openSection, pick, row, save } from "./helpers";

test.beforeEach(() => resetData());

const panel = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const figure = async (page: Page, name: string) =>
  Number((await panel(page, name).locator("[data-figure]").innerText()).replace(/[$,%]/g, ""));

test("the open value and expected revenue match the pipeline", async ({ page }) => {
  await page.goto("/");
  await expect(panel(page, "Open pipeline")).toContainText("$771,000");
  await expect(panel(page, "Open pipeline")).toContainText("18 open deals");
  await expect(panel(page, "Open pipeline")).toContainText("$319,650 expected revenue");

  await openSection(page, "Pipeline");
  await expect(page.getByRole("group", { name: "Total value" })).toContainText("$771,000");
  await expect(page.getByRole("group", { name: "Expected revenue" })).toContainText("$319,650");
});

test("marking a deal Won raises this month's revenue and moves the win rate", async ({ page }) => {
  await page.goto("/");
  const revenue = await figure(page, "Revenue won this month");
  const winRate = await figure(page, "Win rate, last 90 days");

  await page.goto("/deals?q=Field+service");
  await row(page, "Field service app").getByRole("link", { name: "Field service app" }).click();
  await page.getByRole("region", { name: "Details" }).getByLabel("Stage").selectOption("Won");
  await expect(page.getByText("Deal saved")).toBeVisible();

  await openSection(page, "Dashboard");
  await expect.poll(() => figure(page, "Revenue won this month")).toBe(revenue + 58_500);
  await expect.poll(() => figure(page, "Win rate, last 90 days")).toBeGreaterThan(winRate);
});

test("a new follow-up appears, and marking one done removes it", async ({ page }) => {
  await page.goto("/");
  const followUps = panel(page, "Follow-ups");
  await expect(followUps).toContainText("4 overdue · 6 in the next 7 days");

  await page.getByRole("button", { name: "Log activity" }).click();
  await pick(page, "Contact or deal", "Sam Okafor", /Sam Okafor/);
  await page.getByLabel("Description").fill("Ask about the second site.");
  await page.getByLabel("Follow-up date").fill("2020-01-02");
  await save(page);

  await expect(followUps).toContainText("5 overdue");
  const item = followUps.getByRole("listitem").filter({ hasText: "Ask about the second site." });
  await expect(item).toContainText("days overdue");
  await expect(item.getByRole("link", { name: "Sam Okafor" })).toBeVisible();

  await item.getByRole("checkbox").click();
  await expect(item).toHaveCount(0);
  await expect(followUps).toContainText("4 overdue");
});

test("follow-ups and recent activity show 8 entries, then the rest", async ({ page }) => {
  await page.goto("/");
  for (const [name, all] of [
    ["Follow-ups", 10],
    ["Recent activity", 20],
  ] as const) {
    const items = panel(page, name).getByRole("listitem");
    await expect(items).toHaveCount(8);
    await panel(page, name).getByRole("button", { name: "Show more" }).click();
    await expect(items).toHaveCount(all);
  }
});

test("every chart has a tooltip and a table of its numbers", async ({ page }) => {
  await page.goto("/");
  const charts = [
    ["Revenue won", ".recharts-area-curve", 12],
    ["Deals won and lost", ".recharts-bar-rectangle", 12],
    ["Sales funnel", ".recharts-funnel-trapezoid", 5],
    ["Pipeline by stage", "[data-segment]", 4],
  ] as const;

  for (const [name, mark, rows] of charts) {
    const chart = panel(page, name);
    await chart.locator(mark).first().hover({ force: true });
    await expect(chart.getByRole("tooltip"), name).toContainText(/\$|Won/);
    await chart.getByRole("button", { name: "Table" }).click();
    await expect(chart.getByRole("row"), name).toHaveCount(rows + 1);
    await chart.getByRole("button", { name: "Chart" }).click();
  }
});

test("clicking the stage bar opens the pipeline", async ({ page }) => {
  await page.goto("/");
  await panel(page, "Pipeline by stage").locator("[data-segment]").nth(2).click();
  await expect(page).toHaveURL("/pipeline");
});
