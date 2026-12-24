import { screen, waitFor } from "@testing-library/react";
import { type ReactNode, useState } from "react";
import { expect, test, vi } from "vitest";
import { failure, renderApp, stubServer } from "../test/app";
import { revision } from "../test/records";
import { ActivityForm } from "./activities/ActivityForm";
import type { Activity } from "./activities/api";
import type { Contact } from "./contacts/api";
import { ContactForm } from "./contacts/ContactForm";
import type { Deal } from "./deals/api";
import { DealForm } from "./deals/DealForm";
import type { Organization } from "./organizations/api";
import { OrganizationForm } from "./organizations/OrganizationForm";

const CHANGED = "This record has changed since you opened it. Load the latest version, then make your change again.";

const organization: Organization = {
  ...revision,
  id: 1,
  name: "Atlas",
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value_cents: 0,
};
const contact: Contact = {
  ...revision,
  id: 1,
  name: "Atlas",
  email: null,
  phone: null,
  job_title: null,
  organization_id: null,
  organization_name: null,
  status: "lead",
};
const deal: Deal = {
  ...revision,
  id: 1,
  name: "Atlas",
  organization_id: null,
  organization_name: null,
  contact_id: null,
  contact_name: null,
  stage: "new",
  value_cents: 100_00,
  probability: 5,
  expected_cents: 5_00,
  close_date: "2099-01-15",
  position: 0,
};
const activity: Activity = {
  ...revision,
  id: 1,
  type: "note",
  record: { kind: "contact", id: 7, name: "Nora Quinn", organization_name: null },
  description: "Atlas",
  happened_at: "2026-03-02T14:30:00Z",
  follow_up_date: null,
  done: false,
};

type Changes = { version: number; name?: string; description?: string };
type Form = (changes: Changes, onClose: () => void) => ReactNode;

/** Each form, with the path of its record and the field that the tests type in. */
const forms: [string, string, string, Form][] = [
  [
    "organization",
    "/organizations/1",
    "Name",
    (changes, onClose) => <OrganizationForm organization={{ ...organization, ...changes }} onClose={onClose} />,
  ],
  [
    "contact",
    "/contacts/1",
    "Name",
    (changes, onClose) => <ContactForm contact={{ ...contact, ...changes }} onClose={onClose} />,
  ],
  ["deal", "/deals/1", "Name", (changes, onClose) => <DealForm deal={{ ...deal, ...changes }} onClose={onClose} />],
  [
    "activity",
    "/activities/1",
    "Description",
    (changes, onClose) => <ActivityForm activity={{ ...activity, ...changes }} onClose={onClose} />,
  ],
];
const record = {
  "/organizations/1": organization,
  "/contacts/1": contact,
  "/deals/1": deal,
  "/activities/1": activity,
};

/** A page whose record is loaded again behind the open form, with a teammate's change in it. */
function Page({ form, onClose }: { form: Form; onClose: () => void }) {
  const [changes, setChanges] = useState<Changes>({ version: 1 });
  return (
    <>
      <button onClick={() => setChanges({ version: 2, name: "Tom's", description: "Tom's" })}>Reload behind</button>
      {form(changes, onClose)}
    </>
  );
}

test.each(forms)(
  "the %s form keeps its version and what was typed until the latest version is loaded",
  async (_kind, path, label, form) => {
    const calls = stubServer({
      [`PATCH ${path}`]: ({ body }: { body: unknown }) =>
        (body as Changes).version === 2
          ? { ...record[path as keyof typeof record], version: 3 }
          : failure(409, { form: CHANGED }),
      [`GET ${path}`]: { ...record[path as keyof typeof record], version: 2, name: "Tom's", description: "Tom's" },
    });
    const onClose = vi.fn();
    const { user } = renderApp(<Page form={form} onClose={onClose} />);
    const field = () => screen.getByLabelText(label);
    const save = () => user.click(screen.getByRole("button", { name: "Save" }));

    await user.type(field(), " and mine");
    // The panel covers the page, so the page's own button can't be found as a visible one.
    screen.getByText("Reload behind").click();
    await save();

    expect(await screen.findByRole("alert")).toHaveTextContent(CHANGED);
    expect(calls.at(-1)!.body).toMatchObject({ version: 1 });
    expect(field()).toHaveValue("Atlas and mine");
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Load the latest version" }));
    await waitFor(() => expect(field()).toHaveValue("Tom's"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();

    await save();
    await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    expect(calls.at(-1)!.body).toMatchObject({ version: 2 });
  },
);

test("when the latest version can't be loaded, the form says why, and a second try can work", async () => {
  let gone = true;
  stubServer({
    "PATCH /contacts/1": () => failure(409, { form: CHANGED }),
    "GET /contacts/1": () =>
      gone ? failure(404, { form: "This contact no longer exists." }) : { ...contact, version: 2, name: "Tom's" },
  });
  const { user } = renderApp(<ContactForm contact={contact} onClose={() => {}} />);
  await user.type(screen.getByLabelText("Name"), " and mine");
  await user.click(screen.getByRole("button", { name: "Save" }));
  await screen.findByText(CHANGED);

  await user.click(screen.getByRole("button", { name: "Load the latest version" }));
  expect(await screen.findByText("This contact no longer exists.")).toBeVisible();
  expect(screen.getByLabelText("Name")).toHaveValue("Atlas and mine");

  // Another save is refused for the first reason, and says that again.
  await user.click(screen.getByRole("button", { name: "Save" }));
  expect(await screen.findByText(CHANGED)).toBeVisible();

  gone = false;
  await user.click(screen.getByRole("button", { name: "Load the latest version" }));
  await waitFor(() => expect(screen.getByLabelText("Name")).toHaveValue("Tom's"));
});

test("a failure that isn't about a newer version offers nothing to load", async () => {
  stubServer({ "PATCH /contacts/1": failure(500, { form: "The server had a problem." }) });
  const { user } = renderApp(<ContactForm contact={contact} onClose={() => {}} />);

  await user.click(screen.getByRole("button", { name: "Save" }));

  expect(await screen.findByText("The server had a problem.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Load the latest version" })).not.toBeInTheDocument();
});
