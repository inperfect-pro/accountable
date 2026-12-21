import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import { ChartCard } from "./ChartCard";

test("the Table toggle shows the chart's numbers", async () => {
  const user = userEvent.setup();
  render(
    <ChartCard
      title="Revenue won"
      table={{
        columns: ["Month", "Revenue"],
        rows: [
          ["May 2026", "$1,200"],
          ["June 2026", "$300"],
        ],
      }}
    >
      <div>the chart</div>
    </ChartCard>,
  );
  expect(screen.getByText("the chart")).toBeVisible();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();

  await user.click(screen.getByRole("button", { name: "Table" }));

  expect(screen.queryByText("the chart")).not.toBeInTheDocument();
  expect(screen.getAllByRole("row").map((row) => row.textContent)).toEqual([
    "MonthRevenue",
    "May 2026$1,200",
    "June 2026$300",
  ]);

  await user.click(screen.getByRole("button", { name: "Chart" }));
  expect(screen.getByText("the chart")).toBeVisible();
});
