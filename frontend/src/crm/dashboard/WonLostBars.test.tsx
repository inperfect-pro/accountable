import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test } from "vitest";
import type { Month } from "./api";
import { WonLostBars } from "./WonLostBars";

const months: Month[] = Array.from({ length: 12 }, (_, index) => ({
  month: `2026-${String(index + 1).padStart(2, "0")}`,
  revenue_cents: 0,
  won: index === 11 ? 4 : 1,
  lost: index === 11 ? 2 : 0,
}));

test("the chart has a legend, and its Table view lists the deals won and lost each month", async () => {
  const user = userEvent.setup();
  render(<WonLostBars months={months} />);
  const card = screen.getByRole("region", { name: "Deals won and lost" });
  expect(within(card).getByText("By month, last 12 months")).toBeVisible();
  expect(within(card).getByText("Won")).toBeVisible();
  expect(within(card).getByText("Lost")).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Table" }));

  const rows = screen.getAllByRole("row").map((row) => row.textContent);
  expect(rows[0]).toBe("MonthWonLost");
  expect(rows[1]).toBe("January 202610");
  expect(rows.at(-1)).toBe("December 202642");
});

test("the keyboard shows a month's deals in a tooltip", async () => {
  const user = userEvent.setup();
  render(<WonLostBars months={months} />);

  screen.getByRole("application").focus();
  await user.keyboard("{ArrowRight}");

  expect(await screen.findByRole("tooltip")).toHaveTextContent(/^\w+ 2026Won\dLost\d$/);
});

test("a year with no closed deals still has a scale", () => {
  const empty = months.map((month) => ({ ...month, won: 0, lost: 0 }));
  render(<WonLostBars months={empty} />);

  expect(screen.getByText("3")).toBeInTheDocument();
});

test("the axis labels take their color from a token, not from the chart library", () => {
  render(<WonLostBars months={months} />);

  for (const label of ["Jan", "0"]) {
    expect(screen.getByText(label, { selector: "tspan" }).closest("text")!.style.fill).toBe("var(--axis-ink)");
  }
});

test("the box around the chosen month takes its colors from tokens, not from the chart library", async () => {
  const user = userEvent.setup();
  render(<WonLostBars months={months} />);

  screen.getByRole("application").focus();
  await user.keyboard("{ArrowRight}");
  await screen.findByRole("tooltip");

  const box = document.querySelector(".recharts-tooltip-cursor");
  expect(box).toHaveAttribute("fill", "var(--hover)");
  expect(box).toHaveAttribute("stroke", "var(--chart-cursor)");
});
