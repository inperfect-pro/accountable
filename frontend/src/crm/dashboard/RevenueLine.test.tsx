import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, onTestFinished, test, vi } from "vitest";
import type { Month } from "./api";
import { RevenueLine } from "./RevenueLine";

/** Twelve months of 2026, with the revenue won in each, in dollars. */
const year = (...dollars: number[]): Month[] =>
  dollars.map((amount, index) => ({
    month: `2026-${String(index + 1).padStart(2, "0")}`,
    revenue_cents: amount * 100,
    won: 0,
    lost: 0,
  }));

const label = () => document.querySelector<SVGTextElement>(".chart-label")!;

test("the Table view lists the revenue won in each month", async () => {
  const user = userEvent.setup();
  render(<RevenueLine months={year(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1_200, 300)} />);

  await user.click(screen.getByRole("button", { name: "Table" }));

  const rows = screen.getAllByRole("row").map((row) => row.textContent);
  expect(rows[0]).toBe("MonthRevenue won");
  expect(rows.at(-2)).toBe("November 2026$1,200");
  expect(rows.at(-1)).toBe("December 2026$300");
});

test("only the latest month is labelled, under its point when the line comes down to it", () => {
  render(<RevenueLine months={year(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1_200, 800)} />);

  expect(label()).toHaveTextContent("$800");
  expect(label()).toHaveAttribute("text-anchor", "end");
  expect(document.querySelectorAll(".chart-label")).toHaveLength(1);
});

test("the latest month's label sits beside a point too low to go under", async () => {
  // The label needs room to the right, which jsdom's unmeasured chart doesn't have: give it a width.
  vi.stubGlobal(
    "ResizeObserver",
    class {
      callback: () => void;
      constructor(callback: () => void) {
        this.callback = callback;
      }
      observe() {
        this.callback();
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
  vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(240);
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  render(<RevenueLine months={year(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1_200, 0)} />);

  await waitFor(() => expect(label()).toHaveTextContent("$0"));
  expect(label()).toHaveAttribute("text-anchor", "start");
});

test("with nothing won the chart still draws, up to $1,000", () => {
  render(<RevenueLine months={year(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)} />);

  expect(label()).toHaveTextContent("$0");
  expect(screen.getByText("$1K")).toBeInTheDocument();
});

test("the keyboard shows a month's revenue in a tooltip", async () => {
  const user = userEvent.setup();
  render(<RevenueLine months={year(100, 200, 300, 400, 500, 600, 700, 800, 900, 1_000, 1_100, 1_200)} />);

  screen.getByRole("application").focus();
  await user.keyboard("{ArrowRight}");

  expect(await screen.findByRole("tooltip")).toHaveTextContent(/^\w+ 2026Revenue won\$[\d,]+$/);
});

test("the marks on the chosen month take their colors from tokens, not from the chart library", async () => {
  const user = userEvent.setup();
  render(<RevenueLine months={year(100, 200, 300, 400, 500, 600, 700, 800, 900, 1_000, 1_100, 1_200)} />);

  screen.getByRole("application").focus();
  await user.keyboard("{ArrowRight}");
  await screen.findByRole("tooltip");

  expect(document.querySelector(".recharts-tooltip-cursor")).toHaveAttribute("stroke", "var(--chart-cursor)");
  expect(document.querySelector(".recharts-active-dot circle")).toHaveAttribute("stroke", "var(--surface)");
});

test("the axis labels take their color from a token, not from the chart library", () => {
  render(<RevenueLine months={year(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1_200, 800)} />);

  for (const label of ["Jan", "$0"]) {
    expect(screen.getByText(label, { selector: "tspan" }).closest("text")!.style.fill).toBe("var(--axis-ink)");
  }
});
