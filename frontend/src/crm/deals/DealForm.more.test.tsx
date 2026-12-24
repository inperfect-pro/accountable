import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { toISODate } from "../../lib/dates";
import { failure, page, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import type { Deal } from "./api";
import { DealForm } from "./DealForm";

afterEach(() => {
  vi.unstubAllGlobals();
});

const renewal: Deal = {
  ...revision,
  id: 4,
  name: "Renewal",
  organization_id: 1,
  organization_name: "Atlas Dental Group",
  contact_id: null,
  contact_name: null,
  stage: "proposal",
  value_cents: 500_050,
  probability: 40,
  expected_cents: 200_020,
  close_date: "2027-03-02",
  position: 0,
};

const lists = { "GET /organizations": page([]), "GET /contacts": page([]) };

test("an edited deal is saved with a patch, and the form closes", async () => {
  const onClose = vi.fn();
  const calls = stubServer({ ...lists, "PATCH /deals/4": ({ body }) => ({ ...renewal, ...(body as object) }) });
  const { user } = renderApp(<DealForm deal={renewal} onClose={onClose} />);

  const form = screen.getByRole("dialog", { name: "Edit deal" });
  expect(within(form).getByLabelText("Value ($)")).toHaveValue("5000.50");
  expect(within(form).getByRole("combobox", { name: "Organization" })).toHaveValue("Atlas Dental Group");
  await user.clear(within(form).getByLabelText("Name"));
  await user.type(within(form).getByLabelText("Name"), "Renewal 2027");
  await user.click(within(form).getByRole("button", { name: "Save" }));

  expect(await screen.findByText("Deal saved")).toBeVisible();
  expect(onClose).toHaveBeenCalled();
  const patch = calls.find((call) => call.method === "PATCH")!;
  expect(patch.path).toBe("/deals/4");
  expect(patch.body).toMatchObject({
    name: "Renewal 2027",
    organization_id: 1,
    contact_id: null,
    stage: "proposal",
    value_cents: 500_050,
    close_date: "2027-03-02",
  });
});

test("a new deal started in a closed column is closed today", () => {
  stubServer(lists);
  renderApp(<DealForm stage="lost" onClose={() => {}} />);

  expect(screen.getByRole("dialog", { name: "New deal" })).toBeVisible();
  expect(screen.getByLabelText("Stage")).toHaveValue("lost");
  expect(screen.getByLabelText("Probability (%)")).toHaveValue("0");
  expect(screen.getByLabelText("Close date")).toHaveValue(toISODate(new Date()));
});

test("a field the server refuses shows its error beside that field, and the form stays open", async () => {
  const onClose = vi.fn();
  stubServer({
    ...lists,
    "PATCH /deals/4": failure(422, { organization_id: "That organization no longer exists." }),
  });
  const { user } = renderApp(<DealForm deal={renewal} onClose={onClose} />);

  await user.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("That organization no longer exists.")).toBeVisible();
  expect(screen.getByRole("combobox", { name: "Organization" })).toHaveAttribute("aria-invalid", "true");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  expect(onClose).not.toHaveBeenCalled();
});

test("an error for no one field shows above the buttons", async () => {
  stubServer({ ...lists, "PATCH /deals/4": failure(404, { form: "This deal no longer exists." }) });
  const { user } = renderApp(<DealForm deal={renewal} onClose={() => {}} />);

  await user.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("This deal no longer exists.");
  await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeEnabled());
});
