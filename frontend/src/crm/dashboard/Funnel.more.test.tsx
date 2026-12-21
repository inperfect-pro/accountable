import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import type { FunnelBand } from "./api";
import { Funnel } from "./Funnel";

const bands: FunnelBand[] = [
  { stage: "new", count: 5, value_cents: 10_000_00, share: null },
  { stage: "qualified", count: 4, value_cents: 8_000_00, share: 0.8 },
  { stage: "proposal", count: 2, value_cents: 4_000_00, share: 0.5 },
  { stage: "negotiation", count: 1, value_cents: 2_000_00, share: 0.5 },
  { stage: "won", count: 1, value_cents: 1_000_00, share: 0.5 },
];

test("each band is labelled with its value and its share of the band before", () => {
  render(<Funnel bands={bands} />);

  const labels = screen.getAllByRole("listitem").map((item) => item.textContent);
  expect(labels).toEqual([
    "New5 deals$10,000",
    "Qualified80% of previous$8,000",
    "Proposal50% of previous$4,000",
    "Negotiation50% of previous$2,000",
    "Won50% of previous$1,000",
  ]);
});

test("the Table view lists each stage, with no share for the first", async () => {
  const user = userEvent.setup();
  render(<Funnel bands={bands} />);

  await user.click(screen.getByRole("button", { name: "Table" }));

  expect(screen.getAllByRole("row").map((row) => row.textContent)).toEqual([
    "StageDealsValueOf previous",
    "New5$10,000",
    "Qualified4$8,00080%",
    "Proposal2$4,00050%",
    "Negotiation1$2,00050%",
    "Won1$1,00050%",
  ]);
});

test("the keyboard shows a band's figures in a tooltip", async () => {
  const user = userEvent.setup();
  render(<Funnel bands={bands} />);

  screen.getByRole("application").focus();
  await user.keyboard("{ArrowRight}");

  expect(await screen.findByRole("tooltip")).toHaveTextContent(/^Reached \w+Value\$[\d,]+Deals\d$/);
});
