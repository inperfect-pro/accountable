import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useVersionedForm } from "../../components/useVersionedForm";
import { FormActions, Input, showServerErrors, TextArea } from "../../components/Form";
import { SlideOver } from "../../components/SlideOver";
import { type Organization, useSaveOrganization } from "./api";
import { type OrganizationData, type OrganizationFields, organizationSchema } from "./schema";

type Props = { organization?: Organization; onClose: () => void };

export function OrganizationForm(props: Props) {
  const { record, loadLatest } = useVersionedForm(props.organization, "organizations");
  return <Editor key={record?.version} {...props} organization={record} loadLatest={loadLatest} />;
}

function Editor({ loadLatest, organization, onClose }: Props & { loadLatest: () => Promise<void> }) {
  const save = useSaveOrganization(organization?.id, organization?.version);
  const form = useForm<OrganizationFields, unknown, OrganizationData>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });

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
        <FormActions form={form} loadLatest={loadLatest} onCancel={onClose} />
      </form>
    </SlideOver>
  );
}
