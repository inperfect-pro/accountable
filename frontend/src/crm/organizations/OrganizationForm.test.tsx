import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { failure, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import type { Organization } from "./api";
import { OrganizationForm } from "./OrganizationForm";

const atlas: Organization = {
  ...revision,
  id: 4,
  name: "Atlas Dental Group",
  website: null,
  industry: "Healthcare",
  notes: null,
  contact_count: 2,
  open_deal_count: 1,
  open_value_cents: 100_000,
};

const field = (label: string) => screen.getByLabelText(label);
const save = () => screen.getByRole("button", { name: "Save" });

test("a new organization is saved with what was typed, and the panel closes", async () => {
  const calls = stubServer({ "POST /organizations": { ...atlas, id: 9 } });
  const onClose = vi.fn();
  const { user } = renderApp(<OrganizationForm onClose={onClose} />);
  expect(screen.getByRole("dialog", { name: "New organization" })).toBeVisible();

  await user.type(field("Name"), "Lumen Energy");
  await user.type(field("Industry"), "Energy");
  await user.type(field("Notes"), "Solar installer");
  await user.click(save());

  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(calls[0].body).toEqual({ name: "Lumen Energy", industry: "Energy", website: null, notes: "Solar installer" });
  expect(await screen.findByText("Organization saved")).toBeVisible();
});

test("an organization opens with its details, and a change is saved to it", async () => {
  const calls = stubServer({ "PATCH /organizations/4": atlas });
  const { user } = renderApp(<OrganizationForm organization={atlas} onClose={() => {}} />);
  expect(screen.getByRole("dialog", { name: "Edit organization" })).toBeVisible();
  expect(field("Name")).toHaveValue("Atlas Dental Group");
  expect(field("Industry")).toHaveValue("Healthcare");
  expect(field("Website")).toHaveValue("");
  expect(field("Notes")).toHaveValue("");

  await user.type(field("Website"), "atlas.example");
  await user.click(save());

  await waitFor(() => expect(calls).toHaveLength(1));
  expect(calls[0]).toMatchObject({ method: "PATCH", body: { website: "atlas.example" } });
});

test("a name is required", async () => {
  const calls = stubServer({});
  const { user } = renderApp(<OrganizationForm onClose={() => {}} />);

  await user.click(save());

  expect(await screen.findByText("This field is required.")).toBeVisible();
  expect(field("Name")).toHaveAttribute("aria-invalid", "true");
  expect(calls).toHaveLength(0);
});

test("the server's errors show next to their field, or above the buttons, and the panel stays open", async () => {
  stubServer({ "POST /organizations": failure(409, { name: "An organization with this name exists." }) });
  const onClose = vi.fn();
  const { user } = renderApp(<OrganizationForm onClose={onClose} />);
  await user.type(field("Name"), "Atlas Dental Group");

  await user.click(save());

  await waitFor(() => expect(field("Name")).toHaveAccessibleDescription("An organization with this name exists."));
  expect(onClose).not.toHaveBeenCalled();
});

test("an error for no field shows above the buttons", async () => {
  stubServer({ "POST /organizations": failure(500, { form: "The server had a problem." }) });
  const { user } = renderApp(<OrganizationForm onClose={() => {}} />);
  await user.type(field("Name"), "Atlas Dental Group");

  await user.click(save());

  expect(await screen.findByRole("alert")).toHaveTextContent("The server had a problem.");
});

test("Cancel closes the panel without saving", async () => {
  const calls = stubServer({});
  const onClose = vi.fn();
  const { user } = renderApp(<OrganizationForm onClose={onClose} />);

  await user.click(screen.getByRole("button", { name: "Cancel" }));

  expect(onClose).toHaveBeenCalledOnce();
  expect(calls).toHaveLength(0);
});
