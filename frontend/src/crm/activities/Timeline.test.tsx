import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, test, vi } from "vitest";
import type { Activity } from "./api";
import { revision } from "../../test/records";
import { Timeline } from "./Timeline";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const entry = (id: number, type: "note" | "call", description: string): Activity => ({
  ...revision,
  id,
  type,
  record: { kind: "contact", id: 7, name: "Nora Quinn", organization_name: null },
  description,
  happened_at: new Date().toISOString(),
  follow_up_date: null,
  done: false,
});

test("a delete that failed leaves no message on the next delete dialog", async () => {
  // The server, at the network boundary: the first entry was deleted elsewhere.
  vi.stubGlobal(
    "fetch",
    async () => new Response(JSON.stringify({ errors: { form: "This activity no longer exists." } }), { status: 404 }),
  );
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <Timeline entries={[entry(1, "note", "Sent the quote"), entry(2, "call", "Intro call")]} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  await user.click(screen.getByRole("button", { name: "Delete note" }));
  await user.click(screen.getByRole("button", { name: "Delete" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("This activity no longer exists.");
  await user.click(screen.getByRole("button", { name: "Cancel" }));

  await user.click(screen.getByRole("button", { name: "Delete call" }));
  expect(screen.getByRole("dialog", { name: "Delete this call?" })).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
