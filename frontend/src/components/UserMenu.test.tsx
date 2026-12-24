import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { connect, session, signIn, signOut } from "../auth/session";
import { stubServer } from "../test/app";
import { stubDevice } from "../test/device";
import { MAYA } from "../test/records";
import { samples, signInRoutes } from "../test/signIn";
import { setTheme } from "./theme";
import { UserMenu } from "./UserMenu";

beforeEach(async () => {
  stubDevice(true);
  stubServer(signInRoutes);
  await connect();
  await signIn(MAYA, samples.password);
});
afterEach(async () => {
  await signOut();
  setTheme("light");
  vi.unstubAllGlobals();
  localStorage.clear();
});

const button = () => screen.getByRole("button", { name: `Menu for ${MAYA}` });
const menu = () => screen.queryByRole("dialog", { name: MAYA });
const chosen = () =>
  within(screen.getByRole("group", { name: "Theme" })).getByRole("button", { pressed: true }).textContent;

function open() {
  render(
    <>
      <UserMenu />
      <button>Elsewhere</button>
    </>,
  );
  return userEvent.setup();
}

test("the button shows the first letter of the email, and opens and closes the menu", async () => {
  const user = open();
  expect(button()).toHaveTextContent(/^M$/);
  expect(menu()).not.toBeInTheDocument();

  await user.click(button());
  expect(menu()).toBeVisible();
  // A long address is cut, and pointing at it shows all of it.
  expect(within(menu()!).getByText(MAYA)).toHaveAttribute("title", MAYA);

  await user.click(button());
  expect(menu()).not.toBeInTheDocument();
});

test("choosing a theme changes it at once, marks it and leaves the menu open", async () => {
  const user = open();
  await user.click(button());
  expect(chosen()).toBe("Light");

  await user.click(screen.getByRole("button", { name: "Dark" }));
  expect(chosen()).toBe("Dark");
  expect(document.documentElement).toHaveAttribute("data-mode", "dark");

  await user.click(screen.getByRole("button", { name: "Light" }));
  expect(document.documentElement).not.toHaveAttribute("data-mode");

  await user.click(screen.getByRole("button", { name: "System" }));
  expect(chosen()).toBe("System");
  expect(document.documentElement).toHaveAttribute("data-mode", "dark");

  // It is still marked the next time.
  await user.click(button());
  await user.click(button());
  expect(chosen()).toBe("System");
});

test("the keyboard reaches everything, and Escape closes the menu and goes back to the button", async () => {
  const user = open();
  await user.tab();
  await user.keyboard("{Enter}");

  for (const name of ["Light", "Dark", "System", "Sign out"]) {
    expect(screen.getByRole("button", { name })).toHaveFocus();
    if (name !== "Sign out") await user.tab();
  }
  await user.keyboard("{Escape}");

  expect(menu()).not.toBeInTheDocument();
  expect(button()).toHaveFocus();
});

test("a click elsewhere closes the menu", async () => {
  const user = open();
  await user.click(button());

  await user.click(screen.getByRole("button", { name: "Elsewhere" }));

  expect(menu()).not.toBeInTheDocument();
});

test("Sign out ends the session, without calling it lost", async () => {
  const user = open();
  await user.click(button());

  await user.click(screen.getByRole("button", { name: "Sign out" }));

  await waitFor(() => expect(session().account).toBeUndefined());
  expect(session().ended).toBeFalsy();
  expect(screen.queryByRole("button", { name: /^Menu for/ })).not.toBeInTheDocument();
});
