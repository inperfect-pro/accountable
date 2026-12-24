import { QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { expect, test, vi } from "vitest";
import { makeQueryClient } from "../../queryClient";
import { type Handler, failure, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import type { Deal } from "../deals/api";
import { useMoveCard } from "./api";
import type { Board } from "./board";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const atlas: Deal = {
  ...revision,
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
            refuse = () => resolve(new Response(JSON.stringify({ errors: { form: "Gone." } }), { status: 404 }));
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

/** A server that holds back its answers to moves until the test gives them. */
function heldMoves(answers: Handler[]) {
  const release: (() => void)[] = [];
  const calls = stubServer({
    "GET /pipeline": board,
    "POST /deals/1/move": (call) => {
      const answer = answers[release.length](call);
      return new Promise((resolve) => release.push(() => resolve(answer)));
    },
  });
  const moves = () => calls.filter((call) => call.method === "POST").map((call) => call.body);
  return { release, moves };
}

test("two quick moves of one card go one after another, each with the version from the one before", async () => {
  const { release, moves } = heldMoves([() => ({ ...atlas, version: 2 }), () => ({ ...atlas, version: 3 })]);
  const { client, move } = withClient();
  client.setQueryData(["pipeline"], board);

  act(() => move.current(1, "won", 0));
  act(() => move.current(1, "new", 0));
  await waitFor(() => expect(release).toHaveLength(1));
  expect(moves()).toEqual([{ stage: "won", before_id: null, after_id: null, version: 1 }]);

  release[0]();
  await waitFor(() => expect(release).toHaveLength(2));
  expect(moves()[1]).toEqual({ stage: "new", before_id: null, after_id: null, version: 2 });
  release[1]();

  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(toast.error).not.toHaveBeenCalled();
});

test("a move of a card that a teammate has moved puts it back and asks for a refresh", async () => {
  const { release } = heldMoves([() => failure(409, { form: "Load the latest version." })]);
  const { client, move } = withClient();
  client.setQueryData(["pipeline"], board);

  act(() => move.current(1, "won", 0));
  await waitFor(() => expect(release).toHaveLength(1));
  release[0]();

  await waitFor(() =>
    expect(toast.error).toHaveBeenCalledWith(
      "The move wasn't saved. This record has changed. Refresh the page and try again.",
    ),
  );
  expect(client.getQueryData<Board>(["pipeline"])!.columns[0].deals).toEqual([atlas]);
});
