import { test as base, expect, type Page } from "@playwright/test";
import { execSync } from "node:child_process";
import { E2E_DATABASE_URL } from "./settings";

const expectedByPage = new WeakMap<Page, RegExp[]>();

/**
 * Every test fails on a console error, a page error or a request that leaves this computer.
 * A test that causes an error on purpose lists it in `expectedErrors`.
 */
export const test = base.extend<{ expectedErrors: RegExp[] }>({
  page: async ({ page, context }, use) => {
    const expectedErrors: RegExp[] = [];
    expectedByPage.set(page, expectedErrors);
    const problems: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") problems.push(`console: ${message.text()} ${message.location().url}`);
    });
    page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
    context.on("request", (request) => {
      const url = new URL(request.url());
      if (url.protocol.startsWith("http") && !["localhost", "127.0.0.1"].includes(url.hostname)) {
        problems.push(`request left this computer: ${request.url()}`);
      }
    });
    await use(page);
    expect(problems.filter((problem) => !expectedErrors.some((pattern) => pattern.test(problem)))).toEqual([]);
  },
  // Belongs to the page, which checks it once the test is over.
  expectedErrors: async ({ page }, use) => {
    await use(expectedByPage.get(page)!);
  },
});

/** Puts the sample data back, with the same command a user runs. */
export function resetData({ databaseUrl = E2E_DATABASE_URL, large = false } = {}) {
  execSync(large ? "npm run seed -- --large" : "npm run seed", {
    env: { ...process.env, DATABASE_URL: databaseUrl },
    stdio: "pipe",
  });
}

export { expect };
