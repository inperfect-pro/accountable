import type { Locator, Page } from "@playwright/test";
import { AS_MAYA, expect, resetData, test } from "./fixtures";
import { pick, row, save } from "./helpers";

test.beforeEach(() => resetData());

const column = (page: Page, stage: string) => page.getByRole("region", { name: stage, exact: true });
const names = (page: Page, stage: string) => column(page, stage).locator("h3");
const card = (page: Page, name: string) =>
  page.getByRole("button").filter({ has: page.getByText(name, { exact: true }) });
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
  const negotiation = [
    "Fleet tracking rollout",
    "Asset library",
    "Claims dashboard",
    "Warehouse renewal",
    "Studio management suite",
  ];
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

test("two quick moves of one card are both saved", async ({ page }) => {
  const answers: number[] = [];
  page.on("response", (response) => {
    if (response.url().endsWith("/move")) answers.push(response.status());
  });
  // The first answer takes longer than the second move, which then has to wait for its version.
  await page.route("**/api/deals/*/move", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await route.continue();
  });
  await page.goto("/pipeline");

  for (let move = 0; move < 2; move++) {
    await card(page, "Route analytics add-on").focus();
    for (const key of ["Space", "ArrowRight", "Space"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(250); // the library animates each step
    }
  }

  await expect.poll(() => answers).toEqual([200, 200]);
  await page.reload();
  await expect(names(page, "Proposal")).toContainText(["Route analytics add-on"]);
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
      expect((await request.post("/api/deals", { data, headers: AS_MAYA })).status()).toBe(201);
    }
  }

  await page.goto("/pipeline");
  for (const [stage, label] of [
    ["won", "Won"],
    ["lost", "Lost"],
  ]) {
    await expect(column(page, label).locator("header")).toContainText("Last 30 days");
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

test("while a card is over another column, its old place shows as a faint gap", async ({ page }) => {
  await page.goto("/pipeline");
  const old = (await card(page, "Field service app").boundingBox())!;
  const below = card(page, "POS upgrade");
  const belowY = async () => Math.round((await below.boundingBox())!.y);
  const before = await belowY();
  const to = (await card(page, "Claims dashboard").boundingBox())!;
  const gap = column(page, "Proposal").locator("[data-gap]");

  await page.mouse.move(old.x + old.width / 2, old.y + 20);
  await page.mouse.down();
  await page.mouse.move(old.x + old.width / 2, old.y + 35, { steps: 3 });
  await page.mouse.move(to.x + to.width / 2, to.y + 30, { steps: 20 });
  await expect(gap).toBeVisible();
  expect((await gap.boundingBox())!.y).toBeCloseTo(old.y, 0);
  await page.waitForTimeout(400); // any sliding has finished
  expect(await belowY()).toBe(before);

  await page.mouse.move(old.x + old.width / 2, old.y + 35, { steps: 20 });
  await expect(gap).toHaveCount(0);
  await page.waitForTimeout(400);
  expect(await belowY()).toBe(before);

  await page.keyboard.press("Escape");
  await page.mouse.up();
});

const STAGE_COLOURS = {
  New: [255, 193, 69],
  Qualified: [17, 138, 178],
  Proposal: [247, 140, 107],
  Negotiation: [7, 59, 76],
  Won: [6, 214, 160],
  Lost: [125, 149, 157],
};

/** The header's colour as painted, and the contrast of each piece of text in it. */
const paint = (header: Locator) =>
  header.evaluate((element) => {
    const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    const lay = (...colours: string[]) => {
      for (const colour of colours) {
        canvas.fillStyle = colour;
        canvas.fillRect(0, 0, 1, 1);
      }
      return [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)];
    };
    const light = (colour: number[]) =>
      colour
        .map((channel) => channel / 255)
        .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
        .reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0);
    const surface = getComputedStyle(element).backgroundColor;
    const contrasts = [...element.querySelectorAll("h2, p, button, h2 + span")].map((text) => {
      const style = getComputedStyle(text);
      const behind = lay(surface, style.backgroundColor);
      const front = lay(surface, style.backgroundColor, style.color);
      const [high, low] = [light(behind), light(front)].sort((a, b) => b - a);
      return (high + 0.05) / (low + 0.05);
    });
    return { background: lay("white", surface), contrasts };
  });

test("each column header is tinted its stage colour, and its text stays readable", async ({ page }) => {
  await page.goto("/pipeline");

  for (const [stage, colour] of Object.entries(STAGE_COLOURS)) {
    const { background, contrasts } = await paint(column(page, stage).locator("header"));
    // A see-through wash of the stage colour over white: how strong is it?
    const widest = colour.indexOf(Math.min(...colour));
    const strength = (255 - background[widest]) / (255 - colour[widest]);
    expect(strength, stage).toBeGreaterThan(0.15);
    expect(strength, stage).toBeLessThan(0.5);
    background.forEach((channel, i) =>
      expect(Math.abs(channel - (255 - strength * (255 - colour[i]))), stage).toBeLessThanOrEqual(3),
    );
    expect(Math.min(...contrasts), stage).toBeGreaterThanOrEqual(4.5);
  }
});

test("the New deal panel and its backdrop cover the whole board", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 }); // narrow enough for the panel to reach the cards
  await page.goto("/pipeline");
  await expect(card(page, "Document portal")).toBeVisible();
  await page.getByRole("button", { name: "New deal" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();

  const onTop = await page.evaluate(() => {
    // An open panel turns off the mouse for the page, which would hide the page from elementFromPoint.
    document.body.style.pointerEvents = "auto";
    const shell = document.querySelector("main")!.parentElement!;
    const found = new Set<string>();
    for (let x = 10; x < innerWidth; x += 20) {
      for (let y = 10; y < innerHeight; y += 20) {
        const element = document.elementFromPoint(x, y);
        if (shell.contains(element)) found.add(element!.textContent!);
      }
    }
    return [...found];
  });
  expect(onTop).toEqual([]);
});
