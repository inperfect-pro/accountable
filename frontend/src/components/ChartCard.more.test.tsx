import { render, screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { ChartCard, ChartTooltip } from "./ChartCard";

const table = { columns: ["Stage", "Value"], rows: [["New", "$1,000"]] };

test("a card shows its subtitle and action beside the view toggle", () => {
  render(
    <ChartCard title="Deals won and lost" subtitle="By month" action={<span>Legend</span>} table={table}>
      <div>the chart</div>
    </ChartCard>,
  );

  const card = screen.getByRole("region", { name: "Deals won and lost" });
  expect(within(card).getByText("By month")).toBeVisible();
  expect(within(card).getByText("Legend")).toBeVisible();
  expect(within(card).getByRole("group", { name: "Deals won and lost view" })).toBeVisible();
  expect(within(card).getByRole("button", { name: "Chart" })).toHaveAttribute("aria-pressed", "true");
  expect(within(card).getByRole("button", { name: "Table" })).toHaveAttribute("aria-pressed", "false");
});

test("a bare card has no panel and no subtitle", () => {
  render(
    <ChartCard title="Pipeline by stage" table={table} bare>
      <div>the chart</div>
    </ChartCard>,
  );

  const card = screen.getByRole("region", { name: "Pipeline by stage" });
  expect(card).not.toHaveClass("panel");
  expect(card.querySelectorAll("p")).toHaveLength(0);
});

test("a tooltip shows its title and each line, with a color key where given", () => {
  render(
    <ChartTooltip
      title="June 2026"
      lines={[
        { label: "Won", value: "4", color: "red" },
        { label: "Lost", value: "2" },
      ]}
    />,
  );

  const tooltip = screen.getByRole("tooltip");
  expect(tooltip).toHaveTextContent("June 2026Won4Lost2");
  expect(tooltip.querySelectorAll("i")).toHaveLength(1);
  expect(tooltip.querySelector("i")).toHaveStyle({ backgroundColor: "rgb(255, 0, 0)" });
});
