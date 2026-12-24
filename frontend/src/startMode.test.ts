import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, expect, test, vi } from "vitest";
import { MODE_KEY } from "./components/ModeToggle";

const html = readFileSync(join(import.meta.dirname, "..", "index.html"), "utf8");
const head = new DOMParser().parseFromString(html, "text/html").head;

/** Runs the script that index.html runs before anything is drawn. */
function startPage() {
  const script = head.querySelector("script[src='/theme.js']");
  if (!script) throw new Error("index.html has no start-up script in its head");
  new Function(readFileSync(join(import.meta.dirname, "..", "public", "theme.js"), "utf8"))();
}

const mode = () => document.documentElement.getAttribute("data-mode");

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.removeAttribute("data-mode");
});

test("the page opens in dark mode when that was the choice saved by the toggle", () => {
  localStorage.setItem(MODE_KEY, "dark");
  startPage();
  expect(mode()).toBe("dark");
});

test.each([null, "light", "Dark", "", "true"])("the page opens in light mode when %j is saved", (saved) => {
  if (saved !== null) localStorage.setItem(MODE_KEY, saved);
  startPage();
  expect(mode()).toBeNull();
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
