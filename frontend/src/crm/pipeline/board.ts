/** The board in the browser: its totals, and what a dropped card changes. */

import type { Deal } from "../deals/api";
import { isOpen, type Stage, USUAL_PROBABILITY } from "../deals/stages";

export type Card = Deal;
export type Column = { stage: Stage; deals: Card[] };
export type Board = { columns: Column[] };

export type Totals = { count: number; value_cents: number; expected_cents: number };

function sum(cards: Card[]): Totals {
  return {
    count: cards.length,
    value_cents: cards.reduce((total, card) => total + card.value_cents, 0),
    expected_cents: cards.reduce((total, card) => total + card.expected_cents, 0),
  };
}

/** Each column's totals, and those of the open deals together. Worked out from the cards. */
export function totals(board: Board) {
  return {
    open: sum(board.columns.filter((column) => isOpen(column.stage)).flatMap((column) => column.deals)),
    byStage: Object.fromEntries(board.columns.map((column) => [column.stage, sum(column.deals)])) as Record<
      Stage,
      Totals
    >,
  };
}

/** A card as the server will have it once it is in another stage. */
function inStage(card: Card, stage: Stage, today: string): Card {
  if (card.stage === stage) return card;
  const probability = USUAL_PROBABILITY[stage];
  return {
    ...card,
    stage,
    probability,
    // Rounded to the cent, as the server does.
    expected_cents: Math.round((card.value_cents * probability) / 100),
    close_date: isOpen(stage) ? card.close_date : today,
  };
}

/** A new board with the card at `index` of the `stage` column. The old one is left as it was. */
export function moveCard(board: Board, dealId: number, stage: Stage, index: number, today: string): Board {
  const card = board.columns.flatMap((column) => column.deals).find((deal) => deal.id === dealId);
  if (!card) return board;
  return {
    columns: board.columns.map((column) => {
      const without = column.deals.filter((deal) => deal.id !== dealId);
      if (column.stage === stage) {
        return { ...column, deals: without.toSpliced(index, 0, inStage(card, stage, today)) };
      }
      return without.length === column.deals.length ? column : { ...column, deals: without };
    }),
  };
}

/**
 * Puts one card back as it was in `before`, the board from just before its move,
 * and keeps every other card where it is now, so a later move stays on screen.
 */
export function undoMove(board: Board, before: Board, dealId: number): Board {
  const from = before.columns.find((column) => column.deals.some((deal) => deal.id === dealId));
  if (!from) return board;
  const index = from.deals.findIndex((deal) => deal.id === dealId);
  const card = from.deals[index];

  /** Where the card goes: under the nearest card that was above it, else over the nearest that was below. */
  function placeIn(cards: Card[]): number {
    const at = (id: number) => cards.findIndex((deal) => deal.id === id);
    for (const above of from!.deals.slice(0, index).reverse()) {
      if (at(above.id) >= 0) return at(above.id) + 1;
    }
    for (const below of from!.deals.slice(index + 1)) {
      if (at(below.id) >= 0) return at(below.id);
    }
    return Math.min(index, cards.length);
  }

  return {
    columns: board.columns.map((column) => {
      const without = column.deals.filter((deal) => deal.id !== dealId);
      if (column.stage === from.stage) return { ...column, deals: without.toSpliced(placeIn(without), 0, card) };
      return without.length === column.deals.length ? column : { ...column, deals: without };
    }),
  };
}

/** The cards above and below a card, which tell the server where it was dropped. */
export function neighbours(board: Board, dealId: number, stage: Stage) {
  const cards = board.columns.find((column) => column.stage === stage)!.deals;
  const index = cards.findIndex((card) => card.id === dealId);
  return { before_id: cards[index - 1]?.id ?? null, after_id: cards[index + 1]?.id ?? null };
}
