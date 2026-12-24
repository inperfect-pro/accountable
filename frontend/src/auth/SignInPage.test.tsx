import { screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import { renderApp } from "../test/app";
import { MAYA, TOM } from "../test/records";
import { offline, signIn } from "./session";
import { SignInPage } from "./SignInPage";

vi.mock("./session", async (original) => ({ ...(await original<typeof import("./session")>()), signIn: vi.fn() }));

const samples = { teammates: [MAYA, TOM], password: "sample teammate" };
const submit = () => screen.getByRole("button", { name: /Sign/ });

beforeEach(() => {
  vi.mocked(signIn).mockReset();
});

test("each empty field is pointed out next to it, and nothing is asked of the server", async () => {
  const { user } = renderApp(<SignInPage />);

  await user.click(submit());
  expect(screen.getByLabelText("Email")).toHaveAccessibleDescription("Enter your email.");
  expect(screen.getByLabelText("Password")).toHaveAccessibleDescription("Enter your password.");

  await user.type(screen.getByLabelText("Email"), MAYA);
  await user.click(submit());
  expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
  expect(signIn).not.toHaveBeenCalled();
});

test("the button waits while the check runs, and a failure says why and keeps the email", async () => {
  let answer!: (message?: string) => void;
  vi.mocked(signIn).mockImplementation(() => new Promise((resolve) => (answer = resolve)));
  const { user } = renderApp(<SignInPage />);
  await user.type(screen.getByLabelText("Email"), MAYA);
  await user.type(screen.getByLabelText("Password"), "wrong");

  await user.click(submit());
  expect(submit()).toBeDisabled();
  expect(submit()).toHaveTextContent("Signing in");
  answer("That email and password don't match. Try again.");

  expect(await screen.findByRole("alert")).toHaveTextContent("That email and password don't match. Try again.");
  expect(submit()).toBeEnabled();
  expect(screen.getByLabelText("Email")).toHaveValue(MAYA);

  await user.click(submit());
  answer(offline);
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(offline));
});

test("choosing a sample teammate fills in their email and the shared password", async () => {
  vi.mocked(signIn).mockResolvedValue(undefined);
  const { user } = renderApp(<SignInPage samples={samples} />);

  await user.click(screen.getByRole("button", { name: TOM }));
  expect(screen.getByLabelText("Email")).toHaveValue(TOM);
  await user.click(screen.getByRole("button", { name: "Sign in" }));

  expect(signIn).toHaveBeenCalledWith(TOM, samples.password);
});

test("the shared app offers no sample teammates, and says who to ask for an account", () => {
  renderApp(<SignInPage />);

  expect(screen.queryByText("Sample teammates")).not.toBeInTheDocument();
  expect(
    screen.getByText("No account, or forgot your password? Ask the person who runs your Accountable."),
  ).toBeVisible();
});

test("after a session that ended, it says so", () => {
  renderApp(<SignInPage ended />);

  expect(screen.getByRole("alert")).toHaveTextContent("You've been signed out. Sign in again.");
});
