import { screen, within } from "@testing-library/react";
import { expect, test } from "vitest";
import { renderApp } from "../../test/app";
import { revision } from "../../test/records";
import type { Deal } from "./api";
import { DealList } from "./DealList";

const deal = (id: number, name: string, changes: Partial<Deal> = {}): Deal => ({
  ...revision,
  id,
  name,
  organization_id: 1,
  organization_name: "Atlas Dental Group",
  contact_id: null,
  contact_name: null,
  stage: "qualified",
  value_cents: 980_000,
  probability: 20,
  expected_cents: 196_000,
  close_date: "2099-07-04",
  position: 0,
  ...changes,
});

test("lists each deal with a link, its stage, value and close date", () => {
  renderApp(
    <DealList deals={[deal(1, "Renewal"), deal(2, "Expansion", { stage: "proposal", close_date: "2020-02-01" })]} />,
  );

  const items = screen.getAllByRole("listitem");
  expect(items).toHaveLength(2);
  expect(within(items[0]).getByRole("link", { name: "Renewal" })).toHaveAttribute("href", "/deals/1");
  expect(within(items[0]).getByText("Qualified")).toBeVisible();
  expect(within(items[0]).getByText("$9,800")).toBeVisible();
  expect(within(items[0]).getByText("Jul 4, 2099")).toBeVisible();
  expect(within(items[0]).queryByText("Late")).not.toBeInTheDocument();
  expect(within(items[1]).getByText("Proposal")).toBeVisible();
  expect(within(items[1]).getByText("Late")).toBeVisible();
});

test("with no deals, says so", () => {
  renderApp(<DealList deals={[]} />);

  expect(screen.getByText("No deals yet.")).toBeVisible();
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
});
