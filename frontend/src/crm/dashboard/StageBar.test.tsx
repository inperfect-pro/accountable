import { fireEvent, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderApp } from "../../test/app";
import type { StageTotals } from "./api";
import { StageBar } from "./StageBar";

const stages: StageTotals[] = [
  { stage: "new", count: 2, value_cents: 4_000_00, expected_cents: 200_00 },
  { stage: "qualified", count: 1, value_cents: 2_000_00, expected_cents: 400_00 },
  { stage: "proposal", count: 0, value_cents: 0, expected_cents: 0 },
  { stage: "negotiation", count: 1, value_cents: 2_000_00, expected_cents: 1_400_00 },
];

const segment = (stage: string) => document.querySelector(`[data-segment="${stage}"]`)!;

test("each open stage shows its value, deals and expected revenue", () => {
  renderApp(<StageBar stages={stages} />);

  expect(screen.getByRole("heading", { name: "Pipeline by stage" })).toBeVisible();
  const notes = screen.getAllByText(/exp\.$/).map((note) => note.textContent);
  expect(notes).toEqual(["2 deals · $200 exp.", "1 deal · $400 exp.", "0 deals · $0 exp.", "1 deal · $1,400 exp."]);
  expect(screen.getByText("$4,000")).toBeVisible();
  expect(screen.getByRole("link", { name: "Open pipeline" })).toHaveAttribute("href", "/pipeline");
  expect(screen.getByRole("link", { name: "Open the pipeline" })).toHaveAttribute("href", "/pipeline");
});

test("hovering a segment shows its figures, and leaving hides them", () => {
  renderApp(<StageBar stages={stages} />);
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

  fireEvent.mouseEnter(segment("qualified"));

  const tooltip = screen.getByRole("tooltip");
  expect(tooltip).toHaveTextContent("QualifiedValue$2,000Expected$400Deals1");
  // Centred over the segment, which runs from half way to three quarters of the bar.
  expect(tooltip.parentElement).toHaveStyle({ left: "62.5%" });

  fireEvent.mouseLeave(segment("qualified"));
  expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
});

test("a pipeline with nothing in it still shows a tooltip, at the start", () => {
  const empty = stages.map((stage) => ({ ...stage, count: 0, value_cents: 0, expected_cents: 0 }));
  renderApp(<StageBar stages={empty} />);

  fireEvent.mouseEnter(segment("new"));

  expect(screen.getByRole("tooltip").parentElement).toHaveStyle({ left: "0%" });
});

test("the Table view lists each stage's figures", async () => {
  const { user } = renderApp(<StageBar stages={stages} />);

  await user.click(screen.getByRole("button", { name: "Table" }));

  expect(screen.getAllByRole("row").map((row) => row.textContent)).toEqual([
    "StageDealsValueExpected revenue",
    "New2$4,000$200",
    "Qualified1$2,000$400",
    "Proposal0$0$0",
    "Negotiation1$2,000$1,400",
  ]);
});
