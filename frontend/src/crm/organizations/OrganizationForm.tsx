import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Field, FormActions, showServerErrors } from "../../components/Form";
import { SlideOver } from "../../components/SlideOver";
import { type Organization, useSaveOrganization } from "./api";
import { type OrganizationData, type OrganizationFields, organizationSchema } from "./schema";

type Props = { organization?: Organization; onClose: () => void };

export function OrganizationForm({ organization, onClose }: Props) {
  const save = useSaveOrganization(organization?.id);
  const form = useForm<OrganizationFields, unknown, OrganizationData>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit(async (data) => {
    try {
      await save.mutateAsync(data);
    } catch (error) {
      showServerErrors(error, form.setError, form.getValues());
      return;
    }
    toast.success("Organization saved");
    onClose();
  });

  return (
    <SlideOver title={organization ? "Edit organization" : "New organization"} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <Field label="Name" error={errors.name?.message}>
          {(input) => <input {...input} {...form.register("name")} />}
        </Field>
        <Field label="Industry" error={errors.industry?.message}>
          {(input) => <input {...input} {...form.register("industry")} />}
        </Field>
        <Field label="Website" error={errors.website?.message}>
          {(input) => <input {...input} {...form.register("website")} />}
        </Field>
        <Field label="Notes" error={errors.notes?.message}>
          {(input) => <textarea {...input} {...form.register("notes")} />}
        </Field>
        <FormActions error={errors.root?.message} saving={form.formState.isSubmitting} onCancel={onClose} />
      </form>
    </SlideOver>
  );
}
