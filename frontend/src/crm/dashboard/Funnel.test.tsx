import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { Funnel } from "./Funnel";

test("a funnel with no recent deals says so", () => {
  const bands = (["new", "qualified", "proposal", "negotiation", "won"] as const).map((stage) => ({
    stage,
    count: 0,
    value_cents: 0,
    share: null,
  }));
  render(<Funnel bands={bands} />);

  expect(screen.getByText("No deals created in the last 12 months.")).toBeVisible();
});
