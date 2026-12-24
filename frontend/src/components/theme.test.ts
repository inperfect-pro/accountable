import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { stubDevice } from "../test/device";

const mode = () => document.documentElement.getAttribute("data-mode");

/** The theme code as a newly loaded page has it. */
async function openPage() {
  vi.resetModules();
  const page = await import("./theme");
  stopFollowing = page.followDevice();
  return page;
}
let stopFollowing: (() => void) | undefined;

beforeEach(() => {
  stubDevice(false);
});
afterEach(() => {
  stopFollowing?.();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.removeAttribute("data-mode");
});

test("light until another is chosen, even on a device set to dark", async () => {
  stubDevice(true);
  const page = await openPage();

  expect(page.currentTheme()).toBe("light");
  expect(mode()).toBeNull();
});

test("a choice shows at once and is saved", async () => {
  const page = await openPage();

  page.setTheme("dark");
  expect(mode()).toBe("dark");
  expect(localStorage.getItem(page.THEME_KEY)).toBe("dark");
  expect((await openPage()).currentTheme()).toBe("dark");

  page.setTheme("light");
  expect(mode()).toBeNull();
  expect((await openPage()).currentTheme()).toBe("light");
});

test("system follows the device, also when it changes", async () => {
  const setDevice = stubDevice(true);
  const page = await openPage();

  page.setTheme("system");
  expect(mode()).toBe("dark");
  expect(localStorage.getItem(page.THEME_KEY)).toBe("system");

  setDevice(false);
  expect(mode()).toBeNull();
  setDevice(true);
  expect(mode()).toBe("dark");
});

test.each(["light", "dark"] as const)("%s stays when the device changes", async (theme) => {
  const setDevice = stubDevice(theme === "light");
  const page = await openPage();
  page.setTheme(theme);
  const chosen = mode();

  setDevice(theme !== "light");
  setDevice(theme === "light");

  expect(mode()).toBe(chosen);
});

test("a device that changed while the page was loading counts", async () => {
  localStorage.setItem("accountable-mode", "system");
  document.documentElement.dataset.mode = "dark";

  await openPage();

  expect(mode()).toBeNull();
});

test.each(["Dark", "", "true"])("%j, saved by something else, counts as light", async (saved) => {
  localStorage.setItem("accountable-mode", saved);

  expect((await openPage()).currentTheme()).toBe("light");
});

test("it still switches when the browser refuses to save or to read the choice", async () => {
  const refuse = () => {
    throw new DOMException("Access is denied", "SecurityError");
  };
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
  const page = await openPage();
  expect(page.currentTheme()).toBe("light");

  page.setTheme("dark");

  expect(mode()).toBe("dark");
  expect(page.currentTheme()).toBe("dark");
});
