import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { api } from "../../api/client";
import { today } from "../../lib/dates";
import type { Stage } from "../deals/stages";
import { type Board, moveCard, neighbours, undoMove } from "./board";

const KEY = ["pipeline"];

export const useBoard = () => useQuery({ queryKey: KEY, queryFn: () => api.get<Board>("/pipeline") });

type Move = { id: number; stage: Stage; before_id: number | null; after_id: number | null };

/** Moves a card on screen at once, then saves it. If saving fails, the card goes back. */
export function useMoveCard() {
  const client = useQueryClient();
  const save = useMutation({
    mutationFn: ({ move }: { move: Move; previous: Board }) => {
      const { id, ...body } = move;
      return api.post(`/deals/${id}/move`, body);
    },
    onError: (error, { move, previous }) => {
      // Only this card goes back: another move made meanwhile stays on screen.
      client.setQueryData<Board>(KEY, (board) => (board ? undoMove(board, previous, move.id) : previous));
      toast.error(`The move wasn't saved. ${error.message}`);
    },
  });

  return (dealId: number, stage: Stage, index: number) => {
    const previous = client.getQueryData<Board>(KEY);
    if (!previous) return;
    // A fetch still on its way would bring back the old order.
    client.cancelQueries({ queryKey: KEY });
    const next = moveCard(previous, dealId, stage, index, today());
    client.setQueryData(KEY, next);
    save.mutate({ move: { id: dealId, stage, ...neighbours(next, dealId, stage) }, previous });
  };
}
