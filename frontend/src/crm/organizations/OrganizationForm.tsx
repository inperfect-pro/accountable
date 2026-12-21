import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormActions, Input, showServerErrors, TextArea } from "../../components/Form";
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
        <Input form={form} name="name" label="Name" />
        <Input form={form} name="industry" label="Industry" />
        <Input form={form} name="website" label="Website" />
        <TextArea form={form} name="notes" label="Notes" />
        <FormActions error={errors.root?.message} saving={form.formState.isSubmitting} onCancel={onClose} />
      </form>
    </SlideOver>
  );
}
