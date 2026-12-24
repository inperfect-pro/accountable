import { useMutation, useQuery } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "../api/client";
import { failure, type Handler, stubServer } from "../test/app";
import { MAYA, TOM } from "../test/records";
import { granted, samples, signInRoutes } from "../test/signIn";
import { signOut } from "./session";
import { SignInGate } from "./SignInGate";

let names: string[];

/** A page that shows a record from the server and can add to it. */
function Records() {
  const { data } = useQuery({ queryKey: ["names"], queryFn: () => api.get<string[]>("/names") });
  const add = useMutation({ mutationFn: () => api.post("/names", {}) });
  return (
    <>
      <h1>{useLocation().pathname}</h1>
      <p>{data ? data.join(", ") : "Loading"}</p>
      <button onClick={() => add.mutate()}>Add</button>
    </>
  );
}

function open(routes: Record<string, Handler | object> = {}) {
  stubServer({
    ...signInRoutes,
    "POST /auth/v1/token": ({ body }: { body: unknown }) => {
      const { email } = body as { email: string };
      return email === TOM ? granted("token-tom", TOM, "tom") : granted();
    },
    "GET /names": () => names,
    "POST /names": () => {
      names = [...names, "Lumen"];
      return {};
    },
    ...routes,
  });
  render(
    <StrictMode>
      <SignInGate>
        <MemoryRouter initialEntries={["/deals/3"]}>
          <Records />
        </MemoryRouter>
      </SignInGate>
    </StrictMode>,
  );
  return userEvent.setup();
}

async function signInAs(user: ReturnType<typeof userEvent.setup>, email: string) {
  await user.type(await screen.findByLabelText("Email"), email);
  await user.type(screen.getByLabelText("Password"), samples.password);
  await user.click(screen.getByRole("button", { name: "Sign in" }));
}

beforeEach(() => {
  names = ["Atlas"];
});
afterEach(async () => {
  await signOut();
  localStorage.clear();
});

test("signed out, only the sign-in screen shows, and signing in opens the page that was asked for", async () => {
  const user = open();
  expect(await screen.findByRole("heading", { name: "Sign in to Accountable" })).toBeVisible();
  expect(screen.queryByText("Loading")).not.toBeInTheDocument();

  await signInAs(user, MAYA);

  expect(await screen.findByRole("heading", { name: "/deals/3" })).toBeVisible();
  expect(await screen.findByText("Atlas")).toBeVisible();
});

test("a change refreshes what is on screen", async () => {
  const user = open();
  await signInAs(user, MAYA);
  await screen.findByText("Atlas");

  await user.click(screen.getByRole("button", { name: "Add" }));

  expect(await screen.findByText("Atlas, Lumen")).toBeVisible();
});

test("signing out forgets the loaded records, so the next person never sees them", async () => {
  const user = open();
  await signInAs(user, MAYA);
  await screen.findByText("Atlas");

  await signOut();
  expect(await screen.findByLabelText("Email")).toHaveValue("");
  expect(screen.queryByText("Atlas")).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();

  let answer!: () => void;
  stubServer({
    ...signInRoutes,
    "POST /auth/v1/token": () => granted("token-tom", TOM, "tom"),
    "GET /names": () => new Promise((resolve) => (answer = () => resolve(["Tom's"]))),
  });
  await signInAs(user, TOM);
  expect(await screen.findByText("Loading")).toBeVisible();
  await waitFor(() => expect(answer).toBeDefined());
  answer();
  expect(await screen.findByText("Tom's")).toBeVisible();
});

test("a session that ends says so on the sign-in screen", async () => {
  const user = open({ "GET /names": () => failure(401, { form: "Sign in to continue." }) });
  await signInAs(user, MAYA);

  expect(await screen.findByRole("alert")).toHaveTextContent("You've been signed out. Sign in again.");
});

test("when the app can't load how to sign in, it says so and can try again", async () => {
  // A fresh copy: the one the other tests use has loaded it already.
  vi.resetModules();
  const { SignInGate: Fresh } = await import("./SignInGate");
  stubServer({ "GET /config.json": failure(503, {}) });
  render(<Fresh>The app</Fresh>);
  const user = userEvent.setup();
  expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the sign-in service.");

  stubServer(signInRoutes);
  await user.click(screen.getByRole("button", { name: "Try again" }));

  expect(await screen.findByRole("heading", { name: "Sign in to Accountable" })).toBeVisible();
});
