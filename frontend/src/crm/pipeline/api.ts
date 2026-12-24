import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useRef } from "react";
import { actionError, api } from "../../api/client";
import { today } from "../../lib/dates";
import type { Deal } from "../deals/api";
import type { Stage } from "../deals/stages";
import { type Board, moveCard, neighbours, undoMove } from "./board";

const KEY = ["pipeline"];

export const useBoard = () => useQuery({ queryKey: KEY, queryFn: () => api.get<Board>("/pipeline") });

type Move = { id: number; stage: Stage; before_id: number | null; after_id: number | null; version: number };

/** Moves a card on screen at once, then saves it. If saving fails, the card goes back. */
export function useMoveCard() {
  const client = useQueryClient();
  /** The version of each card after its last move, which a move that was already waiting builds on. */
  const saved = useRef(new Map<number, number>());
  const save = useMutation({
    // One after another: a second move of the same card needs the version that the first one gives it.
    scope: { id: "move-card" },
    mutationFn: async ({ move }: { move: Move; previous: Board }) => {
      const { id, ...drop } = move;
      const version = Math.max(move.version, saved.current.get(id) ?? 0);
      const deal = await api.post<Deal>(`/deals/${id}/move`, { ...drop, version });
      saved.current.set(id, deal.version);
    },
    onError: (error, { move, previous }) => {
      // Only this card goes back: another move made meanwhile stays on screen.
      client.setQueryData<Board>(KEY, (board) => (board ? undoMove(board, previous, move.id) : previous));
      toast.error(`The move wasn't saved. ${actionError(error)}`);
    },
  });

  return (dealId: number, stage: Stage, index: number) => {
    const previous = client.getQueryData<Board>(KEY);
    if (!previous) return;
    // A fetch still on its way would bring back the old order.
    client.cancelQueries({ queryKey: KEY });
    const card = previous.columns.flatMap((column) => column.deals).find((deal) => deal.id === dealId);
    if (!card) return;
    const next = moveCard(previous, dealId, stage, index, today());
    client.setQueryData(KEY, next);
    save.mutate({
      move: { id: dealId, stage, ...neighbours(next, dealId, stage), version: card.version },
      previous,
    });
  };
}
