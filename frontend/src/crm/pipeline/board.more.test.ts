import { expect, test } from "vitest";
import type { Stage } from "../deals/stages";
import { revision } from "../../test/records";
import { type Board, type Card, moveCard, undoMove } from "./board";

let id = 100;
function card(name: string, stage: Stage): Card {
  id += 1;
  return {
    ...revision,
    id,
    name,
    stage,
    probability: 5,
    value_cents: 100_00,
    expected_cents: 5_00,
    close_date: "2026-09-01",
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    position: id,
  };
}

const a = card("a", "new");
const b = card("b", "new");
const c = card("c", "new");

const board: Board = {
  columns: [
    { stage: "new", deals: [a, b, c] },
    { stage: "won", deals: [] },
  ],
};

const names = (of: Board, stage: Stage) =>
  of.columns.find((column) => column.stage === stage)!.deals.map((deal) => deal.name);

test("moving a card that isn't on the board changes nothing", () => {
  expect(moveCard(board, 9_999, "won", 0, "2026-06-15")).toBe(board);
});

test("undoing the move of a card that wasn't on the board changes nothing", () => {
  expect(undoMove(board, board, 9_999)).toBe(board);
});

test("an undone card goes over the nearest card below it when those above have moved away", () => {
  // b fails to save; a moved to Won meanwhile.
  const movedB = moveCard(board, b.id, "won", 0, "2026-06-15");
  const movedA = moveCard(movedB, a.id, "won", 1, "2026-06-15");

  const undone = undoMove(movedA, board, b.id);

  expect(names(undone, "new")).toEqual(["b", "c"]);
  expect(names(undone, "won")).toEqual(["a"]);
});

test("an undone card keeps its place when every card around it has moved away", () => {
  const movedC = moveCard(board, c.id, "won", 0, "2026-06-15");
  const movedA = moveCard(movedC, a.id, "won", 0, "2026-06-15");
  const movedB = moveCard(movedA, b.id, "won", 0, "2026-06-15");

  const undone = undoMove(movedB, movedA, b.id);

  expect(names(undone, "new")).toEqual(["b"]);
  expect(names(undone, "won")).toEqual(["a", "c"]);
});
