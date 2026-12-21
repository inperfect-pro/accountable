import { screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { renderApp } from "../test/app";
import { SlideOver } from "./SlideOver";

test("it shows its title and what is in it, as a dialog", () => {
  renderApp(
    <SlideOver title="New contact" onClose={() => {}}>
      <p>The form</p>
    </SlideOver>,
  );

  const dialog = screen.getByRole("dialog", { name: "New contact" });
  expect(dialog).toHaveTextContent("The form");
  expect(screen.getByRole("heading", { name: "New contact" })).toBeVisible();
});

test("the close button and Escape close it", async () => {
  const onClose = vi.fn();
  const { user } = renderApp(
    <SlideOver title="New contact" onClose={onClose}>
      <input aria-label="Name" />
    </SlideOver>,
  );

  await user.click(screen.getByRole("button", { name: "Close" }));
  expect(onClose).toHaveBeenCalledOnce();

  await user.keyboard("{Escape}");
  expect(onClose).toHaveBeenCalledTimes(2);
});

test("Escape in an open picker list closes the list, not the panel", async () => {
  const onClose = vi.fn();
  const { user } = renderApp(
    <SlideOver title="New deal" onClose={onClose}>
      <input aria-label="Organization" role="combobox" aria-expanded="true" aria-controls="list" />
      <ul id="list" />
    </SlideOver>,
  );

  await user.click(screen.getByRole("combobox", { name: "Organization" }));
  await user.keyboard("{Escape}");

  expect(onClose).not.toHaveBeenCalled();
});
