import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, test } from "vitest";
import { OrganizationIcon, PipelineIcon } from "../navIcons";
import { AppShell } from "./AppShell";

test("the shell puts the rail beside the page", () => {
  render(
    <MemoryRouter initialEntries={["/pipeline"]}>
      <AppShell
        items={[
          { path: "/pipeline", label: "Pipeline", icon: PipelineIcon },
          { path: "/organizations", label: "Organizations", icon: OrganizationIcon },
        ]}
      >
        <h1>The page</h1>
      </AppShell>
    </MemoryRouter>,
  );

  expect(within(screen.getByRole("main")).getByRole("heading", { name: "The page" })).toBeVisible();
  const rail = screen.getByRole("navigation", { name: "Sections" });
  expect(within(rail).getByRole("link", { name: "Pipeline" })).toHaveAttribute("aria-current", "page");
  expect(within(rail).getByRole("link", { name: "Organizations" })).toHaveAttribute("href", "/organizations");
  // Each section has its icon.
  expect(rail.querySelectorAll("svg.lucide-pipeline, svg.lucide-organization")).toHaveLength(2);
});
