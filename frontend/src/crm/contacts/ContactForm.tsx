import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { EntityPicker } from "../../components/EntityPicker";
import { Field, FormActions, FormRow, showServerErrors } from "../../components/Form";
import { SlideOver } from "../../components/SlideOver";
import { searchOrganizations } from "../organizations/search";
import { type Contact, STATUS_LABELS, useSaveContact } from "./api";
import { CONTACT_STATUSES, type ContactData, type ContactFields, contactSchema } from "./schema";

type Props = { contact?: Contact; onClose: () => void };

export function ContactForm({ contact, onClose }: Props) {
  const save = useSaveContact(contact?.id);
  const form = useForm<ContactFields, unknown, ContactData>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: contact?.name ?? "",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      job_title: contact?.job_title ?? "",
      status: contact?.status ?? "lead",
      organization: contact?.organization_id
        ? { id: contact.organization_id, name: contact.organization_name! }
        : null,
    },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (data) => {
    try {
      await save.mutateAsync(data);
    } catch (error) {
      showServerErrors(error, form.setError, form.getValues(), { organization_id: "organization" });
      return;
    }
    toast.success("Contact saved");
    onClose();
  });

  return (
    <SlideOver title={contact ? "Edit contact" : "New contact"} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Field label="Name" error={errors.name?.message}>
          {(input) => <input {...input} {...form.register("name")} />}
        </Field>
        <Controller
          control={form.control}
          name="organization"
          render={({ field }) => (
            <EntityPicker
              label="Organization"
              value={field.value}
              onChange={field.onChange}
              searchKey={["organizations"]}
              search={searchOrganizations}
              error={errors.organization?.message}
            />
          )}
        />
        <FormRow>
          <Field label="Job title" error={errors.job_title?.message}>
            {(input) => <input {...input} {...form.register("job_title")} />}
          </Field>
          <Field label="Status" error={errors.status?.message}>
            {(input) => (
              <select {...input} {...form.register("status")}>
                {CONTACT_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {STATUS_LABELS[status]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </FormRow>
        <Field label="Email" error={errors.email?.message}>
          {(input) => <input {...input} type="email" {...form.register("email")} />}
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          {(input) => <input {...input} {...form.register("phone")} />}
        </Field>
        <FormActions error={errors.root?.message} saving={form.formState.isSubmitting} onCancel={onClose} />
      </form>
    </SlideOver>
  );
}
