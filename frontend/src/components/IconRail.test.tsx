import { render, screen } from "@testing-library/react";
import { LayoutDashboard, Tag } from "lucide-react";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { IconRail } from "./IconRail";

const items = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/deals", label: "Deals", icon: Tag },
];

test("links to every section and marks the one that is open", () => {
  render(
    <MemoryRouter initialEntries={["/deals/4"]}>
      <IconRail items={items} />
    </MemoryRouter>,
  );

  expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/");
  expect(screen.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  expect(screen.getByRole("link", { name: "Deals" })).toHaveAttribute("aria-current", "page");
});

test("the mode toggle is on the rail, outside the sections", () => {
  render(
    <MemoryRouter>
      <IconRail items={items} />
    </MemoryRouter>,
  );

  const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
  expect(screen.getByRole("complementary")).toContainElement(toggle);
  expect(screen.getByRole("navigation", { name: "Sections" })).not.toContainElement(toggle);
});
