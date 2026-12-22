import type { Page } from "@playwright/test";
import { expect, resetData, test } from "./fixtures";
import { row, save } from "./helpers";

test.beforeEach(() => resetData());

const timeline = (page: Page) => page.getByRole("list", { name: "Timeline" });
const entry = (page: Page, text: string) => timeline(page).getByRole("listitem").filter({ hasText: text });

async function log(page: Page, type: string, description: string, followUp?: string) {
  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByRole("dialog").getByLabel("Type").selectOption(type);
  await page.getByLabel("Description").fill(description);
  if (followUp) await page.getByLabel("Follow-up date").fill(followUp);
  await save(page);
}

async function open(page: Page, section: string, name: string) {
  await page.goto(`/${section}?q=${encodeURIComponent(name)}`);
  await row(page, name).getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

test("notes and calls show newest first, and a deal's call on its main contact too", async ({ page }) => {
  await open(page, "contacts", "Sam Okafor");
  await log(page, "Note", "Prefers mornings.", "2030-01-10");
  await expect(timeline(page).getByRole("listitem").first()).toContainText("Prefers mornings.");

  await open(page, "deals", "Patient intake kiosks");
  await log(page, "Call", "Confirmed six kiosks.");
  await expect(timeline(page).getByRole("listitem").first()).toContainText("Confirmed six kiosks.");

  await open(page, "contacts", "Sam Okafor"); // the deal's main contact
  await expect(timeline(page).getByRole("listitem").first()).toContainText("Confirmed six kiosks.");
  await expect(entry(page, "Confirmed six kiosks.").getByRole("link", { name: "Patient intake kiosks" })).toBeVisible();
  await expect(timeline(page).getByRole("listitem").nth(1)).toContainText("Prefers mornings.");
});

test("an overdue follow-up is tagged until it is marked done, and entries can be edited and deleted", async ({
  page,
}) => {
  await open(page, "contacts", "Sam Okafor");
  await log(page, "Email", "Send the quote.", "2020-01-10");
  const quote = entry(page, "Send the quote.");
  await expect(quote.getByText("Overdue")).toBeVisible();

  await quote.getByRole("button", { name: "Mark done" }).click();
  await expect(quote.getByText("Done")).toBeVisible();
  await expect(quote.getByText("Overdue")).toBeHidden();

  await quote.getByRole("button", { name: "Edit email" }).click();
  await page.getByLabel("Description").fill("Sent the quote.");
  await save(page);
  await page.reload();
  await expect(entry(page, "Sent the quote.")).toBeVisible();

  await entry(page, "Sent the quote.").getByRole("button", { name: "Delete email" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(entry(page, "Sent the quote.")).toHaveCount(0);
  await page.reload();
  await expect(timeline(page)).toBeVisible();
  await expect(entry(page, "Sent the quote.")).toHaveCount(0);
});

test("a follow-up shows on the dashboard until it is marked done", async ({ page }) => {
  await open(page, "contacts", "Sam Okafor");
  await log(page, "Call", "Ring about the kiosks.", "2020-01-10");

  await page.goto("/");
  const followUps = page.getByRole("region", { name: "Follow-ups" });
  const item = followUps.getByRole("listitem").filter({ hasText: "Ring about the kiosks." });
  await expect(item).toContainText("days overdue");
  await item.getByRole("checkbox").click();
  await expect(item).toHaveCount(0);
});

test("a stage change offers no edit or delete", async ({ page }) => {
  await open(page, "deals", "Expansion to 4 sites");
  const change = entry(page, "Moved from Qualified to Proposal");

  await expect(change).toBeVisible();
  await expect(change.getByRole("button")).toHaveCount(0);
});

test("the When field is wide enough for its whole date and time", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Log activity" }).click();

  const { width, needed } = await page.getByLabel("When").evaluate((input: HTMLInputElement) => {
    const copy = input.cloneNode() as HTMLInputElement;
    copy.style.width = "auto";
    copy.style.alignSelf = "flex-start";
    input.after(copy);
    const sizes = { width: input.offsetWidth, needed: copy.offsetWidth };
    copy.remove();
    return sizes;
  });
  expect(width).toBeGreaterThanOrEqual(needed);
});
