import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { expect, test, vi } from "vitest";
import { makeQueryClient } from "../../queryClient";
import type { Deal } from "../deals/api";
import { useMoveCard } from "./api";
import type { Board } from "./board";

const atlas: Deal = {
  id: 1,
  name: "Atlas renewal",
  stage: "new",
  probability: 5,
  value_cents: 100_00,
  expected_cents: 5_00,
  close_date: "2099-09-01",
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  position: 1,
};

const board: Board = {
  columns: [
    { stage: "new", deals: [atlas] },
    { stage: "won", deals: [] },
  ],
};

function withClient() {
  const client = makeQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, move: renderHook(() => useMoveCard(), { wrapper }).result };
}

test("a move before the board has loaded sends nothing", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const { move } = withClient();

  act(() => move.current(1, "won", 0));

  expect(fetch).not.toHaveBeenCalled();
});

test("a failed move brings back the board from before it, if the board was dropped meanwhile", async () => {
  let refuse!: () => void;
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) =>
      url.endsWith("/move")
        ? new Promise<Response>((resolve) => {
            refuse = () => resolve(new Response(JSON.stringify({ errors: { form: "Gone." } }), { status: 409 }));
          })
        : Promise.resolve(new Response(JSON.stringify(board))),
    ),
  );
  const { client, move } = withClient();
  client.setQueryData(["pipeline"], board);

  act(() => move.current(1, "won", 0));
  expect(client.getQueryData<Board>(["pipeline"])!.columns[1].deals[0]).toMatchObject({ id: 1, stage: "won" });
  await waitFor(() => expect(refuse).toBeDefined());
  client.removeQueries({ queryKey: ["pipeline"] });
  refuse();

  await waitFor(() => expect(client.getQueryData(["pipeline"])).toEqual(board));
});
