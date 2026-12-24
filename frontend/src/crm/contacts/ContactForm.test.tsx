import { screen, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { failure, page, renderApp, stubServer } from "../../test/app";
import { revision } from "../../test/records";
import type { Contact } from "./api";
import { ContactForm } from "./ContactForm";

const organizations = page([
  { id: 1, name: "Atlas Dental Group" },
  { id: 2, name: "Lumen Energy" },
]);

const nora: Contact = {
  ...revision,
  id: 3,
  name: "Nora Quinn",
  email: "nora@atlas.example",
  phone: null,
  job_title: "Office manager",
  organization_id: 1,
  organization_name: "Atlas Dental Group",
  status: "qualified",
};

const field = (label: string) => screen.getByLabelText(label);
const organization = () => screen.getByRole("combobox", { name: "Organization" });
const save = () => screen.getByRole("button", { name: "Save" });

test("a new contact is saved with what was typed and chosen, and the panel closes", async () => {
  const calls = stubServer({ "GET /organizations": organizations, "POST /contacts": { ...nora, id: 9 } });
  const onClose = vi.fn();
  const { user } = renderApp(<ContactForm onClose={onClose} />);
  expect(screen.getByRole("dialog", { name: "New contact" })).toBeVisible();
  expect(field("Status")).toHaveValue("lead");

  await user.type(field("Name"), "Omar Haddad");
  await user.click(organization());
  await user.click(await screen.findByRole("option", { name: "Lumen Energy" }));
  await user.type(field("Job title"), "CFO");
  await user.selectOptions(field("Status"), "Customer");
  await user.type(field("Email"), "omar@lumen.example");
  await user.click(save());

  await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
  expect(calls.find((call) => call.method === "POST")?.body).toEqual({
    name: "Omar Haddad",
    email: "omar@lumen.example",
    phone: null,
    job_title: "CFO",
    status: "customer",
    organization_id: 2,
  });
  expect(await screen.findByText("Contact saved")).toBeVisible();
});

test("a contact opens with their details, and a change is saved to them", async () => {
  const calls = stubServer({ "PATCH /contacts/3": nora });
  const { user } = renderApp(<ContactForm contact={nora} onClose={() => {}} />);
  expect(screen.getByRole("dialog", { name: "Edit contact" })).toBeVisible();
  expect(field("Name")).toHaveValue("Nora Quinn");
  expect(organization()).toHaveValue("Atlas Dental Group");
  expect(field("Job title")).toHaveValue("Office manager");
  expect(field("Status")).toHaveValue("qualified");
  expect(field("Email")).toHaveValue("nora@atlas.example");
  expect(field("Phone")).toHaveValue("");

  await user.type(field("Phone"), "555 0100");
  await user.click(save());

  await waitFor(() => expect(calls).toHaveLength(1));
  expect(calls[0]).toMatchObject({ method: "PATCH", body: { phone: "555 0100", organization_id: 1 } });
});

test("a contact without an organization or details opens with them empty", () => {
  stubServer({});
  const bare = { ...nora, email: null, job_title: null, organization_id: null, organization_name: null };
  renderApp(<ContactForm contact={bare} onClose={() => {}} />);

  expect(organization()).toHaveValue("");
  expect(field("Email")).toHaveValue("");
  expect(field("Job title")).toHaveValue("");
});

test("a name is required, and an email must look like one", async () => {
  const calls = stubServer({});
  const { user } = renderApp(<ContactForm onClose={() => {}} />);
  await user.type(field("Email"), "nora@");

  await user.click(save());

  expect(await screen.findByText("This field is required.")).toBeVisible();
  expect(field("Email")).toHaveAccessibleDescription("Enter an email address like name@company.com.");
  expect(calls).toHaveLength(0);
});

test("the server's errors show next to their field, and the panel stays open", async () => {
  stubServer({
    "GET /organizations": organizations,
    "POST /contacts": failure(422, {
      organization_id: "That organization was deleted.",
      email: "That email is taken.",
    }),
  });
  const onClose = vi.fn();
  const { user } = renderApp(<ContactForm onClose={onClose} />);
  await user.type(field("Name"), "Omar Haddad");
  await user.type(field("Email"), "omar@lumen.example");

  await user.click(save());

  expect(await screen.findByText("That organization was deleted.")).toBeVisible();
  expect(organization()).toHaveAttribute("aria-invalid", "true");
  expect(field("Email")).toHaveAccessibleDescription("That email is taken.");
  expect(onClose).not.toHaveBeenCalled();
});

test("Cancel closes the panel without saving", async () => {
  const calls = stubServer({});
  const onClose = vi.fn();
  const { user } = renderApp(<ContactForm onClose={onClose} />);

  await user.click(screen.getByRole("button", { name: "Cancel" }));

  expect(onClose).toHaveBeenCalledOnce();
  expect(calls).toHaveLength(0);
});
