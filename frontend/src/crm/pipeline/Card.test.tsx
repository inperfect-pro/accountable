import { DragDropContext, Droppable } from "@hello-pangea/dnd";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { addDays, today } from "../../lib/dates";
import { revision } from "../../test/records";
import type { Card as Deal } from "./board";
import { Card } from "./Card";

const renewal: Deal = {
  ...revision,
  id: 4,
  name: "Atlas renewal",
  organization_id: 1,
  organization_name: "Atlas Dental Group",
  contact_id: null,
  contact_name: null,
  stage: "proposal",
  value_cents: 1_200_000,
  probability: 40,
  expected_cents: 480_000,
  close_date: addDays(today(), 30),
  position: 0,
};

function renderCard(deal: Deal, { held }: { held?: number } = {}) {
  const onOpen = vi.fn();
  const onDragEnd = vi.fn();
  const user = userEvent.setup();
  render(
    <DragDropContext onDragEnd={onDragEnd}>
      <Droppable droppableId="column">
        {(drop) => (
          <div ref={drop.innerRef} {...drop.droppableProps}>
            <Card deal={deal} index={0} held={held} onOpen={onOpen} />
            {drop.placeholder}
          </div>
        )}
      </Droppable>
    </DragDropContext>,
  );
  const card = screen.getByRole("button", { name: /Atlas renewal/ });
  return { card, onOpen, onDragEnd, user };
}

test("a card shows the deal's name, organization, value, probability and close date", () => {
  const { card } = renderCard(renewal);

  expect(within(card).getByRole("heading", { name: "Atlas renewal", hidden: true })).toBeInTheDocument();
  expect(card).toHaveTextContent("Atlas Dental Group");
  expect(card).toHaveTextContent("$12,000");
  expect(card).toHaveTextContent("40%");
  expect(card).not.toHaveTextContent("Late");
});

test("an open deal past its close date is tagged Late", () => {
  const { card } = renderCard({ ...renewal, close_date: addDays(today(), -1) });

  expect(card).toHaveTextContent("Late");
});

test("a closed deal shows no probability, and isn't late", () => {
  const { card } = renderCard({ ...renewal, stage: "lost", close_date: addDays(today(), -1) });

  expect(card).not.toHaveTextContent("40%");
  expect(card).not.toHaveTextContent("Late");
});

test("clicking a card, or pressing Enter on it, opens the deal", async () => {
  const { card, onOpen, user } = renderCard(renewal);

  await user.click(card);
  expect(onOpen).toHaveBeenLastCalledWith(4);

  card.focus();
  await user.keyboard("{Enter}");
  expect(onOpen).toHaveBeenCalledTimes(2);

  await user.keyboard("a");
  expect(onOpen).toHaveBeenCalledTimes(2);
});

test("a card can be picked up and dropped with the keyboard, and Enter then doesn't open the deal", () => {
  const { card, onOpen, onDragEnd } = renderCard(renewal);
  card.focus();

  fireEvent.keyDown(card, { key: " ", code: "Space", keyCode: 32 });
  fireEvent.keyDown(card, { key: "Enter", code: "Enter", keyCode: 13 });
  fireEvent.keyDown(card, { key: " ", code: "Space", keyCode: 32 });

  expect(onOpen).not.toHaveBeenCalled();
  expect(onDragEnd).toHaveBeenCalled();
});

test("a card held in place by the board is moved by that much", () => {
  const { card } = renderCard(renewal, { held: 24 });

  expect(card.style.transform).toBe("translate(0px, 24px)");
});
