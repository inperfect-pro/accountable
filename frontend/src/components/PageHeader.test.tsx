import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { EmptyState } from "./EmptyState";
import { PageHeader } from "./PageHeader";
import { Tag } from "./Tag";

test("a page header has a title, and a subtitle and actions when given", () => {
  render(
    <PageHeader title="Contacts" subtitle="42 contacts">
      <button type="button">New contact</button>
    </PageHeader>,
  );
  expect(screen.getByRole("heading", { level: 1, name: "Contacts" })).toBeVisible();
  expect(screen.getByText("42 contacts")).toBeVisible();
  expect(screen.getByRole("button", { name: "New contact" })).toBeVisible();
});

test("a page header can be just a title", () => {
  render(<PageHeader title="Pipeline" />);
  expect(screen.getByRole("banner")).toHaveTextContent(/^Pipeline$/);
});

test("an empty state says why, and can offer a way on", () => {
  render(
    <EmptyState message="No deals yet.">
      <button type="button">New deal</button>
    </EmptyState>,
  );
  expect(screen.getByText("No deals yet.")).toBeVisible();
  expect(screen.getByRole("button", { name: "New deal" })).toBeVisible();
});

test("a tag shows its text", () => {
  render(<Tag>Overdue</Tag>);
  expect(screen.getByText("Overdue")).toBeVisible();
});
