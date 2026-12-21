import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { failure, renderApp, stubServer } from "../../test/app";
import type { Activity } from "./api";
import { Timeline } from "./Timeline";

afterEach(() => {
  vi.unstubAllGlobals();
});

const nora = { kind: "contact" as const, id: 7, name: "Nora Quinn", organization_name: "Atlas Dental Group" };
const renewal = { kind: "deal" as const, id: 3, name: "Renewal", organization_name: "Atlas Dental Group" };

const entry = (id: number, changes: Partial<Activity> = {}): Activity => ({
  id,
  type: "note",
  record: nora,
  description: `Entry ${id}`,
  happened_at: "2026-06-15T09:30:00Z",
  follow_up_date: null,
  done: false,
  ...changes,
});

const item = (text: string) => screen.getByText(text).closest("li")!;

test("with no entries, says nothing is logged yet", () => {
  renderApp(<Timeline entries={[]} />);

  expect(screen.getByText("Nothing logged yet.")).toBeVisible();
});

test("names the record of entries from elsewhere, but not the page's own", () => {
  renderApp(
    <Timeline
      entries={[entry(1, { description: "On Nora" }), entry(2, { description: "On the deal", record: renewal })]}
      own={{ kind: "contact", id: 7 }}
    />,
  );

  expect(within(item("On Nora")).queryByRole("link")).not.toBeInTheDocument();
  expect(within(item("On the deal")).getByRole("link", { name: "Renewal" })).toHaveAttribute("href", "/deals/3");
});

test("without a page record, every entry names its record", () => {
  renderApp(<Timeline entries={[entry(1, { description: "On Nora", type: "email" })]} />);

  const one = item("On Nora");
  expect(within(one).getByRole("link", { name: "Nora Quinn" })).toHaveAttribute("href", "/contacts/7");
  expect(within(one).getByText("Email")).toBeVisible();
  expect(within(one).getByRole("button", { name: "Edit email" })).toBeVisible();
});

test("a follow-up past its date is overdue; a done one isn't, and can't be marked done again", () => {
  renderApp(
    <Timeline
      entries={[
        entry(1, { description: "Late one", follow_up_date: "2020-03-02" }),
        entry(2, { description: "Done one", follow_up_date: "2020-03-02", done: true }),
        entry(3, { description: "Later one", follow_up_date: "2099-03-02" }),
      ]}
    />,
  );

  const late = item("Late one");
  expect(within(late).getByText("Overdue")).toBeVisible();
  expect(within(late).getByText("Mar 2, 2020")).toBeVisible();
  expect(within(late).getByRole("button", { name: /Mark done/ })).toBeVisible();

  const done = item("Done one");
  expect(within(done).getByText("Done")).toBeVisible();
  expect(within(done).queryByText("Overdue")).not.toBeInTheDocument();
  expect(within(done).queryByRole("button", { name: /Mark done/ })).not.toBeInTheDocument();

  const later = item("Later one");
  expect(within(later).queryByText("Overdue")).not.toBeInTheDocument();
  expect(within(later).getByRole("button", { name: /Mark done/ })).toBeVisible();
});

test("a stage change can't be edited, deleted or marked done, and isn't labelled with a type", () => {
  renderApp(
    <Timeline
      entries={[entry(1, { type: "stage_change", record: renewal, description: "Moved from New to Qualified" })]}
      own={{ kind: "deal", id: 3 }}
    />,
  );

  const change = item("Moved from New to Qualified");
  expect(within(change).queryByRole("button")).not.toBeInTheDocument();
  expect(within(change).queryByText("Stage change")).not.toBeInTheDocument();
});

test("marking a follow-up done saves it and says so", async () => {
  const calls = stubServer({ "PATCH /activities/1": { ...entry(1), done: true } });
  const { user } = renderApp(<Timeline entries={[entry(1, { type: "call", follow_up_date: "2099-03-02" })]} />);

  await user.click(screen.getByRole("button", { name: /Mark done/ }));

  expect(await screen.findByText("Marked done")).toBeVisible();
  expect(calls).toMatchObject([{ method: "PATCH", path: "/activities/1", body: { done: true } }]);
});

test("a follow-up that couldn't be marked done says why", async () => {
  stubServer({ "PATCH /activities/1": failure(404, { form: "This activity no longer exists." }) });
  const { user } = renderApp(<Timeline entries={[entry(1, { follow_up_date: "2099-03-02" })]} />);

  await user.click(screen.getByRole("button", { name: /Mark done/ }));

  expect(await screen.findByText("It wasn't marked done. This activity no longer exists.")).toBeVisible();
});

test("deleting an entry asks first, then deletes it and says so", async () => {
  const calls = stubServer({ "DELETE /activities/2": () => undefined });
  const { user } = renderApp(<Timeline entries={[entry(1), entry(2, { type: "call" })]} />);

  await user.click(screen.getByRole("button", { name: "Delete call" }));
  const dialog = screen.getByRole("dialog", { name: "Delete this call?" });
  expect(within(dialog).getByText("It will be removed from the timeline.")).toBeVisible();
  await user.click(within(dialog).getByRole("button", { name: "Delete" }));

  expect(await screen.findByText("Activity deleted")).toBeVisible();
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls).toMatchObject([{ method: "DELETE", path: "/activities/2" }]);
});

test("a delete can be cancelled without asking the server", async () => {
  const calls = stubServer({});
  const { user } = renderApp(<Timeline entries={[entry(1)]} />);

  await user.click(screen.getByRole("button", { name: "Delete note" }));
  await user.click(screen.getByRole("button", { name: "Cancel" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls).toEqual([]);
});

test("editing an entry opens it in the form and saves only its own details", async () => {
  const calls = stubServer({ "PATCH /activities/1": ({ body }) => ({ ...entry(1), ...(body as object) }) });
  const { user } = renderApp(<Timeline entries={[entry(1, { description: "Sent the quote" })]} />);

  await user.click(screen.getByRole("button", { name: "Edit note" }));
  const form = await screen.findByRole("dialog", { name: "Edit activity" });
  const description = within(form).getByLabelText("Description");
  expect(description).toHaveValue("Sent the quote");
  await user.clear(description);
  await user.type(description, "Sent the revised quote");
  await user.click(within(form).getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Activity saved")).toBeVisible();
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(calls).toHaveLength(1);
  expect(calls[0]).toMatchObject({ method: "PATCH", path: "/activities/1" });
  expect(calls[0].body).toMatchObject({ type: "note", description: "Sent the revised quote", follow_up_date: null });
  expect(calls[0].body).not.toHaveProperty("contact_id");
});

test("an edit that fails keeps the form open and says why", async () => {
  stubServer({ "PATCH /activities/1": failure(404, { form: "This activity no longer exists." }) });
  const { user } = renderApp(<Timeline entries={[entry(1, { description: "Sent the quote" })]} />);

  await user.click(screen.getByRole("button", { name: "Edit note" }));
  const form = await screen.findByRole("dialog", { name: "Edit activity" });
  await user.click(within(form).getByRole("button", { name: "Save" }));

  expect(await within(form).findByText("This activity no longer exists.")).toBeVisible();
  expect(form).toBeVisible();
});
