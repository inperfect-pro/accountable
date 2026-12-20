import { MutationCache, QueryClient } from "@tanstack/react-query";

/** Every change refreshes every query: simple, and correct at this size. */
export function makeQueryClient(): QueryClient {
  const client: QueryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
    mutationCache: new MutationCache({
      onSettled: () => {
        // With several changes on their way, such as two quick card moves, the last one refreshes.
        if (client.isMutating() <= 1) return client.invalidateQueries();
      },
    }),
  });
  return client;
}
