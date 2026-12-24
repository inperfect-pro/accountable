import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { toast } from "sonner";
import { expect, test, vi } from "vitest";
import { today } from "../../lib/dates";
import { revision } from "../../test/records";
import type { Activity } from "../activities/api";
import { FollowUps } from "./FollowUps";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const followUp: Activity = {
  ...revision,
  id: 3,
  type: "call",
  record: { kind: "contact", id: 7, name: "Nora Quinn", organization_name: null },
  description: "Send the revised quote",
  happened_at: new Date().toISOString(),
  follow_up_date: today(),
  done: false,
};

test("a follow-up that can't be marked done says so", async () => {
  // The server, at the network boundary: the follow-up was deleted elsewhere.
  vi.stubGlobal(
    "fetch",
    async () => new Response(JSON.stringify({ errors: { form: "This activity no longer exists." } }), { status: 404 }),
  );
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <FollowUps groups={{ overdue: [], today: [followUp], next_7_days: [] }} />
      </MemoryRouter>
    </QueryClientProvider>,
  );

  await user.click(screen.getByRole("checkbox", { name: "Mark done: Send the revised quote" }));

  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith("It wasn't marked done. This activity no longer exists."),
  );
  expect(screen.getByRole("checkbox")).not.toBeChecked();
});
