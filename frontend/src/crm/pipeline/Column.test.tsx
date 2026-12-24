import { DragDropContext } from "@hello-pangea/dnd";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { expect, test, vi } from "vitest";
import type { Deal } from "../deals/api";
import type { Stage } from "../deals/stages";
import { revision } from "../../test/records";
import { Column } from "./Column";

let next = 0;
function deal(name: string, stage: Stage): Deal {
  next += 1;
  return {
    ...revision,
    id: next,
    name,
    stage,
    probability: 40,
    value_cents: 1_000_00,
    expected_cents: 400_00,
    close_date: "2099-09-01",
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    position: next,
  };
}

function show(props: Partial<ComponentProps<typeof Column>> = {}) {
  const deals = [deal("Harbor pilot", "proposal"), deal("Cedar rollout", "proposal")];
  const onAdd = vi.fn();
  const onOpen = vi.fn();
  render(
    <DragDropContext onDragEnd={() => {}}>
      <Column
        column={{ stage: "proposal", deals }}
        totals={{ count: 2, value_cents: 2_000_00, expected_cents: 800_00 }}
        onAdd={onAdd}
        onOpen={onOpen}
        {...props}
      />
    </DragDropContext>,
  );
  return { deals, onAdd, onOpen };
}

/** The element the drag library moves: the card's outermost box. */
const draggable = (name: string) => screen.getByText(name).closest<HTMLElement>("[data-rfd-draggable-id]")!;

test("a column shows its stage, totals and cards, and adds a deal", async () => {
  const user = userEvent.setup();
  const { onAdd, onOpen, deals } = show();

  const column = screen.getByRole("region", { name: "Proposal" });
  expect(column).toHaveTextContent("Proposal2$2,000Expected $800");
  expect(screen.queryByText("No deals at this stage yet.")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Add deal" }));
  expect(onAdd).toHaveBeenCalledOnce();

  await user.click(screen.getByText("Cedar rollout"));
  expect(onOpen).toHaveBeenCalledWith(deals[1].id);
});

test("a closed column shows the last 30 days, and an empty one says so", () => {
  show({ column: { stage: "lost", deals: [] }, totals: { count: 0, value_cents: 0, expected_cents: 0 } });

  expect(screen.getByRole("region", { name: "Lost" })).toHaveTextContent("Lost0$0Last 30 days");
  expect(screen.getByText("No deals at this stage yet.")).toBeVisible();
});

test("while a card is dragged out, the cards below its old place stay put", () => {
  show({ gap: { index: 0, top: 0, height: 92 }, slot: { top: 0, height: 92 } });

  expect(draggable("Harbor pilot").style.transform).toBe("");
  // The card's height and the space under it.
  expect(draggable("Cedar rollout")).toHaveStyle({ transform: "translate(0px, 100px)" });
  expect(document.querySelector("[data-gap]")).toHaveStyle({ top: "0px", height: "92px" });
});
