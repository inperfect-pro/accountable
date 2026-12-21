import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { Placeholder } from "./Placeholder";

test("a placeholder page shows its title as the heading", () => {
  render(<Placeholder title="Page not found" />);

  expect(screen.getByRole("heading", { name: "Page not found", level: 1 })).toBeVisible();
});
