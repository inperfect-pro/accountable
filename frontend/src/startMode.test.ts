import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { THEME_KEY } from "./components/theme";
import { stubDevice } from "./test/device";

const html = readFileSync(join(import.meta.dirname, "..", "index.html"), "utf8");
const head = new DOMParser().parseFromString(html, "text/html").head;

/** Runs the script that index.html runs before anything is drawn. */
function startPage() {
  const script = head.querySelector("script[src='/theme.js']");
  if (!script) throw new Error("index.html has no start-up script in its head");
  new Function(readFileSync(join(import.meta.dirname, "..", "public", "theme.js"), "utf8"))();
}

const mode = () => document.documentElement.getAttribute("data-mode");

beforeEach(() => {
  stubDevice(true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.removeAttribute("data-mode");
});

test("the page opens in dark mode when that was the choice saved", () => {
  localStorage.setItem(THEME_KEY, "dark");
  startPage();
  expect(mode()).toBe("dark");
});

test.each([null, "light", "Dark", "", "true"])("the page opens in light mode when %j is saved", (saved) => {
  if (saved !== null) localStorage.setItem(THEME_KEY, saved);
  startPage();
  expect(mode()).toBeNull();
});

test.each([
  [true, "dark"],
  [false, null],
])("when system is saved, a device set to dark (%j) decides", (dark, expected) => {
  stubDevice(dark);
  localStorage.setItem(THEME_KEY, "system");
  startPage();
  expect(mode()).toBe(expected);
});

test("the page opens in light mode, with no error, when the browser refuses to read the choice", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new DOMException("Access is denied", "SecurityError");
  });
  expect(startPage).not.toThrow();
  expect(mode()).toBeNull();
});

test("the script runs before the stylesheets, and the colors load with the page rather than with the app", () => {
  const order = [...head.querySelectorAll("script, link[rel=stylesheet]")].map((element) =>
    element.tagName === "SCRIPT" ? "script" : element.getAttribute("href"),
  );
  expect(order).toEqual(["script", "/src/styles/tokens.css", "/src/styles/global.css"]);
});
