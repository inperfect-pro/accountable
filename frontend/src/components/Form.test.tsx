import { zodResolver } from "@hookform/resolvers/zod";
import { screen, waitFor } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { expect, test, vi } from "vitest";
import { z } from "zod";
import { ApiError } from "../api/client";
import { renderApp } from "../test/app";
import { FormActions, FormRow, Input, Select, showServerErrors, TextArea } from "./Form";

const STATUSES = ["lead", "customer"] as const;
const LABELS = { lead: "Lead", customer: "Customer" };

const schema = z.object({
  name: z.string().trim().min(1, "This field is required."),
  email: z.string(),
  notes: z.string(),
  status: z.enum(STATUSES),
});
type Values = z.infer<typeof schema>;

type Props = {
  /** What saving throws, if anything. */
  failWith?: unknown;
  onSaved?: (values: Values) => void | Promise<void>;
  onStatus?: (status: string) => void;
  onCancel?: () => void;
};

/** A form like the app's: fields by name, server errors put next to them. */
function Example({ failWith, onSaved = () => {}, onStatus, onCancel = () => {} }: Props) {
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: "", email: "", notes: "", status: "lead" },
  });
  const submit = form.handleSubmit(async (values) => {
    if (failWith === undefined) return onSaved(values);
    showServerErrors(failWith, form.setError, form.getValues(), { email_address: "email" });
  });
  return (
    <form onSubmit={submit} noValidate>
      <FormRow>
        <Input form={form} name="name" label="Name" />
        <Input form={form} name="email" label="Email" type="email" />
      </FormRow>
      <TextArea form={form} name="notes" label="Notes" />
      <Select
        form={form}
        name="status"
        label="Status"
        options={STATUSES}
        labels={LABELS}
        onChange={onStatus && ((event) => onStatus(event.target.value))}
      />
      <FormActions form={form} onCancel={onCancel} />
    </form>
  );
}

const save = () => screen.getByRole("button", { name: "Save" });

test("each field is labelled, and what is typed and chosen is saved", async () => {
  const onSaved = vi.fn();
  const onStatus = vi.fn();
  const { user } = renderApp(<Example onSaved={onSaved} onStatus={onStatus} />);

  expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
  expect(screen.getByRole("option", { name: "Customer" })).toBeInTheDocument();
  await user.type(screen.getByLabelText("Name"), "Nora Quinn");
  await user.type(screen.getByLabelText("Email"), "nora@atlas.com");
  await user.type(screen.getByLabelText("Notes"), "Met at the fair");
  await user.selectOptions(screen.getByLabelText("Status"), "Customer");
  await user.click(save());

  expect(onStatus).toHaveBeenCalledWith("customer");
  await waitFor(() =>
    expect(onSaved).toHaveBeenCalledWith({
      name: "Nora Quinn",
      email: "nora@atlas.com",
      notes: "Met at the fair",
      status: "customer",
    }),
  );
});

test("a field that isn't valid says why, next to it", async () => {
  const { user } = renderApp(<Example />);

  await user.click(save());

  const name = screen.getByLabelText("Name");
  expect(await screen.findByText("This field is required.")).toBeVisible();
  expect(name).toHaveAttribute("aria-invalid", "true");
  expect(name).toHaveAccessibleDescription("This field is required.");
  expect(screen.getByLabelText("Notes")).not.toHaveAttribute("aria-invalid");
});

test("the server's error for a field goes next to that field, under the form's name for it", async () => {
  const { user } = renderApp(
    <Example failWith={new ApiError(422, { email_address: "That email is taken.", notes: "Too long." })} />,
  );
  await user.type(screen.getByLabelText("Name"), "Nora");

  await user.click(save());

  expect(await screen.findByLabelText("Email")).toHaveAccessibleDescription("That email is taken.");
  expect(screen.getByLabelText("Notes")).toHaveAccessibleDescription("Too long.");
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

test("an error for no field of the form shows above the buttons", async () => {
  const { user } = renderApp(<Example failWith={new ApiError(409, { stage: "That stage is gone." })} />);
  await user.type(screen.getByLabelText("Name"), "Nora");

  await user.click(save());

  expect(await screen.findByRole("alert")).toHaveTextContent("That stage is gone.");
});

test("an error that isn't the server's shows its message, or a general one", async () => {
  const first = renderApp(<Example failWith={new Error("Can't reach the server.")} />);
  await first.user.type(screen.getByLabelText("Name"), "Nora");
  await first.user.click(save());
  expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the server.");
  first.unmount();

  const second = renderApp(<Example failWith="broken" />);
  await second.user.type(screen.getByLabelText("Name"), "Nora");
  await second.user.click(save());
  expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong.");
});

test("Cancel says so, and doesn't save", async () => {
  const onCancel = vi.fn();
  const onSaved = vi.fn();
  const { user } = renderApp(<Example onCancel={onCancel} onSaved={onSaved} />);

  await user.click(screen.getByRole("button", { name: "Cancel" }));

  expect(onCancel).toHaveBeenCalledOnce();
  expect(onSaved).not.toHaveBeenCalled();
});

test("Save can't be pressed again while saving", async () => {
  let finish!: () => void;
  const { user } = renderApp(<Example onSaved={() => new Promise<void>((resolve) => (finish = resolve))} />);
  await user.type(screen.getByLabelText("Name"), "Nora");

  await user.click(save());
  expect(save()).toBeDisabled();
  finish();

  await waitFor(() => expect(save()).toBeEnabled());
});
