import { describe, expect, test } from "vitest";
import type { Stage } from "../deals/stages";
import { revision } from "../../test/records";
import { type Board, type Card, moveCard, neighbours, totals, undoMove } from "./board";

let id = 0;
function card(name: string, stage: Stage, value: number, probability: number): Card {
  id += 1;
  return {
    ...revision,
    id,
    name,
    stage,
    probability,
    value_cents: value * 100,
    expected_cents: value * probability,
    close_date: "2026-09-01",
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    position: id,
  };
}

const a = card("a", "new", 1_000, 5);
const b = card("b", "new", 2_000, 5);
const c = card("c", "new", 3_000, 5);
const x = card("x", "proposal", 4_000, 40);
const w = card("w", "won", 5_000, 100);
const l = card("l", "lost", 6_000, 0);

const board: Board = {
  columns: [
    { stage: "new", deals: [a, b, c] },
    { stage: "qualified", deals: [] },
    { stage: "proposal", deals: [x] },
    { stage: "negotiation", deals: [] },
    { stage: "won", deals: [w] },
    { stage: "lost", deals: [l] },
  ],
};

const names = (of: Board, stage: Stage) =>
  of.columns.find((column) => column.stage === stage)!.deals.map((d) => d.name);

test("open totals and expected revenue leave out Won and Lost", () => {
  expect(totals(board).open).toEqual({ count: 4, value_cents: 10_000_00, expected_cents: 1_900_00 });
  expect(totals(board).byStage.new).toEqual({ count: 3, value_cents: 6_000_00, expected_cents: 300_00 });
  expect(totals(board).byStage.won).toEqual({ count: 1, value_cents: 5_000_00, expected_cents: 5_000_00 });
});

test("moving a card changes its stage, probability, order and every total", () => {
  const next = moveCard(board, b.id, "proposal", 0, "2026-06-15");

  expect(names(next, "new")).toEqual(["a", "c"]);
  expect(names(next, "proposal")).toEqual(["b", "x"]);
  expect(next.columns[2].deals[0]).toMatchObject({ stage: "proposal", probability: 40, expected_cents: 800_00 });
  expect(totals(next).byStage.new).toEqual({ count: 2, value_cents: 4_000_00, expected_cents: 200_00 });
  expect(totals(next).byStage.proposal).toEqual({ count: 2, value_cents: 6_000_00, expected_cents: 2_400_00 });
  expect(totals(next).open).toEqual({ count: 4, value_cents: 10_000_00, expected_cents: 2_600_00 });
});

test("closing a card takes it out of the open totals and dates it today", () => {
  const next = moveCard(board, a.id, "won", 1, "2026-06-15");

  expect(names(next, "won")).toEqual(["w", "a"]);
  expect(next.columns[4].deals[1]).toMatchObject({ probability: 100, close_date: "2026-06-15" });
  expect(totals(next).open).toEqual({ count: 3, value_cents: 9_000_00, expected_cents: 1_850_00 });
});

test("moving within a column keeps the probability", () => {
  const typed = { ...a, probability: 33 };
  const own: Board = { columns: [{ stage: "new", deals: [typed, b] }] };

  const next = moveCard(own, a.id, "new", 1, "2026-06-15");

  expect(names(next, "new")).toEqual(["b", "a"]);
  expect(next.columns[0].deals[1]).toMatchObject({ probability: 33, close_date: "2026-09-01" });
});

test("the board before the move is untouched, so it can be put back", () => {
  const before = structuredClone(board);

  moveCard(board, b.id, "won", 0, "2026-06-15");

  expect(board).toEqual(before);
});

test("undoing a failed move puts that card back as it was and keeps a later move", () => {
  const first = moveCard(board, b.id, "won", 0, "2026-06-15");
  const second = moveCard(first, x.id, "new", 0, "2026-06-15");

  // The first save fails while the second is on its way.
  const undone = undoMove(second, board, b.id);

  expect(names(undone, "new")).toEqual(["x", "a", "b", "c"]);
  expect(names(undone, "won")).toEqual(["w"]);
  expect(undone.columns[0].deals[2]).toBe(b);
});

test("undoing the only move puts the board back exactly as it was", () => {
  const moved = moveCard(board, c.id, "proposal", 1, "2026-06-15");

  expect(undoMove(moved, board, c.id)).toEqual(board);
});

describe("the neighbours of a drop", () => {
  test.each([
    ["top", "new", 0, { before_id: null, after_id: a.id }],
    ["middle", "new", 1, { before_id: a.id, after_id: b.id }],
    ["bottom", "new", 3, { before_id: c.id, after_id: null }],
    ["empty column", "qualified", 0, { before_id: null, after_id: null }],
  ] as const)("%s", (_, stage, index, expected) => {
    const moved = moveCard(board, x.id, stage, index, "2026-06-15");

    expect(neighbours(moved, x.id, stage)).toEqual(expected);
  });
});
