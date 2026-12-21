import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { EntityPicker } from "../../components/EntityPicker";
import { FormActions, FormRow, Input, Select, showServerErrors } from "../../components/Form";
import { SlideOver } from "../../components/SlideOver";
import { searchOrganizations } from "../organizations/search";
import { type Contact, STATUS_LABELS, useSaveContact } from "./api";
import { CONTACT_STATUSES, type ContactData, type ContactFields, contactSchema } from "./schema";

type Props = { contact?: Contact; onClose: () => void };

const defaults = (contact?: Contact): ContactFields =>
  contact
    ? {
        name: contact.name,
        email: contact.email ?? "",
        phone: contact.phone ?? "",
        job_title: contact.job_title ?? "",
        status: contact.status,
        organization: contact.organization_id
          ? { id: contact.organization_id, name: contact.organization_name! }
          : null,
      }
    : { name: "", email: "", phone: "", job_title: "", status: "lead", organization: null };

export function ContactForm({ contact, onClose }: Props) {
  const save = useSaveContact(contact?.id);
  const form = useForm<ContactFields, unknown, ContactData>({
    resolver: zodResolver(contactSchema),
    defaultValues: defaults(contact),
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
        <Input form={form} name="name" label="Name" />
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
          <Input form={form} name="job_title" label="Job title" />
          <Select form={form} name="status" label="Status" options={CONTACT_STATUSES} labels={STATUS_LABELS} />
        </FormRow>
        <Input form={form} name="email" label="Email" type="email" />
        <Input form={form} name="phone" label="Phone" />
        <FormActions error={errors.root?.message} saving={form.formState.isSubmitting} onCancel={onClose} />
      </form>
    </SlideOver>
  );
}
