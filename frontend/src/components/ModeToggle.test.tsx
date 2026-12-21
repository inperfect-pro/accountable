import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { MODE_KEY, ModeToggle } from "./ModeToggle";

const page = document.documentElement;

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  page.removeAttribute("data-mode");
});

test("in light mode it offers dark mode", () => {
  render(<ModeToggle />);

  expect(screen.getByRole("button", { name: "Switch to dark mode" })).toHaveTextContent(/^Dark$/);
});

test("a click switches to dark mode and saves the choice, and a second click goes back", async () => {
  const user = userEvent.setup();
  render(<ModeToggle />);

  await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));
  expect(page).toHaveAttribute("data-mode", "dark");
  expect(localStorage.getItem(MODE_KEY)).toBe("dark");
  expect(screen.getByRole("button", { name: "Switch to light mode" })).toHaveTextContent(/^Light$/);

  await user.click(screen.getByRole("button", { name: "Switch to light mode" }));
  expect(page).not.toHaveAttribute("data-mode");
  expect(localStorage.getItem(MODE_KEY)).toBe("light");
  expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
});

test("it offers light mode from the start when the page opened in dark mode", () => {
  page.setAttribute("data-mode", "dark");
  render(<ModeToggle />);

  expect(screen.getByRole("button", { name: "Switch to light mode" })).toHaveTextContent(/^Light$/);
});

test("it still switches when the browser refuses to save the choice", async () => {
  const user = userEvent.setup();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new DOMException("Storage is full", "QuotaExceededError");
  });
  render(<ModeToggle />);

  await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));

  expect(page).toHaveAttribute("data-mode", "dark");
  expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
});
