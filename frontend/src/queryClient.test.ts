import { MutationObserver, QueryObserver } from "@tanstack/react-query";
import { expect, test, vi } from "vitest";
import { makeQueryClient } from "./queryClient";

/** A promise the test settles when it chooses. */
function later() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => (resolve = done));
  return { promise, resolve };
}

/** A query on screen, which counts how often it is fetched. */
async function watched() {
  const client = makeQueryClient();
  const fetches = vi.fn(async () => "data");
  const observer = new QueryObserver(client, { queryKey: ["things"], queryFn: fetches });
  const unsubscribe = observer.subscribe(() => {});
  await vi.waitFor(() => expect(fetches).toHaveBeenCalledTimes(1));
  return { client, fetches, unsubscribe };
}

test("a failed request isn't tried again", async () => {
  const client = makeQueryClient();
  const request = vi.fn(async () => {
    throw new Error("Down");
  });

  await expect(client.fetchQuery({ queryKey: ["broken"], queryFn: request })).rejects.toThrow("Down");
  expect(request).toHaveBeenCalledTimes(1);
});

test("a change refreshes what is on screen, whether it worked or not", async () => {
  const { client, fetches, unsubscribe } = await watched();

  await new MutationObserver(client, { mutationFn: async () => "saved" }).mutate();
  await vi.waitFor(() => expect(fetches).toHaveBeenCalledTimes(2));

  const failing = new MutationObserver(client, {
    mutationFn: async () => {
      throw new Error("Refused");
    },
  });
  await expect(failing.mutate()).rejects.toThrow("Refused");
  await vi.waitFor(() => expect(fetches).toHaveBeenCalledTimes(3));
  unsubscribe();
});

test("with two changes on their way, only the last one refreshes", async () => {
  const { client, fetches, unsubscribe } = await watched();
  const first = later();
  const second = later();

  const one = new MutationObserver(client, { mutationFn: () => first.promise }).mutate();
  const two = new MutationObserver(client, { mutationFn: () => second.promise }).mutate();
  first.resolve();
  await one;
  expect(fetches).toHaveBeenCalledTimes(1);

  second.resolve();
  await two;
  await vi.waitFor(() => expect(fetches).toHaveBeenCalledTimes(2));
  unsubscribe();
});
