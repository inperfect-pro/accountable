import { test as base, type BrowserContext, expect, type Page } from "@playwright/test";
import { execSync } from "node:child_process";
import { E2E_DATABASE_URL, WEB_PORT } from "./settings";

/** The sample teammates, whose ids and tokens the backend makes up in the same way. */
export const TEAMMATES = {
  maya: { id: "00000000-0000-4000-8000-000000000001", email: "maya.collins@accountable.example" },
  tom: { id: "00000000-0000-4000-8000-000000000002", email: "tom.becker@accountable.example" },
};
type Teammate = keyof typeof TEAMMATES;

/** For a test that asks the API itself. */
export const AS_MAYA = { Authorization: `Bearer local-${TEAMMATES.maya.id}` };

export const SIGNED_OUT = { cookies: [], origins: [] };

/** A browser in which this teammate has already signed in. */
function signedInAs(teammate: Teammate) {
  const user = TEAMMATES[teammate];
  const session = {
    access_token: `local-${user.id}`,
    refresh_token: `refresh-${user.id}`,
    token_type: "bearer",
    expires_in: 86_400,
    expires_at: Math.floor(Date.now() / 1000) + 86_400,
    user,
  };
  const localStorage = [{ name: "accountable-local", value: JSON.stringify(session) }];
  return { cookies: [], origins: [{ origin: `http://localhost:${WEB_PORT}`, localStorage }] };
}

const expectedByPage = new WeakMap<Page, RegExp[]>();

/** Collects a page's console errors, page errors and requests that leave this computer, for `check`. */
function watch(page: Page, context: BrowserContext) {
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
  return function check() {
    expect(problems.filter((problem) => !expectedErrors.some((pattern) => pattern.test(problem)))).toEqual([]);
  };
}

/**
 * Every test starts signed in as Maya, and fails on a console error, a page error or a request
 * that leaves this computer. A test that causes an error on purpose lists it in `expectedErrors`.
 */
export const test = base.extend<{ expectedErrors: RegExp[]; tomsPage: Page }>({
  storageState: signedInAs("maya"),
  page: async ({ page, context }, use) => {
    const check = watch(page, context);
    await use(page);
    check();
  },
  // Belongs to the page, which checks it once the test is over.
  expectedErrors: async ({ page }, use) => {
    await use(expectedByPage.get(page)!);
  },
  /** A second browser, in which Tom works beside Maya. */
  tomsPage: async ({ browser }, use) => {
    const context = await browser.newContext({ storageState: signedInAs("tom") });
    const page = await context.newPage();
    const check = watch(page, context);
    await use(page);
    check();
    await context.close();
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
