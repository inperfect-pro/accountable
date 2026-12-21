import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { ProbabilityPill } from "./ProbabilityPill";
import { StagePill } from "./StagePill";

test("a probability shows as a percentage, explained on hover", () => {
  render(<ProbabilityPill probability={40} />);

  expect(screen.getByTitle("Probability of close")).toHaveTextContent("40%");
});

test("a stage shows by its name", () => {
  render(<StagePill stage="negotiation" />);

  expect(screen.getByText("Negotiation")).toBeVisible();
});
